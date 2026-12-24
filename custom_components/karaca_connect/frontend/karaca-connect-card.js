/* Karaca Connect Unofficial — native, dependency-free dashboard card. */
const TYPE = "karaca-connect-card";
const DOMAIN = "karaca_connect";
const MODES = [
  { role: "mode_9", label: "Çay Demleme", icon: "mdi:tea", tone: "tea" },
  { role: "mode_6", label: "Su Kaynatma", icon: "mdi:kettle-steam", tone: "water" },
  { role: "mode_2", label: "Filtre Kahve", icon: "mdi:coffee-maker", tone: "coffee" },
  { role: "mode_13", label: "Mama Suyu", icon: "mdi:baby-bottle", tone: "baby" },
];
const ROLES = new Set(["status", ...MODES.map((mode) => mode.role)]);
const OFF = new Set(["", "kapalı", "off", "pasif", "beklemede", "standby"]);
const MISSING = new Set(["", "unknown", "unavailable", "none"]);

// Registry identity and integration-owned state markers, never entity names.
// An offline device remains selectable when the device registry is available.
export function discoverDevices(hass) {
  const groups = new Map();
  const ensure = (key) => {
    if (!groups.has(key)) groups.set(key, { key, name: "Karaca Çaycı", roles: {}, ambiguous: new Set() });
    return groups.get(key);
  };
  for (const device of Object.values(hass?.devices || {})) {
    const identifier = (device.identifiers || []).find((id) =>
      Array.isArray(id) && id[0] === DOMAIN && typeof id[1] === "string");
    if (!identifier) continue;
    const group = ensure(identifier[1]);
    group.registryId = device.id;
    group.name = device.name_by_user || device.name || group.name;
    group.customName = device.name_by_user;
    group.area = hass?.areas?.[device.area_id]?.name || "";
  }
  for (const [entityId, state] of Object.entries(hass?.states || {})) {
    const a = state?.attributes || {};
    const key = a.karaca_card_device;
    const role = a.karaca_card_role;
    if (typeof key !== "string" || !key || !ROLES.has(role)) continue;
    if (role === "status" ? !entityId.startsWith("sensor.") : !entityId.startsWith("switch.")) continue;
    if (role !== "status" && String(a.mode_id) !== role.slice(5)) continue;
    const reg = hass?.entities?.[entityId];
    if (reg?.platform && reg.platform !== DOMAIN) continue;
    const group = ensure(key);
    if (reg?.device_id && group.registryId && reg.device_id !== group.registryId) {
      group.ambiguous.add(role);
      continue;
    }
    if (group.roles[role] && group.roles[role] !== entityId) group.ambiguous.add(role);
    else group.roles[role] = entityId;
    if (a.karaca_card_name) group.entryName = String(a.karaca_card_name);
  }
  return [...groups.values()].map((g) => {
    for (const role of g.ambiguous) delete g.roles[role];
    g.label = g.customName || g.entryName || g.name;
    return g;
  }).sort((a, b) => a.label.localeCompare(b.label, "tr") || a.key.localeCompare(b.key));
}

export function stubConfig(hass) {
  const devices = discoverDevices(hass);
  return devices.length === 1 ? { device: devices[0].key } : {};
}

const lower = (s) => String(s ?? "").trim().toLocaleLowerCase("tr-TR");
const unavailable = (state) => !state || MISSING.has(lower(state.state));
const connected = (hass, state) => hass?.connected !== false && !unavailable(state)
  && ![false, 0, "0", "false"].includes(state.attributes?.connected);
const headerTone = (status) => {
  const phase = lower(status?.state);
  if (String(status?.attributes?.mode) === "1" || OFF.has(phase) || MISSING.has(phase)) return "";
  if (phase.includes("kaynadı") || phase.includes("taze") || phase === "tamamlandı") return "teal";
  if (phase.includes("kaynatılıyor") || ["hata", "arıza", "su yok", "su az"].includes(phase)) return "coral";
  if (/demleniyor|hazırlanıyor|kahve|mama suyu|beklemiş|çalışıyor|aktif/.test(phase)) return "gold";
  return "";
};

