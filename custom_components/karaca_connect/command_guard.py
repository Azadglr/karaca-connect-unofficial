"""Per-device write serialization, activation cooldown, and read reconciliation."""

import asyncio
import logging
import time

_LOGGER = logging.getLogger(__name__)


class CommandGuard:
    def __init__(self):
        self.lock = asyncio.Lock()
        self._last_command = None
        self._accepted_mode = None
        self._accepted_at = None
        self._attempt_mode = None
        self._attempt_at = None
        self._refresh_task = None
        self._refresh_generation = 0

    def allow(self, cooldown_seconds=5):
        """Do not queue rapid activation commands for later heating."""
        now = time.monotonic()
        if self._last_command is not None and now - self._last_command < cooldown_seconds:
            return False
        self._last_command = now
        return True

    def record_attempt(self, mode):
        """Retain the target even after a network timeout, solely for safe stop."""
        now = time.monotonic()
        self._last_command = now
        self._attempt_at = now
        self._attempt_mode = str(mode)

    @property
    def command_hint(self):
        """A recent issued target is not proof of actual device state."""
        if self._attempt_at is not None and time.monotonic() - self._attempt_at <= 10:
            return self._attempt_mode
        return self.recent_mode

    def record_accepted(self, mode):
        """Record only a successful API acknowledgement, not a physical state."""
        now = time.monotonic()
        self._last_command = now
        self._accepted_at = now
        self._accepted_mode = str(mode)
        self._attempt_mode = str(mode)
        self._attempt_at = now

    @property
    def recent_mode(self):
        if self._accepted_at is None or time.monotonic() - self._accepted_at > 10:
            return None
        return self._accepted_mode

    def schedule_refresh(self, entry, hass, coordinator):
        """Do not block clicks on the two existing status refresh requests.

        A single config-entry-owned read task coalesces overlapping commands;
        the generation check guarantees another refresh after a newer write.
        """
        self._refresh_generation += 1
        if self._refresh_task is not None and not self._refresh_task.done():
            return
        self._refresh_task = entry.async_create_background_task(
            hass, self._refresh(coordinator), "Karaca mode status refresh"
        )

    async def _refresh(self, coordinator):
        while True:
            generation = self._refresh_generation
            try:
                await coordinator.async_request_refresh()
                await asyncio.sleep(1.5)
                await coordinator.async_request_refresh()
            except Exception:
                _LOGGER.debug("Karaca status refresh could not complete", exc_info=True)
            if generation == self._refresh_generation:
                return
