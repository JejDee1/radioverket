"""Inställningar för Radioverket-servern.

Allt läses från filen .env (i samma mapp som den här filen) och kan även
överskridas med vanliga miljövariabler. Se .env.example för förklaringar.
"""
from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path
from typing import Mapping, Optional

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_ENV_FILE = BASE_DIR / ".env"
MOCK_FALLBACK_PIN = "1234"


def load_env_file(path: Path) -> dict:
    """Läser en enkel .env-fil (NYCKEL=värde, # kommentarer)."""
    values: dict = {}
    if not path or not Path(path).is_file():
        return values
    for raw in Path(path).read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        if key.startswith("export "):
            key = key[len("export "):].strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        elif " #" in value:
            value = value.split(" #", 1)[0].strip()
        values[key] = value
    return values


def _bool(v: str) -> bool:
    return str(v).strip().lower() in ("1", "true", "ja", "yes", "on")


@dataclass
class Settings:
    mode: str = "mock"                      # mock | serial
    radio_model: str = "aurora"              # aurora | md785-vhf | md785-uhf1 | md785-uhf3
    pin: str = ""
    token_secret: str = ""
    token_ttl_hours: float = 12.0
    serial_port: str = "/dev/ttyUSB0"
    baud: int = 9600                         # EJ VERIFIERAT – se README
    serial_parity: str = "N"
    serial_stopbits: float = 1
    wire_map_file: str = "wire_map.json"
    ptt_function: str = "Tx_Ls"
    channels_file: str = "channels.json"
    start_channel: str = ""
    host: str = "0.0.0.0"
    port: int = 8080
    max_tx_seconds: float = 60.0
    heartbeat_timeout_seconds: float = 3.0
    watchdog_interval_seconds: float = 0.1
    status_interval_seconds: float = 0.5
    audio_backend: str = "auto"              # auto | sounddevice | mock
    audio_input_device: str = ""
    audio_output_device: str = ""
    audio_sample_rate: int = 16000
    audio_frame_ms: int = 20
    install_signal_handlers: bool = True
    warnings: list = field(default_factory=list)

    # ------------------------------------------------------------------
    @classmethod
    def from_env(cls, env: Optional[Mapping] = None, env_file: Optional[Path] = DEFAULT_ENV_FILE) -> "Settings":
        data: dict = {}
        if env_file is not None:
            data.update(load_env_file(Path(env_file)))
        data.update(os.environ if env is None else env)
        g = lambda k, d="": str(data.get(k, d)).strip()
        s = cls(
            mode=(g("RADIOVERKET_MODE", "mock") or "mock").lower(),
            radio_model=(g("RADIOVERKET_MODEL", "aurora") or "aurora").lower(),
            pin=g("RADIOVERKET_PIN"),
            token_secret=g("RADIOVERKET_TOKEN_SECRET"),
            token_ttl_hours=float(g("RADIOVERKET_TOKEN_TTL_HOURS", "12") or 12),
            serial_port=g("RADIOVERKET_SERIAL_PORT", "/dev/ttyUSB0") or "/dev/ttyUSB0",
            baud=int(g("RADIOVERKET_BAUD", "9600") or 9600),
            serial_parity=(g("RADIOVERKET_SERIAL_PARITY", "N") or "N").upper(),
            serial_stopbits=float(g("RADIOVERKET_SERIAL_STOPBITS", "1") or 1),
            wire_map_file=g("RADIOVERKET_WIRE_MAP", "wire_map.json") or "wire_map.json",
            ptt_function=g("RADIOVERKET_PTT_FUNCTION", "Tx_Ls") or "Tx_Ls",
            channels_file=g("RADIOVERKET_CHANNELS", "channels.json") or "channels.json",
            start_channel=g("RADIOVERKET_START_CHANNEL"),
            host=g("RADIOVERKET_HOST", "0.0.0.0") or "0.0.0.0",
            port=int(g("RADIOVERKET_PORT", "8080") or 8080),
            max_tx_seconds=float(g("MAX_TX_SECONDS", "60") or 60),
            heartbeat_timeout_seconds=float(g("HEARTBEAT_TIMEOUT_SECONDS", "3") or 3),
            audio_backend=(g("AUDIO_BACKEND", "auto") or "auto").lower(),
            audio_input_device=g("AUDIO_INPUT_DEVICE"),
            audio_output_device=g("AUDIO_OUTPUT_DEVICE"),
            audio_sample_rate=int(g("AUDIO_SAMPLE_RATE", "16000") or 16000),
            audio_frame_ms=int(g("AUDIO_FRAME_MS", "20") or 20),
        )
        s.finalize()
        return s

    def resolve(self, name: str) -> Path:
        p = Path(name)
        return p if p.is_absolute() else BASE_DIR / p

    def finalize(self) -> None:
        """Kontrollerar värdena och fyller i säkra standardval."""
        if self.mode not in ("mock", "serial"):
            raise ValueError("RADIOVERKET_MODE måste vara 'mock' eller 'serial' (nu: %r)" % self.mode)
        from radio_models import get_model
        model = get_model(self.radio_model)
        self.radio_model = model.id
        if self.mode == "serial" and not model.seriell_drivrutin:
            raise ValueError("%s har ingen riktig drivrutin ännu – använd RADIOVERKET_MODE=mock." % model.namn)
        if self.max_tx_seconds <= 0 or self.heartbeat_timeout_seconds <= 0:
            raise ValueError("MAX_TX_SECONDS och HEARTBEAT_TIMEOUT_SECONDS måste vara större än 0")
        if self.mode == "serial":
            if not self.pin or self.pin == MOCK_FALLBACK_PIN or len(self.pin) < 4:
                raise ValueError("Serieläge kräver en egen RADIOVERKET_PIN i .env (minst 4 tecken, inte 1234).")
            if len(self.token_secret) < 16:
                raise ValueError("Serieläge kräver RADIOVERKET_TOKEN_SECRET i .env (minst 16 tecken). Kör install.sh så skapas den.")
        else:
            if not self.pin:
                self.pin = MOCK_FALLBACK_PIN
                self.warnings.append("RADIOVERKET_PIN saknas – testläget använder PIN 1234. Byt i .env!")
            if not self.token_secret:
                self.token_secret = secrets.token_hex(32)
