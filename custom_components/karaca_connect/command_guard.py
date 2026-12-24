"""A monotonic per-device cooldown; shared across the device's four modes."""

import time


class CommandGuard:
    def __init__(self):
        self._last_command = None

    def allow(self, cooldown_seconds=5):
        now = time.monotonic()
        if self._last_command is not None and now - self._last_command < cooldown_seconds:
            return False
        self._last_command = now
        return True
