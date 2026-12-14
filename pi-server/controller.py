"""Radioverkets "hjärna": kanalval, sändspärrar och PTT via vakthunden.

Både REST-API:t och WebSocket-API:t går genom den här klassen, så spärrarna
gäller överallt.
"""
from __future__ import annotations

import threading
import time
from typing import Callable, Dict, List, Optional

from channels import Channel
from radio_base import RadioBackend
from radio_models import RadioModel, get_model
from watchdog import PttWatchdog


class TxRefused(Exception):
    def __init__(self, message: str, status_code: int = 403):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class RadioController:
    def __init__(self, radio: RadioBackend, channels: List[Channel], max_tx_seconds: float = 60.0,
                 heartbeat_timeout_seconds: float = 3.0, start_channel: str = "",
                 clock: Callable[[], float] = time.monotonic, on_release: Optional[Callable[[], None]] = None,
                 model: Optional[RadioModel] = None):
        self.radio = radio
        self.model: RadioModel = model or get_model("aurora")
        self.channels = channels
        self.by_id: Dict[str, Channel] = {c.id: c for c in channels}
        self.current: Channel = self.by_id.get(start_channel) or channels[0]
        self._lock = threading.RLock()
        self._on_release = on_release

        def release_hw() -> None:
            self.radio.set_ptt(False)
            if self._on_release:
                self._on_release()

        self.watchdog = PttWatchdog(release_hw, max_tx_seconds, heartbeat_timeout_seconds, clock)

    # ------------------------------------------------------------------
    def get_channel(self, cid: str) -> Channel:
        ch = self.by_id.get(str(cid))
        if ch is None:
            raise TxRefused("Kanalen %r finns inte i channels.json" % cid, 404)
        return ch

    def select_channel(self, cid: str) -> Channel:
        with self._lock:
            ch = self.get_channel(cid)
            if self.watchdog.active:
                raise TxRefused("Släpp PTT innan du byter kanal.", 409)
            self.radio.select_channel(ch)
            self.current = ch
            return ch

    def ptt_on(self, owner: str) -> None:
        with self._lock:
            ok, reason = self.current.tx_permitted(self.model)
            if not ok:
                raise TxRefused(reason, 403)
            wd = self.watchdog
            if wd.active:
                if wd.owner == owner:
                    wd.heartbeat(owner)
                    return
                raise TxRefused("Någon annan sänder redan just nu.", 409)
            self.radio.set_ptt(True)
            wd.start(owner)

    def ptt_off(self, owner: Optional[str] = None, reason: str = "anvandare") -> bool:
        with self._lock:
            # Vem som helst som är inloggad får SLÄPPA PTT (säkerhet går före).
            return self.watchdog.release(reason)

    def heartbeat(self, owner: str) -> bool:
        return self.watchdog.heartbeat(owner)

    def owner_gone(self, owner: str) -> bool:
        return self.watchdog.owner_gone(owner)

    def call_tone(self, owner: str, n: int) -> None:
        with self._lock:
            ok, reason = self.current.tx_permitted(self.model)
            if not ok:
                raise TxRefused(reason, 403)
            if self.watchdog.active and self.watchdog.owner != owner:
                raise TxRefused("Någon annan sänder redan just nu.", 409)
            if not isinstance(n, int) or not 0 <= n <= 7:
                raise TxRefused("Tonkod måste vara 0–7", 422)
            self.radio.send_call_tone(n)

    def status(self) -> dict:
        return {
            "mode": self.radio.mode,
            "model": self.model.to_dict(),
            "channel": self.current.to_dict(self.model),
            "ptt": self.watchdog.snapshot(),
            "radio": self.radio.status(),
            "server_time": time.time(),
        }
