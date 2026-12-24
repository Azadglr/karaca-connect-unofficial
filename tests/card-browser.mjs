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
const html = `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#17191a;color:#ddd;--primary-text-color:#ddd;--secondary-text-color:#9b9b9b;font:14px Roboto,Noto,sans-serif}.fixture{width:450px;max-width:100%}#section{display:grid;width:450px;max-width:100%;grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-rows:minmax(56px,auto);gap:8px}#section>div{grid-column:span 12}#section .fit-rows{height:calc(var(--row-size) * 64px - 8px);grid-row:span var(--row-size)}#section .following{height:56px}ha-card{display:block}ha-icon{display:inline-block}</style><div class="fixture" id="normal"></div><div id="section"></div><div id="editor"></div><hui-card-picker id="picker"></hui-card-picker><script type="module">
import {KaracaConnectCard} from "/card.js";
// Model HA's nested inline SVG host and its baseline behavior, which caused
// the measured 3.35px icon drift in the user's real dashboard.
customElements.define("ha-svg-icon",class extends HTMLElement{constructor(){super();this.attachShadow({mode:"open"}).innerHTML='<style>:host{display:inline-flex;vertical-align:middle;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);align-items:center;justify-content:center}svg{width:100%;height:100%;display:block}</style><svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 4h16v16H4z"/></svg>'}});
customElements.define("ha-icon",class extends HTMLElement{constructor(){super();this.attachShadow({mode:"open"}).innerHTML='<style>:host{display:inline-block}</style><ha-svg-icon></ha-svg-icon>'}});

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
// Model the official Sections wrapper: fixed numeric rows reserve 56px
// plus 8px gaps; content-sized rows have no fit-rows constraint.
const section=document.querySelector("#section");
const wrapper=document.createElement("div"), following=document.createElement("div");
const sectionCard=document.createElement("karaca-connect-card");
sectionCard.setConfig(KaracaConnectCard.getStubConfig(hass));sectionCard.hass=hass;
const options=sectionCard.getGridOptions();
if(typeof options.rows==="number"){wrapper.classList.add("fit-rows");wrapper.style.setProperty("--row-size",options.rows);}
following.className="following";wrapper.append(sectionCard);section.append(wrapper,following);
window.sectionCard=sectionCard;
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
  const sectionLayout=await page.evaluate(()=>{
    const card=window.sectionCard, wrapper=card.parentElement, following=wrapper.nextElementSibling;
    const b=card.getBoundingClientRect(), w=wrapper.getBoundingClientRect(), f=following.getBoundingClientRect();
    return {options:card.getGridOptions(),height:b.height,extra:w.height-b.height,gap:f.top-b.bottom};
  });
  assert.equal(sectionLayout.options.rows,"auto");
  assert.equal(sectionLayout.options.columns,12);
  assert.equal(sectionLayout.options.min_columns,6);
  assert.equal(sectionLayout.height,156,"the original card height must not change");
  assert.ok(Math.abs(sectionLayout.extra)<.75,JSON.stringify(sectionLayout));
  assert.ok(Math.abs(sectionLayout.gap-8)<.75,JSON.stringify(sectionLayout));
  console.log("Sections layout:",JSON.stringify(sectionLayout));
  const sizes=await normal.evaluate(c=>{
    const r=c.shadowRoot, b=r.querySelector("ha-card"), g=r.querySelector(".grid"), m=[...r.querySelectorAll(".mode")];
    return {radius:getComputedStyle(b).borderRadius,gap:getComputedStyle(g).gap,rows:getComputedStyle(g).gridTemplateRows,positions:m.map(x=>[x.offsetLeft,x.offsetTop,x.offsetWidth,x.offsetHeight])};
  });
  assert.equal(sizes.radius,"22px");assert.equal(sizes.gap,"6px");assert.equal(sizes.rows,"38px 44px 44px");
  const visual=await normal.evaluate(c=>{
    const r=c.shadowRoot, header=r.querySelector(".header"), pill=r.querySelector(".status"), mode=r.querySelector(".mode");
    const rr=e=>e.getBoundingClientRect();
    return {titleColor:getComputedStyle(r.querySelector(".title")).color, statusColor:getComputedStyle(pill).color, pillHeight:rr(pill).height, pillLine:getComputedStyle(pill).lineHeight, fontWeight:getComputedStyle(mode.querySelector(".label")).fontWeight, iconCenters:[...r.querySelectorAll("button")].map(b=>{const cell=rr(b.querySelector(".icon")),svg=rr(b.querySelector("ha-icon").shadowRoot.querySelector("ha-svg-icon").shadowRoot.querySelector("svg"));return {x:Math.abs(cell.x+cell.width/2-svg.x-svg.width/2),y:Math.abs(cell.y+cell.height/2-svg.y-svg.height/2)}}),ripples:r.querySelectorAll("ha-ripple").length};
  });
  assert.equal(visual.titleColor,"rgb(221, 221, 221)");assert.equal(visual.statusColor,"rgb(155, 155, 155)");assert.equal(visual.pillLine,"normal");assert.ok(visual.pillHeight<=22);assert.equal(visual.fontWeight,"500");assert.equal(visual.ripples,5);
  assert.ok(visual.iconCenters.every(c=>c.x<=.75&&c.y<=.75),JSON.stringify(visual.iconCenters));
  await normal.locator('button[data-role="mode_6"]').hover();
  assert.ok(Number(await normal.locator('button[data-role="mode_6"]').evaluate(b=>getComputedStyle(b,"::after").opacity))>0);
  await page.mouse.move(510,790);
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
  // A pending start never disables the card or loses a subsequent stop.
  await page.evaluate(()=>{
    window.calls=[];window.resolvers=[];
    const h=window.fixture(1);
    h.callService=(...args)=>{window.calls.push(args);return new Promise(resolve=>window.resolvers.push(resolve));};
    window.card.setConfig({device:"entry-1"});window.card.hass=h;
  });
  const water=normal.locator('button[data-role="mode_6"]');
  await water.click();
  await page.waitForFunction(()=>window.calls.length===1);
  assert.ok(await water.isEnabled());
  assert.equal(await normal.locator(".mode:disabled").count(),0);
  assert.equal(await normal.locator(".status").innerText(),"Başlatılıyor…");
  await normal.locator('button[data-role="mode_9"]').click();
  assert.equal(await page.evaluate(()=>window.calls.length),1);
  await water.click();
  await page.waitForFunction(()=>window.calls.length===2);
  assert.deepEqual(await page.evaluate(()=>window.calls),[
    ["switch","turn_on",{entity_id:"switch.renamed_1_mode_6"}],
    ["switch","turn_off",{entity_id:"switch.renamed_1_mode_6"}]]);
  assert.equal(await normal.locator(".status").innerText(),"Kapatılıyor…");
  await water.click();
  assert.equal(await page.evaluate(()=>window.calls.length),2,"duplicate stop while in flight is coalesced");
  await page.evaluate(()=>window.resolvers[0]());
  assert.equal(await normal.locator(".status").innerText(),"Kapatılıyor…","stale activation response must not override newer stop");
  await page.evaluate(()=>window.resolvers[1]());
  await page.waitForFunction(()=>window.card.shadowRoot.querySelector(".status").textContent==="Kapalı");
  // A rejected stop is shown explicitly, never as fake standby.
  await page.evaluate(()=>{
    const h=window.fixture(1);
    h.states["sensor.renamed_1_status"].state="Su Kaynatılıyor";
    h.states["sensor.renamed_1_status"].attributes.mode=6;
    h.states["switch.renamed_1_mode_6"].state="on";
    h.callService=async()=>{throw new Error("simulated rejection");};
    window.card.hass=h;
  });
  await water.click();
  await page.waitForFunction(()=>window.card.shadowRoot.querySelector(".status").textContent==="Kapatma doğrulanmadı");
  assert.equal(await water.getAttribute("aria-pressed"),"true");
  assert.ok(await water.isEnabled());
  // A timed-out start must be treated conservatively: next tap cancels.
  await page.evaluate(()=>{
    window.calls=[];
    const h=window.fixture(1);
    h.callService=async(...args)=>{window.calls.push(args);if(args[1]==="turn_on") throw new Error("simulated timeout");};
    window.card.setConfig({device:"entry-2"});
    window.card.setConfig({device:"entry-1"});
    window.card.hass=h;
  });
  await water.click();
  await page.waitForFunction(()=>window.card.shadowRoot.querySelector(".status").textContent==="Başlatma doğrulanmadı");
  await water.click();
  assert.deepEqual(await page.evaluate(()=>window.calls),[
    ["switch","turn_on",{entity_id:"switch.renamed_1_mode_6"}],
    ["switch","turn_off",{entity_id:"switch.renamed_1_mode_6"}]]);
  assert.deepEqual(errors,[]);
  console.log("PASS real Chromium: exact layout, card registry, safe clicks, no preview calls, visual picker, single/multi-device and missing selection");
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
