"""Karaca Connect Unofficial switches."""

import logging

from homeassistant.components.switch import SwitchEntity
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity import EntityCategory
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import (
    ACTIVE_MODE_IDS,
    DOMAIN,
    MODE_BABY_FOOD,
    MODE_BOILING_WATER,
    MODE_FILTER_COFFEE,
    MODE_STANDBY,
    MODE_TEA_BREWING,
    SETTING_CLEANING,
    SETTING_FILTER_COFFEE_NOTIFICATION,
    SETTING_FRESHNESS,
    SETTING_NO_WATER,
    SETTING_POWER_OFF,
    SETTING_REMINDERS,
    SETTING_TEA_NOTIFICATION,
    SETTING_VOICE,
)
from .entity_identity import card_attributes, scoped_unique_id
from .command_guard import CommandGuard

_LOGGER = logging.getLogger(__name__)

MODE_SWITCHES = [
    ("karaca_cay_demleme", "Çay Demleme", MODE_TEA_BREWING, "mdi:tea"),
    ("karaca_su_kaynatma", "Su Kaynatma", MODE_BOILING_WATER, "mdi:kettle"),
    ("karaca_filtre_kahve", "Filtre Kahve", MODE_FILTER_COFFEE, "mdi:coffee-maker"),
    ("karaca_mama_suyu", "Mama Suyu", MODE_BABY_FOOD, "mdi:baby-bottle"),
]

SETTING_SWITCHES = [
    ("karaca_cay_demleme_bildirimi", "Çay Demleme Bildirimi", SETTING_TEA_NOTIFICATION),
    ("karaca_filtre_kahve_bildirimi", "Filtre Kahve Bildirimi", SETTING_FILTER_COFFEE_NOTIFICATION),
    ("karaca_tazelik_bildirimi", "Tazelik Bildirimi", SETTING_FRESHNESS),
    ("karaca_kapanma_bildirimi", "Kapanma Bildirimi", SETTING_POWER_OFF),
    ("karaca_su_kalmadi_bildirimi", "Su Kalmadı Bildirimi", SETTING_NO_WATER),
    ("karaca_animsatici_bildirimler", "Anımsatıcı Bildirimler", SETTING_REMINDERS),
    ("karaca_konusma_sesi", "Konuşma Sesi", SETTING_VOICE),
    ("karaca_temizlik_bildirimi", "Temizlik Bildirimi", SETTING_CLEANING),
]


async def async_setup_entry(hass, entry, async_add_entities):
    data = hass.data[DOMAIN][entry.entry_id]
    api = data["api"]
    coordinator = data["coordinator"]
    try:
        settings = await api.get_settings()
    except Exception as err:
        _LOGGER.warning("Karaca settings could not be loaded: %s", err)
        settings = []
    command_guard = CommandGuard()
    entities = [
        KaracaModeSwitch(api, coordinator, entry, unique_id, name, mode_id, icon, command_guard)
        for unique_id, name, mode_id, icon in MODE_SWITCHES
    ]
    entities.extend(
        KaracaSettingSwitch(api, entry, unique_id, name, setting_id, settings)
        for unique_id, name, setting_id in SETTING_SWITCHES
    )
    async_add_entities(entities)


class KaracaBaseDevice:
    @property
    def device_info(self):
        return {
            "identifiers": {(DOMAIN, self.entry.entry_id)},
            "name": "Karaca Çaycı",
            "manufacturer": "AzadGLR",
            "model": "Çaysever Robotea Pro Connect 4in1",
        }