// Explicit stored identity: a vanished selection never falls back to another
// appliance. No device is auto-commanded by discovery, preview or config edits.
export function cardModel(hass, config) {
  const groups = discoverDevices(hass);
  const group = typeof config?.device === "string" && config.device
    ? groups.find((g) => g.key === config.device) : undefined;
  const statusId = group?.roles.status;
  const status = hass?.states?.[statusId];
  const online = Boolean(group && connected(hass, status));
  const phase = lower(status?.state);
  const isRunning = online && String(status?.attributes?.mode) !== "1" && !OFF.has(phase);
  const phrase = group
    ? (online ? String(status.state).trim() : "Bağlantı yok")
    : config?.device ? "Cihaz bulunamadı"
    : groups.length ? "Cihaz seçin" : "Karaca cihazı yok";
  return {
    group,
    name: group?.customName || (group && groups.length > 1 ? group.label : "Karaca Çaycı"),
    statusId, phrase, tone: online ? headerTone(status) : "", online,
    modes: MODES.map((mode) => {
      const entityId = group?.roles[mode.role];
      const state = hass?.states?.[entityId];
      const valid = online && state && ["on", "off"].includes(state.state);
      const active = Boolean(valid && state.state === "on" && isRunning);
      return {
        ...mode, entityId, valid: Boolean(valid), active,
        state: state?.state, updated: state?.last_updated,
        tone: active ? (mode.tone === "water" ? (/kaynadı|tamamlandı/.test(phase) ? "teal" : "coral")
          : mode.tone === "tea" ? "gold" : mode.tone === "coffee" ? "coffee" : "teal") : "",
      };
    }),
  };
}

const CSS = `
:host{display:block;min-width:0}
ha-card{display:block;padding:8px 10px 10px;border-radius:22px;background:linear-gradient(90deg,rgba(31,31,31,.97) 0%,rgba(31,31,31,.82) 44%,rgba(31,31,31,.48) 75%,rgba(31,31,31,.17) 100%);border:0;box-shadow:none;overflow:hidden;box-sizing:border-box}
.grid{display:grid;grid-template-areas:"header header" "tea water" "coffee baby";grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:38px 44px 44px;gap:6px}
button{position:relative;font:inherit;font-size:1.2em;line-height:normal;color:var(--primary-text-color,#ddd);width:100%;min-width:0;box-sizing:border-box;text-align:left;cursor:pointer;outline-offset:-2px;border:0;box-shadow:none;overflow:hidden;-webkit-tap-highlight-color:transparent}
button:focus-visible{outline:2px solid var(--primary-color,#9ed9cc)}
button:disabled{cursor:default}
ha-ripple{position:absolute;inset:0;pointer-events:none;border-radius:inherit;color:var(--primary-text-color,#ddd);--ha-ripple-color:var(--primary-text-color,#ddd)}
/* HA's original native ripple drives hover/press; graceful fallback for older hosts. */
button:has(ha-ripple:not(:defined))::after{content:"";position:absolute;inset:0;background:currentColor;opacity:0;pointer-events:none;border-radius:inherit}
@media(hover:hover){button:not(:disabled):has(ha-ripple:not(:defined)):hover::after{opacity:var(--ha-ripple-hover-opacity,.04)}}
button:not(:disabled):has(ha-ripple:not(:defined)):active::after{opacity:.1}
.mode[data-pending]{box-shadow:inset 0 0 0 1px rgba(255,255,255,.15)}
.header{grid-area:header;display:grid;grid-template-columns:28px minmax(0,1fr) minmax(0,max-content);align-items:center;gap:8px;height:38px;padding:0 8px;border-radius:10px;background:transparent}
.icon{width:28px;height:28px;border-radius:8px;background:rgba(255,255,255,.06);display:flex;align-items:center;justify-content:center;flex-shrink:0}
ha-icon{display:flex;align-items:center;justify-content:center;flex:0 0 17px;line-height:0;font-size:0;--mdc-icon-size:17px;--ha-icon-display:block;width:17px;height:17px;color:var(--secondary-text-color,#b7b7b7)}
.title{font-size:13px;font-weight:600;line-height:1.15;white-space:normal;overflow:hidden}
.status{justify-self:end;padding:4px 8px;border-radius:999px;max-width:clamp(84px,25vw,145px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:550;line-height:normal;background:rgba(255,255,255,.075);color:var(--secondary-text-color,#bbb);box-sizing:border-box}
.mode{display:grid;grid-template-columns:28px minmax(0,1fr);align-items:center;gap:8px;height:44px;padding:0 8px;border-radius:11px;background:rgba(255,255,255,.045)}
.mode .label{font-size:12px;font-weight:500;line-height:1.15;white-space:normal;overflow:hidden}
.mode:disabled{opacity:.55}
.mode[data-active]{background:linear-gradient(110deg,rgba(var(--tone),.17),rgba(var(--tone),.055));box-shadow:inset 0 0 0 1px rgba(var(--tone),.22)}
[data-tone=teal]{--tone:158,217,204;--tone-solid:#9ed9cc}
[data-tone=coral]{--tone:255,171,142;--tone-solid:#ffab8e}
[data-tone=gold]{--tone:228,180,121;--tone-solid:#e4b479}
[data-tone=coffee]{--tone:223,182,155;--tone-solid:#dfb69b}
[data-tone]:not([data-tone=""]) ha-icon{color:var(--tone-solid)}
[data-tone]:not([data-tone=""]) .icon{background:rgba(var(--tone),.13)}
.header[data-tone]:not([data-tone=""]) .icon{background:rgba(var(--tone),.11)}
.header[data-tone]:not([data-tone=""]) .status{background:rgba(var(--tone),.12);color:var(--tone-solid)}
@media(prefers-reduced-motion:no-preference){.mode,.icon,.status{transition:background .18s ease,color .18s ease,box-shadow .18s ease}}
@media (max-width:320px){.header,.mode{gap:5px;padding-inline:6px}.status{max-width:90px}}
`;

