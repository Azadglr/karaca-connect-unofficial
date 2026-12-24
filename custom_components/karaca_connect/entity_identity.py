"""Stable identity shared by Karaca entities and the dashboard card."""


def scoped_unique_id(entry_id: str, legacy_id: str) -> str:
    """Keep registry identities unique per configured device."""
    return f"{entry_id}:{legacy_id}"


def card_attributes(entry, role: str) -> dict:
    """Expose only a Home Assistant config-entry key, never cloud credentials."""
    return {
        "karaca_card_device": entry.entry_id,
        "karaca_card_role": role,
        "karaca_card_name": entry.title,
    }


def legacy_entity_ids(domain: str) -> set[str]:
    if domain == "sensor":
        return {"karaca_cayci_durum"}
    if domain == "switch":
        from .switch import MODE_SWITCHES, SETTING_SWITCHES
        return {item[0] for item in (*MODE_SWITCHES, *SETTING_SWITCHES)}
    return set()