class KaracaModeSwitch(KaracaBaseDevice, CoordinatorEntity, SwitchEntity):
    """Güvenli mod switch'i."""

    def __init__(self, api, coordinator, entry, unique_id, name, mode_id, icon, command_guard):
        super().__init__(coordinator)
        self.api = api
        self.entry = entry
        self.mode_id = mode_id
        self._command_guard = command_guard
        self._attr_unique_id = scoped_unique_id(entry.entry_id, unique_id)
        self._attr_name = name
        self._attr_icon = icon

    @property
    def is_on(self):
        detail = self.coordinator.data.get("detail", {})
        return str(detail.get("mode")) == str(self.mode_id)

    @property
    def extra_state_attributes(self):
        detail = self.coordinator.data.get("detail", {})
        return {
            **card_attributes(self.entry, f"mode_{self.mode_id}"),
            "mode_id": self.mode_id,
            "current_mode": detail.get("mode"),
            "current_mode_name": detail.get("modeName"),
            "current_state": detail.get("modeStateLabel"),
            "safe_mode": True,
            "off_sends_standby_only_if_this_mode_is_active": True,
            "author": "AzadGLR",
        }

    def _schedule_refresh(self):
        self._command_guard.schedule_refresh(self.entry, self.hass, self.coordinator)

    def _mode_from(self, data):
        detail = (data or {}).get("detail") or {}
        meta = (data or {}).get("meta") or {}
        if str(meta.get("connected")).lower() in {"false", "0"}:
            raise HomeAssistantError("Karaca bağlantısı yok; cihazı doğrudan kontrol edin.")
        mode = str(detail.get("mode"))
        if mode not in {str(MODE_STANDBY), *(str(item) for item in ACTIVE_MODE_IDS)}:
            raise HomeAssistantError("Karaca cihaz durumu doğrulanamadı.")
        return mode

    def _require_available(self):
        if not self.available:
            raise HomeAssistantError("Karaca bağlantısı yok; cihazı doğrudan kontrol edin.")

    async def async_turn_on(self, **kwargs):
        guard = self._command_guard
        # Never queue a heating command behind a conflicting in-flight write.
        if guard.lock.locked():
            raise HomeAssistantError("Karaca önceki komutu işliyor.")
        async with guard.lock:
            self._require_available()
            current = self._mode_from(self.coordinator.data)
            if current == str(self.mode_id) and guard.command_hint in (None, current):
                self._schedule_refresh()
                return
            if not guard.allow():
                raise HomeAssistantError("Karaca komut koruması: birkaç saniye sonra tekrar deneyin.")
            guard.record_attempt(self.mode_id)
            try:
                await self.api.set_mode(self.mode_id, True)
                guard.record_accepted(self.mode_id)
            except Exception:
                # A network error may occur after the device accepted the write.
                # Keep the target briefly so an explicit stop is not discarded.
                guard.record_attempt(self.mode_id)
                raise
            finally:
                self._schedule_refresh()

    async def async_turn_off(self, **kwargs):
        guard = self._command_guard
        target = str(self.mode_id)
        # A stop is safety-relevant: serialize following the previous write,
        # but do NOT silently discard it because of an activation cooldown.
        # No task is created that can later start a heating mode.
        async with guard.lock:
            self._require_available()
            current = self._mode_from(self.coordinator.data)
            recent = guard.command_hint
            # The cloud may still report the prior state immediately after a
            # write. If it conflicts with our recent acknowledgement, obtain
            # one fresh read before deciding whether standby is appropriate.
            try:
                if recent is not None and current != recent:
                    current = self._mode_from(await self.api.get_detail())

                # Do not cancel another active program. Allow cancelling our own
                # recent attempted start even if the fresh state is still standby.
                if current != target and not (current == str(MODE_STANDBY) and recent == target):
                    return
                guard.record_attempt(MODE_STANDBY)
                try:
                    await self.api.set_mode(MODE_STANDBY, True)
                except Exception:
                    guard.record_attempt(MODE_STANDBY)
                    raise
                guard.record_accepted(MODE_STANDBY)
            finally:
                self._schedule_refresh()


class KaracaSettingSwitch(KaracaBaseDevice, SwitchEntity):
    """Bildirim ve ses ayarları."""

    def __init__(self, api, entry, unique_id, name, setting_id, initial_settings):
        self.api = api
        self.entry = entry
        self.setting_id = setting_id
        self._settings = initial_settings
        self._attr_unique_id = scoped_unique_id(entry.entry_id, unique_id)
        self._attr_name = name
        self._attr_icon = "mdi:bell"
        self._attr_entity_category = EntityCategory.CONFIG

    @property
    def is_on(self):
        for item in self._settings:
            if item.get("id") == self.setting_id:
                return item.get("value")
        return None

    @property
    def extra_state_attributes(self):
        return {"setting_id": self.setting_id, "author": "AzadGLR"}

    async def async_turn_on(self, **kwargs):
        await self.api.set_setting(self.setting_id, True)
        self._settings = await self.api.get_settings()
        self.async_write_ha_state()

    async def async_turn_off(self, **kwargs):
        await self.api.set_setting(self.setting_id, False)
        self._settings = await self.api.get_settings()
        self.async_write_ha_state()

    async def async_update(self):
        self._settings = await self.api.get_settings()
