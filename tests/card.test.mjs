import assert from "node:assert/strict";
import test from "node:test";
import {discoverDevices, stubConfig, cardModel} from "../custom_components/karaca_connect/frontend/karaca-connect-card.js";

export function fixture(devices = 1) {
  const hass = { connected: true, devices: {}, entities: {}, areas: { kitchen: { name: "Mutfak" } }, states: {} };
  for (let n = 1; n <= devices; n++) {
    const key = "entry-" + n, deviceId = "ha-device-" + n, prefix = "renamed_" + n;
    hass.devices[deviceId] = { id: deviceId, identifiers: [["karaca_connect", key]], name: n === 1 ? "Karaca Çaycı" : "Karaca 2", area_id: "kitchen" };
    const roles = [["status", "sensor", 1], ["mode_9", "switch", 9], ["mode_6","switch",6], ["mode_2","switch",2], ["mode_13","switch",13]];
    for (const [role, domain, mode] of roles) {
      const id = domain + "." + prefix + "_" + role;
      hass.entities[id] = { platform: "karaca_connect", device_id: deviceId };
      hass.states[id] = { state: role === "status" ? "Kapalı" : "off", attributes: {
        karaca_card_device: key, karaca_card_role: role, karaca_card_name: "Cihaz " + n,
        ...(role === "status" ? {mode: 1, connected: true} : {mode_id: mode}),
      }};
    }
  }
  return hass;
}
test("zero, one, many: automatic selection only with one device", () => {
  assert.deepEqual(stubConfig(fixture(0)), {});
  assert.deepEqual(stubConfig(fixture(1)), {device:"entry-1"});
  assert.deepEqual(stubConfig(fixture(2)), {});
  assert.ok(cardModel(fixture(2), {}).modes.every((m) => !m.valid));
});
test("two devices with similar names resolve only selected identity and renamed entities", () => {
  const hass = fixture(2);
  const model = cardModel(hass, {device:"entry-2"});
  assert.equal(model.name, "Cihaz 2");
  assert.equal(model.group.area, "Mutfak");
  assert.ok(model.modes.every((m) => m.valid && m.entityId.startsWith("switch.renamed_2_")));
  assert.notEqual(model.statusId, cardModel(hass, {device:"entry-1"}).statusId);
});
test("stored missing selection never falls back to remaining device", () => {
  const hass = fixture(1);
  assert.equal(cardModel(hass, {device:"entry-2"}).phrase,"Cihaz bulunamadı");
  assert.ok(cardModel(hass, {device:"entry-2"}).modes.every((m) => !m.valid));
});
test("offline registered device is offered with all controls disabled", () => {
  const hass = fixture(1);
  delete hass.states["sensor.renamed_1_status"];
  assert.equal(discoverDevices(hass).length, 1);
  assert.equal(cardModel(hass,{device:"entry-1"}).phrase,"Bağlantı yok");
  assert.ok(cardModel(hass,{device:"entry-1"}).modes.every((m) => !m.valid));
});
test("lost frontend connection and actual cloud disconnect both disable controls", () => {
  const hass=fixture();
  hass.connected=false;
  assert.equal(cardModel(hass,{device:"entry-1"}).online,false);
  hass.connected=true; hass.states["sensor.renamed_1_status"].attributes.connected=false;
  assert.equal(cardModel(hass,{device:"entry-1"}).online,false);
});
test("water state colors preserve boiling vs completed and standby clears stale on", () => {
  const hass=fixture();
  const s=hass.states["sensor.renamed_1_status"];
  const sw=hass.states["switch.renamed_1_mode_6"];
  sw.state="on"; s.attributes.mode=6; s.state="Su Kaynatılıyor";
  assert.equal(cardModel(hass,{device:"entry-1"}).modes[1].tone,"coral");
  s.state="Su Kaynadı";
  assert.equal(cardModel(hass,{device:"entry-1"}).modes[1].tone,"teal");
  s.state="Kapalı"; s.attributes.mode=1;
  assert.equal(cardModel(hass,{device:"entry-1"}).modes[1].active,false);
});
test("duplicate role or cross-device mismatch cannot be commanded", () => {
  const hass=fixture(2);
  const source=hass.states["switch.renamed_1_mode_6"];
  hass.states["switch.duplicate"]=structuredClone(source);
  assert.equal(cardModel(hass,{device:"entry-1"}).modes[1].valid,false);
  delete hass.states["switch.duplicate"];
  hass.states["switch.renamed_2_mode_6"].attributes.karaca_card_device="entry-1";
  assert.equal(cardModel(hass,{device:"entry-1"}).modes[1].valid,false);
  assert.equal(cardModel(hass,{device:"entry-2"}).modes[1].valid,false);
});
test("unrelated and wrong role entities are excluded", () => {
  const hass=fixture(1);
  hass.states["switch.fake"]={state:"on",attributes:{karaca_card_device:"entry-1",karaca_card_role:"mode_6",mode_id:2}};
  assert.equal(cardModel(hass,{device:"entry-1"}).modes[1].entityId,"switch.renamed_1_mode_6");
  hass.entities["switch.renamed_1_mode_6"].platform="template";
  assert.equal(cardModel(hass,{device:"entry-1"}).modes[1].valid,false);
});
test("no registry still supports explicit integration-owned state markers",() => {
  const hass=fixture();
  delete hass.devices; delete hass.entities; delete hass.areas;
  assert.deepEqual(stubConfig(hass),{device:"entry-1"});
  assert.equal(cardModel(hass,{device:"entry-1"}).modes[0].valid,true);
});
