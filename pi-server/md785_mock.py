"""Simulerad Hytera MD785 – samma gränssnitt som övriga radiobackends (bara mock-läge).

Ingen riktig styrning finns ännu. En framtida drivrutin kan gå via
bakre DB26/MAP26-kontakten (PTT på stift 16 PRGM_IN_PTT, RX-ljud stift 8,
TX-ljud stift 7, GP5_3 "Chan_Act" stift 3 som möjlig bärvågs-/squelchsignal –
INFERENS, måste programmeras i CPS och mätas) eller via Hyteras
"Radio to PC Network" över USB (RNDIS) med ADK/HRNP – se docs/HYTERA_MD785.md.
"""
from __future__ import annotations

import math
import random
import threading
import time
from typing import List

from radio_base import RadioBackend
from radio_models import RadioModel, get_model


class MockMD785(RadioBackend):
    mode = "mock"

    def __init__(self, model: RadioModel = None):
        self.model = model or get_model("md785-vhf")
        self.ptt_on = False
        self.channel_id = None
        self.commands: List[str] = []
        self.opened = False
        self._lock = threading.Lock()
        self._t0 = time.monotonic()

    def _log(self, *cmds: str) -> None:
        with self._lock:
            self.commands.extend(cmds)
            del self.commands[:-200]

    def open(self) -> None:
        self.opened = True

    def close(self) -> None:
        self.opened = False

    def set_ptt(self, on: bool) -> None:
        # Motsvarar MAP26 stift 16 (PRGM_IN_PTT, aktiv låg) – simulerat.
        self._log("MAP26:PTT=%s" % ("LOW" if on else "HIGH"))
        self.ptt_on = on

    def select_channel(self, channel) -> None:
        self._log("CH:%s" % channel.id)
        self.channel_id = channel.id

    def send_call_tone(self, n: int) -> None:
        self._log("TONE:%d" % n)

    def status(self) -> dict:
        t = time.monotonic() - self._t0
        carrier = (not self.ptt_on) and (t % 30) < 4
        rssi = -62 + 9 * math.sin(t) + random.uniform(-2, 2) if carrier else -120 + random.uniform(-2, 2)
        return {
            "backend": "mock",
            "model": self.model.id,
            "ptt": self.ptt_on,
            "carrier": carrier,
            "rssi_dbm": round(rssi, 1),
            "last_commands": self.commands[-10:],
            "obs": "Simulator – ingen riktig Hytera MD785 är ansluten.",
        }