const ElementBase = globalThis.HTMLElement || class {};
function emit(el, event, detail) {
  el.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true }));
}
function previewContext(el) {
  let current = el;
  while (current) {
    if (current.inert || current.hasAttribute?.("inert") ||
        ["hui-card-picker", "hui-card-preview", "hui-dialog-edit-card", "hui-card-element-editor"].includes(current.localName)) return true;
    current = current.parentElement || current.getRootNode?.()?.host;
  }
  return false;
}

export class KaracaConnectCard extends ElementBase {
  constructor() {
    super();
    this._config = {};
    this._intent = undefined;
    const shadow = this.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>${CSS}</style><ha-card><div class="grid">
      <button class="header" type="button" aria-label="Karaca Çaycı durum bilgisi"><span class="icon"><ha-icon icon="mdi:kettle-steam-outline"></ha-icon></span><span class="title"></span><span class="status" role="status" aria-live="polite"></span><ha-ripple aria-hidden="true"></ha-ripple></button>
      ${MODES.map((mode, index) => `<button class="mode" type="button" style="grid-area:${["tea","water","coffee","baby"][index]}" data-role="${mode.role}" aria-label="${mode.label}"><span class="icon"><ha-icon icon="${mode.icon}"></ha-icon></span><span class="label">${mode.label}</span><ha-ripple aria-hidden="true"></ha-ripple></button>`).join("")}
      </div></ha-card>`;
    this._header = shadow.querySelector(".header");
    this._title = shadow.querySelector(".title");
    this._status = shadow.querySelector(".status");
    this._buttons = [...shadow.querySelectorAll(".mode")];
    this._header.addEventListener("click", () => this._moreInfo("status"));
    for (const button of this._buttons) {
      const role = button.dataset.role;
      let timer, held = false;
      const clear = () => { clearTimeout(timer); timer = undefined; };
      button.addEventListener("pointerdown", (event) => {
        held = false;
        if (event.button !== 0) return;
        timer = setTimeout(() => { held = true; this._moreInfo(role); }, 500);
      });
      for (const event of ["pointerup", "pointercancel", "pointerleave"]) button.addEventListener(event, clear);
      button.addEventListener("contextmenu", (event) => { event.preventDefault(); clear(); held = true; this._moreInfo(role); });
      button.addEventListener("click", (event) => {
        if (held && event.detail !== 0) { held = false; return; }
        this._toggle(role);
      });
    }
  }
  setConfig(config) {
    if (this._config.device !== config.device) {
      this._intent = undefined;
      clearTimeout(this._intentTimer);
      clearTimeout(this._errorTimer);
      this._error = undefined;
    }
    this._config = { ...config };
    this._render();
  }
  set hass(hass) { this._hass = hass; this._render(); }
  static getStubConfig(hass) { return stubConfig(hass); }
  static getConfigElement() { return document.createElement("karaca-connect-card-editor"); }
  getCardSize() { return 3; }
  // Sections must follow the actual card height, not reserve three fixed rows.
  getGridOptions() { return { rows: "auto", columns: 12, min_columns: 6 }; }
  connectedCallback() { this._render(); }
  _model() { return cardModel(this._hass, this._config); }
  _render() {
    const m = this._model();
    // Confirmation is always the actual HA state, not the user's last tap.
    if (this._intent && !this._intent.inFlight) {
      const observed = m.modes.find((mode) => mode.role === this._intent.role);
      const expected = this._intent.action === "turn_on" ? "on" : "off";
      const fresh = !this._intent.uncertain || (observed?.updated && observed.updated !== this._intent.observedUpdate);
      if (observed?.valid && observed.state === expected && fresh) {
        this._intent = undefined;
        clearTimeout(this._intentTimer);
      }
    }
    this._title.textContent = m.name;
    const progress = this._intent
      ? (this._intent.action === "turn_on" ? "Başlatılıyor…" : "Kapatılıyor…") : "";
    this._status.textContent = m.online ? (this._error || progress || m.phrase) : m.phrase;
    this._status.title = this._status.textContent;
    this._header.dataset.tone = m.tone;
    this._header.disabled = !m.statusId;
    this._header.querySelector("ha-ripple").toggleAttribute("disabled", this._header.disabled);
    this._header.setAttribute("aria-label", `${m.name}: ${m.phrase}`);
    m.modes.forEach((mode, i) => {
      const button = this._buttons[i];
      // Keep a valid control clickable during writes/refreshes, in particular
      // so the user can cancel a just-requested activation.
      button.disabled = !mode.valid;
      button.querySelector("ha-ripple").toggleAttribute("disabled", button.disabled);
      const pending = this._intent?.role === mode.role;
      button.toggleAttribute("data-pending", pending);
      button.setAttribute("aria-busy", String(pending));
      button.dataset.tone = mode.tone;
      button.toggleAttribute("data-active", mode.active);
      button.setAttribute("aria-pressed", String(mode.active));
    });
  }
  _moreInfo(role) {
    if (previewContext(this)) return;
    const m = this._model();
    const entityId = role === "status" ? m.statusId : m.modes.find((mode) => mode.role === role)?.entityId;
    if (entityId) emit(this, "hass-more-info", { entityId });
  }
  _setError(message, timeout = 3000) {
    clearTimeout(this._errorTimer);
    this._error = message;
    this._render();
    this._errorTimer = setTimeout(() => {
      this._error = undefined;
      this._render();
    }, timeout);
  }
  async _toggle(role) {
    if (!this.isConnected || previewContext(this)) return;
    const mode = this._model().modes.find((m) => m.role === role);
    if (!mode?.valid || !mode.entityId || !this._hass?.callService) return;
    const prior = this._intent;
    // A second tap of an activation (even before the cloud state changes)
    // means stop. Never queue/repeat a heating command when a write is pending.
    if (prior?.role === role && prior.action === "turn_off" &&
        (prior.inFlight || Date.now() - prior.acceptedAt < 1000)) {
      this._render();
      return;
    }
    if (prior?.inFlight && prior.role !== role) {
      this._setError("Önceki işlem sürüyor");
      return;
    }
    const action = prior?.role === role
      ? "turn_off" : mode.state === "on" ? "turn_off" : "turn_on";
    const request = { role, action, inFlight: true, observedUpdate: mode.updated };
    clearTimeout(this._intentTimer);
    clearTimeout(this._errorTimer);
    this._intent = request;
    this._error = undefined;
    this._render();
    try {
      await this._hass.callService("switch", action, { entity_id: mode.entityId });
      // A stop can have superseded the initial start promise.
      if (this._intent !== request) return;
      request.inFlight = false;
      request.acceptedAt = Date.now();
      this._render();
      this._waitForState(request);
    } catch (error) {
      if (this._intent !== request) return;
      const msg = String(error?.message || "");
      const knownRejection = action === "turn_on" && (msg.includes("komut koruması") || msg.includes("önceki komutu"));
      if (knownRejection) {
        this._intent = undefined;
        this._setError(msg.includes("komut koruması") ? "Biraz bekleyin" : "Önceki işlem sürüyor");
      } else {
        // If a network response is lost, an activation may already have
        // reached the device. A second tap must still be a safe stop, not
        // another start. Do not assume a stale off state confirms a failed stop.
        request.inFlight = false;
        request.uncertain = true;
        request.acceptedAt = Date.now();
        this._setError(action === "turn_off" ? "Kapatma doğrulanmadı" : "Başlatma doğrulanmadı", 4000);
        this._waitForState(request);
      }
    }
  }
  _waitForState(request) {
    if (this._intent !== request) return;
    clearTimeout(this._intentTimer);
    this._intentTimer = setTimeout(() => {
      if (this._intent === request) {
        this._intent = undefined;
        this._setError("Durum doğrulanmadı");
      }
    }, 10000);
  }
}

export class KaracaConnectCardEditor extends ElementBase {
  constructor() {
    super();
    this._config = {};
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>:host{display:block;padding:4px 0}label{display:block;font-size:13px;margin:6px 0;color:var(--primary-text-color)}select{box-sizing:border-box;width:100%;padding:12px;border-radius:8px;background:var(--card-background-color);border:1px solid var(--divider-color);color:var(--primary-text-color);font:inherit}p{font-size:13px;color:var(--secondary-text-color);line-height:1.4}</style><label for="device">Karaca cihazı</label><select id="device"></select><p role="status"></p>`;
    this._select = root.querySelector("select");
    this._help = root.querySelector("p");
    this._select.addEventListener("change", () => {
      if (this._select.value) this._pick(this._select.value);
    });
  }
  setConfig(config) { this._config = { ...config }; this._update(); }
  set hass(hass) { this._hass = hass; this._update(); }
  connectedCallback() { this._update(); }
  _pick(key) {
    if (!discoverDevices(this._hass).some((device) => device.key === key)) return;
    if (this._config.device === key) return;
    this._config = { ...this._config, type: "custom:" + TYPE, device: key };
    emit(this, "config-changed", { config: { ...this._config } });
    this._update();
  }
  _update() {
    const devices = discoverDevices(this._hass);
    const key = this._config.device || "";
    const signature = JSON.stringify([key, devices.map((d) => [d.key, d.label, d.area])]);
    if (signature !== this._signature) {
      this._signature = signature;
      this._select.replaceChildren();
      const add = (value, label, disabled = false) => {
        const option = document.createElement("option");
        option.value = value; option.textContent = label; option.disabled = disabled;
        this._select.append(option);
      };
      if (!key || !devices.some((d) => d.key === key)) add(key, key ? "Kayıtlı cihaz bulunamadı" : "Cihaz seçin", true);
      for (const d of devices) {
        const same = devices.filter((item) => item.label === d.label && item.area === d.area);
        const suffix = same.length > 1 ? ` · ${same.indexOf(d) + 1}` : "";
        add(d.key, d.label + (d.area ? " · " + d.area : "") + suffix);
      }
      this._select.value = key;
      this._select.disabled = devices.length === 0;
      this._help.textContent = !devices.length
        ? "Önce Ayarlar → Cihazlar ve Hizmetler bölümünde Karaca Connect entegrasyonunu ekleyin."
        : devices.length === 1 ? "Tek Karaca cihazı algılandı."
        : "Kartta göstermek istediğiniz Karaca cihazını seçin.";
    }
    if (!key && devices.length === 1 && this.isConnected) {
      queueMicrotask(() => {
        const current = discoverDevices(this._hass);
        if (!this._config.device && current.length === 1) this._pick(current[0].key);
      });
    }
  }
}

if (globalThis.customElements) {
  if (!customElements.get(TYPE)) customElements.define(TYPE, KaracaConnectCard);
  if (!customElements.get(TYPE + "-editor")) customElements.define(TYPE + "-editor", KaracaConnectCardEditor);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((card) => card.type === TYPE)) window.customCards.push({
    type: TYPE, name: "Karaca Çaycı", description: "Karaca Connect 4'ü 1 arada cihaz kontrol kartı",
    preview: true, documentationURL: "https://github.com/Azadglr/karaca-connect-unofficial#dashboard",
    getEntitySuggestion: (hass, entityId) => {
      const group = discoverDevices(hass).find((d) => Object.values(d.roles).includes(entityId));
      return group ? { config: { type: "custom:" + TYPE, device: group.key } } : null;
    },
  });
}
