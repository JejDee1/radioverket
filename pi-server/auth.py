"""Enkel inloggning med PIN-kod och signerade sessionsbiljetter (tokens).

* PIN och hemlig nyckel ställs in i .env (RADIOVERKET_PIN, RADIOVERKET_TOKEN_SECRET).
* Token = base64(json) + "." + HMAC-SHA256-signatur. Går ut efter RADIOVERKET_TOKEN_TTL_HOURS.
* 5 felaktiga PIN-försök från samma adress -> spärr i 60 sekunder.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import threading
import time
from typing import Callable, Dict, List, Optional

COOKIE_NAME = "rv_token"
MAX_FAILS = 5
FAIL_WINDOW = 300.0
LOCKOUT_SECONDS = 60.0


class LockedOut(Exception):
    def __init__(self, seconds: float):
        super().__init__("För många felaktiga försök – vänta %d sekunder" % int(seconds) )
        self.seconds = seconds


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


class AuthManager:
    def __init__(self, pin: str, secret: str, ttl_hours: float = 12.0, clock: Callable[[], float] = time.time):
        if not pin:
            raise ValueError("PIN saknas")
        self._pin = pin.encode()
        self._secret = secret.encode()
        self.ttl = float(ttl_hours) * 3600
        self.clock = clock
        self._fails: Dict[str, List[float]] = {}
        self._locked_until: Dict[str, float] = {}
        self._lock = threading.Lock()

    def check_pin(self, pin: str, client: str = "?") -> bool:
        now = self.clock()
        with self._lock:
            until = self._locked_until.get(client, 0)
            if until > now:
                raise LockedOut(until - now)
            ok = hmac.compare_digest(str(pin or "").encode(), self._pin)
            if ok:
                self._fails.pop(client, None)
                return True
            fails = [t for t in self._fails.get(client, []) if now - t < FAIL_WINDOW] + [now]
            self._fails[client] = fails
            if len(fails) >= MAX_FAILS:
                self._locked_until[client] = now + LOCKOUT_SECONDS
                self._fails.pop(client, None)
            return False

    def issue_token(self) -> str:
        payload = {"sid": secrets.token_hex(8), "exp": int(self.clock() + self.ttl)}
        body = _b64(json.dumps(payload, separators=(",", ":")).encode())
        sig = _b64(hmac.new(self._secret, body.encode(), hashlib.sha256).digest())
        return body + "." + sig

    def verify(self, token: Optional[str]) -> Optional[dict]:
        if not token or token.count(".") != 1:
            return None
        body, sig = token.split(".")
        good = _b64(hmac.new(self._secret, body.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, good):
            return None
        try:
            payload = json.loads(_unb64(body))
        except Exception:  # noqa: BLE001
            return None
        if int(payload.get("exp", 0)) < self.clock():
            return None
        return payload


def extract_token(headers, query_params, cookies) -> Optional[str]:
    auth = headers.get("authorization") or ""
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return query_params.get("token") or cookies.get(COOKIE_NAME)
