"""Karaca Connect Unofficial integration."""

import logging
from datetime import timedelta
from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator

from .api import KaracaConnectApi
from .const import CONF_DEVICE_ID, CONF_EMAIL, CONF_PASSWORD, DOMAIN, PLATFORMS, VERSION
from .entity_identity import legacy_entity_ids, scoped_unique_id

_LOGGER = logging.getLogger(__name__)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

_CARD_URL = "/karaca_connect_static/karaca-connect-card.js"


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Serve only the bundled card and register it once with the frontend."""
    # A headless installation can still use all existing entities.
    if "frontend" in hass.config.components:
        try:
            from homeassistant.components import frontend

            await hass.http.async_register_static_paths([
                StaticPathConfig(
                    _CARD_URL,
                    str(Path(__file__).parent / "frontend" / "karaca-connect-card.js"),
                    False,
                )
            ])
            frontend.add_extra_js_url(hass, f"{_CARD_URL}?v={VERSION}")
        except Exception:
            _LOGGER.exception("Karaca dashboard card could not be registered; entity controls remain available")
    return True


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Scope v1 unique IDs to their existing config entry, preserving entity IDs."""
    if entry.version == 2:
        return True
    if entry.version != 1:
        return False

    registry = er.async_get(hass)
    changes = []
    for entity in er.async_entries_for_config_entry(registry, entry.entry_id):
        if entity.platform != DOMAIN or entity.unique_id not in legacy_entity_ids(entity.domain):
            continue
        new_id = scoped_unique_id(entry.entry_id, entity.unique_id)
        existing = registry.async_get_entity_id(entity.domain, DOMAIN, new_id)
        if existing is not None and existing != entity.entity_id:
            _LOGGER.error("Karaca entity migration has a conflicting unique ID; no registry changes made")
            return False
        changes.append((entity.entity_id, new_id))

    # Validate all collisions before changing anything. Entity IDs, device
    # associations, automations, history and user's registry preferences remain.
    for entity_id, new_id in changes:
        registry.async_update_entity(entity_id, new_unique_id=new_id)
    hass.config_entries.async_update_entry(entry, version=2)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    session = async_get_clientsession(hass)
    api = KaracaConnectApi(
        session=session,
        email=entry.data[CONF_EMAIL],
        password=entry.data[CONF_PASSWORD],
        device_id=entry.data.get(CONF_DEVICE_ID),
    )

    async def async_update_data():
        return await api.get_detail()

    coordinator = DataUpdateCoordinator(
        hass,
        _LOGGER,
        name="Karaca Connect Unofficial",
        update_method=async_update_data,
        update_interval=timedelta(seconds=10),
    )
    await api.login()
    await api.resolve_device_id()
    await coordinator.async_config_entry_first_refresh()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = {"api": api, "coordinator": coordinator}
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unload_ok:
        hass.data[DOMAIN].pop(entry.entry_id, None)
    return unload_ok
