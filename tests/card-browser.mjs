import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require("playwright"); }
catch { playwright = require("../.test-browser/node_modules/playwright"); }
const {chromium} = playwright;
const html = `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#17191a;color:#eee;font:14px Arial}.fixture{width:450px;max-width:100%}ha-card{display:block}ha-icon{display:inline-block}</style><div class="fixture" id="normal"></div><div id="editor"></div><hui-card-picker id="picker"></hui-card-picker><script type="module">
import {KaracaConnectCard} from "/card.js";
const fixture = (count) => {
  const h={connected:true,states:{},entities:{},devices:{},areas:{k:{name:"Mutfak"}},callService:async(...args)=>window.calls.push(args)};
  for(let n=1;n<=count;n++){
    const key="entry-"+n, id="device-"+n;
    h.devices[id]={id,identifiers:[["karaca_connect",key]],name:"Karaca Çaycı",area_id:"k"};
    for(const [role,domain,mode] of [["status","sensor",1],["mode_9","switch",9],["mode_6","switch",6],["mode_2","switch",2],["mode_13","switch",13]]){
      const eid=domain+".renamed_"+n+"_"+role;
      h.entities[eid]={platform:"karaca_connect",device_id:id};
      h.states[eid]={state:role==="status"?"Kapalı":"off",attributes:{karaca_card_device:key,karaca_card_role:role,karaca_card_name:"Karaca "+n,...(role==="status"?{mode:1,connected:true}:{mode_id:mode})}};
    }
  }
  return h;
};
window.calls=[];window.configs=[];window.fixture=fixture;
const card=document.createElement("karaca-connect-card");const hass=fixture(1);card.setConfig(KaracaConnectCard.getStubConfig(hass));card.hass=hass;document.querySelector("#normal").append(card);window.card=card;
const editor=document.createElement("karaca-connect-card-editor");editor.addEventListener("config-changed",e=>window.configs.push(e.detail.config));editor.setConfig({});editor.hass=fixture(2);document.querySelector("#editor").append(editor);window.editor=editor;
const preview=document.createElement("karaca-connect-card");preview.setConfig({device:"entry-1"});preview.hass=fixture(1);document.querySelector("#picker").append(preview);window.preview=preview;
window.ready=true;
</script>`;
const moduleFile = fileURLToPath(new URL("../custom_components/karaca_connect/frontend/karaca-connect-card.js", import.meta.url));
const server = createServer(async (req,res) => {
  if(req.url==="/card.js") {res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8"});res.end(await readFile(moduleFile));}
  else {res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(html);}
});
await new Promise((resolve)=>server.listen(0,"127.0.0.1",resolve));
let browser;
try {
  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
  const page=await browser.newPage({viewport:{width:520,height:800}});
  const errors=[];page.on("pageerror",error=>errors.push(String(error)));
  await page.goto("http://127.0.0.1:"+server.address().port);
  await page.waitForFunction(()=>window.ready===true);
  const normal=page.locator("#normal karaca-connect-card");
  assert.equal(await normal.locator(".title").innerText(),"Karaca Çaycı");
  assert.equal(await normal.locator(".status").innerText(),"Kapalı");
  const sizes=await normal.evaluate(c=>{
    const r=c.shadowRoot, b=r.querySelector("ha-card"), g=r.querySelector(".grid"), m=[...r.querySelectorAll(".mode")];
    return {radius:getComputedStyle(b).borderRadius,gap:getComputedStyle(g).gap,rows:getComputedStyle(g).gridTemplateRows,positions:m.map(x=>[x.offsetLeft,x.offsetTop,x.offsetWidth,x.offsetHeight])};
  });
  assert.equal(sizes.radius,"22px");assert.equal(sizes.gap,"6px");assert.equal(sizes.rows,"38px 44px 44px");
  assert.equal(sizes.positions[0][1],sizes.positions[1][1]);assert.equal(sizes.positions[2][1],sizes.positions[3][1]);assert.ok(sizes.positions.every(x=>x[3]===44));
  if(process.env.KARACA_SCREENSHOT) await normal.screenshot({path:process.env.KARACA_SCREENSHOT});
  await normal.locator('button[data-role="mode_6"]').click();
  await page.waitForFunction(()=>window.calls.length===1);
  assert.deepEqual(await page.evaluate(()=>window.calls[0]),["switch","turn_on",{entity_id:"switch.renamed_1_mode_6"}]);
  await page.evaluate(async()=>window.preview._toggle("mode_6"));
  assert.equal(await page.evaluate(()=>window.calls.length),1,"preview must never issue a service call");
  assert.equal(await page.evaluate(()=>window.configs.length),0,"multiple devices must not auto-select");
  await page.locator("#editor select").selectOption("entry-2");
  assert.equal(await page.evaluate(()=>window.configs.at(-1).device),"entry-2");
  await page.evaluate(()=>{const h=window.fixture(2);window.card.setConfig({device:"entry-2"});window.card.hass=h;});
  await normal.locator('button[data-role="mode_9"]').click();
  assert.deepEqual(await page.evaluate(()=>window.calls[1]),["switch","turn_on",{entity_id:"switch.renamed_2_mode_9"}]);
  await page.evaluate(()=>{window.card.hass=window.fixture(1);});
  assert.equal(await normal.locator(".status").innerText(),"Cihaz bulunamadı");
  assert.ok(await normal.locator('button[data-role="mode_9"]').isDisabled());
  await page.evaluate(()=>{window.editor.setConfig({});window.editor.hass=window.fixture(1);});
  await page.waitForFunction(()=>window.configs.at(-1).device==="entry-1");
  assert.equal(await page.evaluate(()=>window.customCards.filter(c=>c.type==="karaca-connect-card").length),1);
  assert.equal(await page.evaluate(()=>window.customCards.find(c=>c.type==="karaca-connect-card").getEntitySuggestion(window.fixture(2),"switch.renamed_2_mode_9").config.device),"entry-2");
  assert.deepEqual(errors,[]);
  console.log("PASS real Chromium: exact layout, card registry, safe clicks, no preview calls, visual picker, single/multi-device and missing selection");
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
