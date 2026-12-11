"""PTT-vakthund – ser till att radion ALDRIG fastnar i sändning.

PTT släpps automatiskt när:
  * sändningen pågått längre än MAX_TX_SECONDS (standard 60 s)
  * styrande klient slutat skicka heartbeat i HEARTBEAT_TIMEOUT_SECONDS (standard 3 s)
  * styrande WebSocket kopplas ner
  * servern stängs av (FastAPI-shutdown, SIGINT/Ctrl+C, SIGTERM/systemctl stop)
"""
from __future__ import annotations

import asyncio
import atexit
import logging
import signal
import threading
import time
from typing import Callable, Optional

log = logging.getLogger("radioverket.watchdog")

REASONS = {
    "anvandare": "Släppt av användaren",
    "max_tid": "Max sändningstid uppnådd – PTT släpptes automatiskt",
    "heartbeat": "Ingen kontakt med klienten (heartbeat saknas) – PTT släpptes automatiskt",
    "frankopplad": "Klienten kopplades ner – PTT släpptes automatiskt",
    "avstangning": "Servern stängs av – PTT släpptes",
    "kanalbyte": "PTT släpptes vid kanalbyte",
}


class PttWatchdog:
    def __init__(self, release_hw: Callable[[], None], max_tx_seconds: float = 60.0,
                 heartbeat_timeout_seconds: float = 3.0, clock: Callable[[], float] = time.monotonic):
        self._release_hw = release_hw
        self.max_tx_seconds = float(max_tx_seconds)
        self.heartbeat_timeout_seconds = float(heartbeat_timeout_seconds)
        self.clock = clock
        self._lock = threading.RLock()
        self.active = False
        self.owner: Optional[str] = None
        self.started_at = 0.0
        self.last_heartbeat = 0.0
        self.release_pending = False
        self.last_release_reason: Optional[str] = None
        self.last_release_at: Optional[float] = None
        self.release_count = 0

    # ------------------------------------------------------------------
    def start(self, owner: str) -> None:
        with self._lock:
            now = self.clock()
            self.active, self.owner = True, owner
            self.started_at = self.last_heartbeat = now
            self.release_pending = False
            log.info("PTT PÅ (ägare %s)", owner)

    def heartbeat(self, owner: str) -> bool:
        with self._lock:
            if self.active and self.owner == owner:
                self.last_heartbeat = self.clock()
                return True
            return False

    def release(self, reason: str = "anvandare") -> bool:
        """Släpper PTT. Returnerar True om PTT faktiskt var på."""
        with self._lock:
            if not self.active and not self.release_pending:
                return False
            try:
                self._release_hw()
            except Exception as e:  # noqa: BLE001
                # Försök igen vid nästa kontroll – ge aldrig upp.
                self.release_pending = True
                log.error("KUNDE INTE SLÄPPA PTT (%s) – försöker igen: %s", reason, e)
                return False
            was_active = self.active
            self.active, self.owner, self.release_pending = False, None, False
            self.last_release_reason = reason
            self.last_release_at = self.clock()
            self.release_count += 1
            log.warning("PTT AV: %s", REASONS.get(reason, reason))
            return was_active

    def emergency_release(self, reason: str = "avstangning") -> None:
        """Skickar PTT AV till radion oavsett vad vakthunden tror (t.ex. vid avstängning)."""
        with self._lock:
            if self.active or self.release_pending:
                self.release(reason)
                if not self.release_pending:
                    return
            try:
                self._release_hw()
            except Exception as e:  # noqa: BLE001
                log.debug("Nödsläpp (%s): %s", reason, e)

    def owner_gone(self, owner: str) -> bool:
        with self._lock:
            if self.active and self.owner == owner:
                return self.release("frankopplad")
            return False

    def check(self) -> Optional[str]:
        """Körs ofta. Returnerar orsaken om PTT släpptes nu."""
        with self._lock:
            if self.release_pending:
                self.release(self.last_release_reason or "max_tid")
            if not self.active:
                return None
            now = self.clock()
            if now - self.started_at >= self.max_tx_seconds:
                return "max_tid" if self.release("max_tid") else None
            if now - self.last_heartbeat >= self.heartbeat_timeout_seconds:
                return "heartbeat" if self.release("heartbeat") else None
            return None

    async def run(self, interval: float = 0.1) -> None:
        while True:
            try:
                self.check()
            except Exception:  # noqa: BLE001
                log.exception("Fel i vakthunden")
            await asyncio.sleep(interval)

    def snapshot(self) -> dict:
        with self._lock:
            now = self.clock()
            return {
                "active": self.active,
                "owner_type": (self.owner or "").split(":")[0] or None,
                "seconds": round(now - self.started_at, 1) if self.active else 0,
                "seconds_left": round(max(0.0, self.max_tx_seconds - (now - self.started_at)), 1) if self.active else None,
                "max_tx_seconds": self.max_tx_seconds,
                "heartbeat_timeout_seconds": self.heartbeat_timeout_seconds,
                "last_release_reason": self.last_release_reason,
                "last_release_text": REASONS.get(self.last_release_reason or "", None),
                "release_pending": self.release_pending,
            }


def install_signal_handlers(watchdog: PttWatchdog) -> None:
    """Släpper PTT vid SIGINT/SIGTERM och vid programslut, och kedjar till
    tidigare signalhanterare (t.ex. Uvicorns) så att servern stängs normalt."""
    atexit.register(watchdog.emergency_release, "avstangning")
    if threading.current_thread() is not threading.main_thread():
        return
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            previous = signal.getsignal(sig)

            def handler(signum, frame, _prev=previous):
                watchdog.emergency_release("avstangning")
                if callable(_prev):
                    _prev(signum, frame)
                elif _prev == signal.SIG_DFL:
                    raise SystemExit(128 + signum)

            signal.signal(sig, handler)
        except (ValueError, OSError):  # pragma: no cover
            pass
