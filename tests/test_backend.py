"""Integration tests using Home Assistant's real entity base and registry API."""
import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

import pytest

from custom_components.karaca_connect import async_migrate_entry, async_setup
from custom_components.karaca_connect.command_guard import CommandGuard
from custom_components.karaca_connect.const import DOMAIN
from custom_components.karaca_connect.entity_identity import card_attributes, scoped_unique_id
from custom_components.karaca_connect.sensor import KaracaStatusSensor
from custom_components.karaca_connect.switch import KaracaModeSwitch, KaracaSettingSwitch


def entry(key, version=1):
    return SimpleNamespace(entry_id=key, version=version, title=f"Karaca {key}")


def registry_entry(owner, domain, uid, entity_id, platform=DOMAIN):
    return SimpleNamespace(config_entry_id=owner, domain=domain, unique_id=uid, entity_id=entity_id, platform=platform)


@pytest.mark.asyncio
async def test_migration_preserves_existing_entity_ids_and_skips_unrelated():
    ent=entry("deviceA")
    hass=SimpleNamespace(config_entries=Mock())
    registry=Mock()
    registry.async_get_entity_id.return_value=None
    entries=[
        registry_entry("deviceA","sensor","karaca_cayci_durum","sensor.my_existing_status"),
        registry_entry("deviceA","switch","karaca_cay_demleme","switch.custom_tea"),
        registry_entry("deviceA","switch","karaca_konusma_sesi","switch.my_voice"),
        registry_entry("deviceA","switch","unrelated","switch.other"),
    ]
    with patch("custom_components.karaca_connect.er.async_get",return_value=registry), patch("custom_components.karaca_connect.er.async_entries_for_config_entry",return_value=entries) as lookup:
        assert await async_migrate_entry(hass,ent)
    lookup.assert_called_once_with(registry,"deviceA")
    assert [x.args for x in registry.async_update_entity.call_args_list] == [
        ("sensor.my_existing_status",),("switch.custom_tea",),("switch.my_voice",)]
    assert [x.kwargs["new_unique_id"] for x in registry.async_update_entity.call_args_list] == [
        "deviceA:karaca_cayci_durum","deviceA:karaca_cay_demleme","deviceA:karaca_konusma_sesi"]
    hass.config_entries.async_update_entry.assert_called_once_with(ent,version=2)


@pytest.mark.asyncio
async def test_migration_conflict_does_not_modify_any_entry():
    ent=entry("deviceB")
    hass=SimpleNamespace(config_entries=Mock())
    registry=Mock()
    registry.async_get_entity_id.side_effect=[None,"switch.collision"]
    rows=[registry_entry("deviceB","sensor","karaca_cayci_durum","sensor.legacy"),
          registry_entry("deviceB","switch","karaca_su_kaynatma","switch.water")]
    with patch("custom_components.karaca_connect.er.async_get",return_value=registry), patch("custom_components.karaca_connect.er.async_entries_for_config_entry",return_value=rows):
        assert not await async_migrate_entry(hass,ent)
    registry.async_update_entity.assert_not_called()
    hass.config_entries.async_update_entry.assert_not_called()


@pytest.mark.asyncio
async def test_already_migrated_and_unsupported_versions_are_unchanged():
    hass=SimpleNamespace(config_entries=Mock())
    assert await async_migrate_entry(hass,entry("A",2))
    assert not await async_migrate_entry(hass,entry("A",3))
    hass.config_entries.async_update_entry.assert_not_called()


def test_device_identity_and_markers_are_distinct_and_no_cloud_data():
    a,b=entry("A"),entry("B")
    c=Mock(data={"detail":{"mode":1},"meta":{"connected":True}},last_update_success=True)
    c.config_entry=None
    api=Mock()
    s1,s2=KaracaStatusSensor(c,a),KaracaStatusSensor(c,b)
    assert s1.unique_id != s2.unique_id
    assert s1.extra_state_attributes["karaca_card_device"] == "A"
    assert s2.extra_state_attributes["karaca_card_device"] == "B"
    m1=KaracaModeSwitch(api,c,a,"karaca_cay_demleme","Tea",9,"mdi:tea",CommandGuard())
    m2=KaracaModeSwitch(api,c,b,"karaca_cay_demleme","Tea",9,"mdi:tea",CommandGuard())
    assert m1.unique_id != m2.unique_id
    assert m1.extra_state_attributes["karaca_card_role"] == "mode_9"
    setting=KaracaSettingSwitch(api,b,"karaca_konusma_sesi","Voice",7,[])
    assert setting.unique_id == scoped_unique_id("B","karaca_konusma_sesi")
    assert "karaca_card_role" not in setting.extra_state_attributes
    assert card_attributes(a,"status") == {"karaca_card_device":"A","karaca_card_role":"status","karaca_card_name":"Karaca A"}


@pytest.mark.asyncio
async def test_modes_use_per_device_guard_and_do_not_turn_off_inactive_mode():
    api=SimpleNamespace(set_mode=AsyncMock())
    c=Mock(data={"detail":{"mode":1},"meta":{"connected":True}},last_update_success=True)
    c.config_entry=None
    guard=CommandGuard()
    a=entry("A")
    tea=KaracaModeSwitch(api,c,a,"karaca_cay_demleme","Tea",9,"mdi:tea",guard)
    water=KaracaModeSwitch(api,c,a,"karaca_su_kaynatma","Water",6,"mdi:kettle",guard)
    b=KaracaModeSwitch(api,c,entry("B"),"karaca_su_kaynatma","Water",6,"mdi:kettle",CommandGuard())
    for m in (tea,water,b):
        m._double_refresh=AsyncMock()
    await tea.async_turn_on()
    await water.async_turn_on()  # same device within cooldown, blocked
    await b.async_turn_on()      # separate device, allowed
    assert [x.args for x in api.set_mode.call_args_list] == [(9,True),(6,True)]
    await tea.async_turn_off()  # current mode is standby, not tea
    assert api.set_mode.await_count==2
    c.last_update_success=False
    await b.async_turn_on()
    assert api.set_mode.await_count==2


@pytest.mark.asyncio
async def test_card_module_registration_when_frontend_present_and_headless_safe():
    from homeassistant.components import frontend
    hass=SimpleNamespace(config=SimpleNamespace(components={"frontend"}),http=SimpleNamespace(async_register_static_paths=AsyncMock()))
    with patch.object(frontend,"add_extra_js_url") as add:
        assert await async_setup(hass,{})
    path=hass.http.async_register_static_paths.call_args.args[0][0]
    assert path.url_path=="/karaca_connect_static/karaca-connect-card.js"
    from pathlib import Path
    assert Path(path.path).is_file()
    add.assert_called_once_with(hass,"/karaca_connect_static/karaca-connect-card.js?v=1.0.5")
    headless=SimpleNamespace(config=SimpleNamespace(components=set()))
    assert await async_setup(headless,{})
