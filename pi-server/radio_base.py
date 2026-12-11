"""Gemensamt gränssnitt för riktiga radion (nirpl.py) och simulatorn (mock_radio.py)."""
from __future__ import annotations

from abc import ABC, abstractmethod


class RadioError(Exception):
    status_code = 502


class RadioNotConfigured(RadioError):
    status_code = 503


class RadioBackend(ABC):
    mode = "base"

    @abstractmethod
    def open(self) -> None: ...

    @abstractmethod
    def close(self) -> None: ...

    @abstractmethod
    def set_ptt(self, on: bool) -> None: ...

    @abstractmethod
    def select_channel(self, channel) -> None: ...

    @abstractmethod
    def send_call_tone(self, n: int) -> None: ...

    @abstractmethod
    def status(self) -> dict: ...
