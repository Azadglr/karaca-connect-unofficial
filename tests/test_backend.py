"""Integration tests using Home Assistant's real entity base and registry API."""
import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

import pytest
from homeassistant.exceptions import HomeAssistantError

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


def fake_coordinator(mode=1):
    c = Mock(data={"detail":{"mode":mode},"meta":{"connected":True}},last_update_success=True)
    c.config_entry = None
    return c


def mode_switch(api, coordinator, e, mode, guard):
    switch = KaracaModeSwitch(api, coordinator, e, f"test_{mode}", "Mode", mode, "mdi:kettle", guard)
    switch._schedule_refresh = Mock()
    return switch


@pytest.mark.asyncio
async def test_cooldown_only_blocks_activation_not_standby():
    api=SimpleNamespace(set_mode=AsyncMock(),get_detail=AsyncMock(return_value={"detail":{"mode":1},"meta":{"connected":True}}))
    c=fake_coordinator()
    guard=CommandGuard()
    a=entry("A")
    tea=mode_switch(api,c,a,9,guard)
    water=mode_switch(api,c,a,6,guard)
    b=mode_switch(api,c,entry("B"),6,CommandGuard())

    await tea.async_turn_on()
    with pytest.raises(HomeAssistantError,match="komut koruması"):
        await water.async_turn_on()       # heating on same device blocked
    await b.async_turn_on()               # separate device
    await water.async_turn_off()         # must not cancel tea
    assert [x.args for x in api.set_mode.call_args_list] == [(9,True),(6,True)]
    await tea.async_turn_off()           # even with stale standby and 5s cooldown
    assert [x.args for x in api.set_mode.call_args_list] == [(9,True),(6,True),(1,True)]
    c.last_update_success=False
    with pytest.raises(HomeAssistantError,match="bağlantısı yok"):
        await b.async_turn_on()
    assert api.set_mode.await_count==3


@pytest.mark.asyncio
async def test_stop_waits_for_previous_write_but_heating_is_never_queued():
    started=asyncio.Event()
    release=asyncio.Event()
    writes=[]
    async def set_mode(mode,active):
        writes.append((mode,active))
        if mode==9:
            started.set()
            await release.wait()
    api=SimpleNamespace(set_mode=set_mode,get_detail=AsyncMock(return_value={"detail":{"mode":1},"meta":{"connected":True}}))
    c=fake_coordinator()
    a=entry("A")
    guard=CommandGuard()
    tea=mode_switch(api,c,a,9,guard)
    water=mode_switch(api,c,a,6,guard)
    start=asyncio.create_task(tea.async_turn_on())
    await asyncio.wait_for(started.wait(),1)
    stop=asyncio.create_task(tea.async_turn_off())
    await asyncio.sleep(0)
    assert not stop.done()
    with pytest.raises(HomeAssistantError,match="önceki komutu"):
        await water.async_turn_on()
    assert writes==[(9,True)]
    release.set()
    await asyncio.wait_for(asyncio.gather(start,stop),1)
    assert writes==[(9,True),(1,True)]
    assert not guard.lock.locked()


@pytest.mark.asyncio
async def test_ambiguous_activation_failure_can_still_be_cancelled():
    api=SimpleNamespace(
        set_mode=AsyncMock(side_effect=[TimeoutError("activation response absent"),None]),
        get_detail=AsyncMock(return_value={"detail":{"mode":1},"meta":{"connected":True}}),
    )
    c=fake_coordinator()
    guard=CommandGuard()
    tea=mode_switch(api,c,entry("A"),9,guard)
    with pytest.raises(TimeoutError):
        await tea.async_turn_on()
    assert guard.recent_mode is None  # never pretend the start succeeded
    assert guard.command_hint=="9"
    await tea.async_turn_off()
    assert [x.args for x in api.set_mode.call_args_list]==[(9,True),(1,True)]
    assert guard.recent_mode=="1"


@pytest.mark.asyncio
async def test_fresh_read_prevents_stopping_different_mode():
    api=SimpleNamespace(set_mode=AsyncMock(),get_detail=AsyncMock(return_value={"detail":{"mode":2},"meta":{"connected":True}}))
    c=fake_coordinator()
    guard=CommandGuard()
    tea=mode_switch(api,c,entry("A"),9,guard)
    await tea.async_turn_on()
    await tea.async_turn_off()
    api.get_detail.assert_awaited_once()
    assert [x.args for x in api.set_mode.call_args_list]==[(9,True)]


@pytest.mark.asyncio
async def test_standby_failure_is_propagated_and_no_fake_acknowledgement():
    api=SimpleNamespace(set_mode=AsyncMock(side_effect=RuntimeError("simulated rejection")),get_detail=AsyncMock())
    c=fake_coordinator(9)
    guard=CommandGuard()
    tea=mode_switch(api,c,entry("A"),9,guard)
    with pytest.raises(RuntimeError,match="simulated rejection"):
        await tea.async_turn_off()
    api.set_mode.assert_awaited_once_with(1,True)
    assert guard.recent_mode is None
    tea._schedule_refresh.assert_called_once()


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
    add.assert_called_once_with(hass,"/karaca_connect_static/karaca-connect-card.js?v=1.0.6")
    headless=SimpleNamespace(config=SimpleNamespace(components=set()))
    assert await async_setup(headless,{})
