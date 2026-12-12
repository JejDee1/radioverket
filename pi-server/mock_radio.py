"""Simulerad Radioverket Aurora m/26 – samma gränssnitt som den riktiga drivrutinen.

Används när RADIOVERKET_MODE=mock (standard), så att allt kan testas utan radio.
Kommandona byggs med samma NIRPL-kommandobyggare som seriedrivrutinen och
loggas, men inga bytes skickas någonstans.
"""
from __future__ import annotations

import math
import random
import threading
import time
from typing import List

import nirpl
from radio_base import RadioBackend


class MockRadio(RadioBackend):
    mode = "mock"

    def __init__(self, ptt_function: str = "Tx_Ls"):
        nirpl.ptt(True, ptt_function)
        self.ptt_function = ptt_function
        self.ptt_on = False
        self.channel_id = None
        self.commands: List[str] = []
        self.opened = False
        self._lock = threading.Lock()
        self._t0 = time.monotonic()

    def _log(self, cmds) -> None:
        with self._lock:
            for c in cmds:
                self.commands.append(c.wire_key)
            del self.commands[:-200]

    def open(self) -> None:
        self.opened = True

    def close(self) -> None:
        self.opened = False

    def set_ptt(self, on: bool) -> None:
        self._log([nirpl.ptt(on, self.ptt_function)])
        self.ptt_on = on

    def select_channel(self, channel) -> None:
        if channel.radio_kanal is not None:
            self._log(nirpl.channel_select(channel.radio_kanal))
        else:
            self._log([nirpl.func("Ch_Sel")])
        self.channel_id = channel.id

    def send_call_tone(self, n: int) -> None:
        self._log([nirpl.call_tone(n)])

    def status(self) -> dict:
        t = time.monotonic() - self._t0
        # Låtsas-trafik: en "station" hörs några sekunder varje halvminut.
        carrier = (not self.ptt_on) and (t % 30) < 4
        rssi = -60 + 10 * math.sin(t) + random.uniform(-2, 2) if carrier else -118 + random.uniform(-2, 2)
        return {
            "backend": "mock",
            "ptt": self.ptt_on,
            "carrier": carrier,
            "rssi_dbm": round(rssi, 1),
            "last_commands": self.commands[-10:],
            "obs": "Simulator – ingen riktig radio är ansluten.",
        }
