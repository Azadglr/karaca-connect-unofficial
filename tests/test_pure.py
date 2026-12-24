"""Run the identity and cooldown tests even without the HA runtime."""
import importlib.util
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1] / "custom_components" / "karaca_connect"
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT / f"{name}.py")
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod
guard=load("command_guard")
identity=load("entity_identity")

class IdentityTests(unittest.TestCase):
    def test_identity_scope(self):
        self.assertNotEqual(identity.scoped_unique_id("one","karaca_cayci_durum"),identity.scoped_unique_id("two","karaca_cayci_durum"))
        self.assertEqual(identity.scoped_unique_id("one","karaca_cayci_durum"),"one:karaca_cayci_durum")

    def test_only_safe_markers(self):
        e=SimpleNamespace(entry_id="A",title="Cayci",data={"password":"secret","email":"private","device_id":"cloud"})
        self.assertEqual(identity.card_attributes(e,"status"),{"karaca_card_device":"A","karaca_card_role":"status","karaca_card_name":"Cayci"})

    def test_guard_monotonic_and_independent(self):
        a,b=guard.CommandGuard(),guard.CommandGuard()
        with patch.object(guard.time,"monotonic",side_effect=[10,11,11,15,15.1]):
            self.assertTrue(a.allow());self.assertFalse(a.allow());self.assertTrue(b.allow());self.assertTrue(a.allow());self.assertFalse(b.allow())

if __name__=="__main__":
    unittest.main()
