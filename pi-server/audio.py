"""Ljudbrygga mellan radion (via USB-ljudkort) och webbläsaren.

Format på /ws/audio: 16-bitars PCM, little endian, mono, AUDIO_SAMPLE_RATE (16000 Hz),
ramar om AUDIO_FRAME_MS (20 ms).

* RX (radio -> webbläsare): ljudkortets linje-in läses och skickas till alla lyssnare.
* TX (webbläsare -> radio): ljud spelas ut på ljudkortets linje-ut, men BARA när PTT är på.

Om biblioteket "sounddevice" eller något ljudkort saknas körs ett simulerat läge
(svagt brus) så att resten av systemet fungerar ändå.
"""
from __future__ import annotations

import asyncio
import collections
import logging
import random
import struct
from typing import Optional, Set

log = logging.getLogger("radioverket.audio")


class AudioBridge:
    backend = "base"

    def __init__(self, sample_rate: int = 16000, frame_ms: int = 20):
        self.sample_rate = sample_rate
        self.frame_ms = frame_ms
        self.frame_samples = sample_rate * frame_ms // 1000
        self.frame_bytes = self.frame_samples * 2
        self._subs: Set[asyncio.Queue] = set()
        self._loop: Optional[asyncio.AbstractEventLoop] = None
        self.tx_frames = 0

    def format_info(self) -> dict:
        return {"type": "format", "sample_rate": self.sample_rate, "channels": 1,
                "sample_format": "s16le", "frame_ms": self.frame_ms, "backend": self.backend}

    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=25)
        self._subs.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue) -> None:
        self._subs.discard(q)

    def _publish(self, frame: bytes) -> None:
        for q in list(self._subs):
            if q.full():
                try:
                    q.get_nowait()  # släng äldsta – hellre lite hack än växande fördröjning
                except asyncio.QueueEmpty:
                    pass
            q.put_nowait(frame)

    async def start(self) -> None:
        self._loop = asyncio.get_running_loop()

    async def stop(self) -> None:
        pass

    def write_tx(self, frame: bytes) -> None:
        self.tx_frames += 1

    def flush_tx(self) -> None:
        pass


class MockAudio(AudioBridge):
    backend = "mock"

    def __init__(self, *a, **kw):
        super().__init__(*a, **kw)
        self._task: Optional[asyncio.Task] = None

    async def start(self) -> None:
        await super().start()
        self._task = asyncio.create_task(self._run())

    async def _run(self) -> None:
        n = self.frame_samples
        while True:
            if self._subs:
                frame = struct.pack("<%dh" % n, *(random.randint(-120, 120) for _ in range(n)))
                self._publish(frame)
            await asyncio.sleep(self.frame_ms / 1000)

    async def stop(self) -> None:
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except (asyncio.CancelledError, Exception):  # noqa: BLE001
                pass


class SoundDeviceAudio(AudioBridge):
    backend = "sounddevice"

    def __init__(self, sample_rate=16000, frame_ms=20, input_device=None, output_device=None):
        super().__init__(sample_rate, frame_ms)
        import sounddevice as sd  # kräver libportaudio2 på Pi
        self._sd = sd
        self.input_device = int(input_device) if str(input_device or "").isdigit() else (input_device or None)
        self.output_device = int(output_device) if str(output_device or "").isdigit() else (output_device or None)
        self._out = collections.deque(maxlen=10)  # max 200 ms buffert ut
        self._in_stream = None
        self._out_stream = None

    async def start(self) -> None:
        await super().start()
        sd = self._sd

        def in_cb(indata, frames, time_info, status):
            if self._loop is not None:
                self._loop.call_soon_threadsafe(self._publish, bytes(indata))

        def out_cb(outdata, frames, time_info, status):
            need = len(outdata)
            data = self._out.popleft() if self._out else b""
            outdata[:] = (data + b"\x00" * need)[:need]

        common = dict(samplerate=self.sample_rate, blocksize=self.frame_samples, channels=1, dtype="int16")
        self._in_stream = sd.RawInputStream(device=self.input_device, callback=in_cb, **common)
        self._out_stream = sd.RawOutputStream(device=self.output_device, callback=out_cb, **common)
        self._in_stream.start()
        self._out_stream.start()
        log.info("USB-ljud startat (in=%s, ut=%s)", self.input_device, self.output_device)

    async def stop(self) -> None:
        for s in (self._in_stream, self._out_stream):
            try:
                if s is not None:
                    s.stop(); s.close()
            except Exception:  # noqa: BLE001
                pass

    def write_tx(self, frame: bytes) -> None:
        super().write_tx(frame)
        self._out.append(frame)

    def flush_tx(self) -> None:
        self._out.clear()


def create_audio(backend: str = "auto", sample_rate: int = 16000, frame_ms: int = 20,
                 input_device: str = "", output_device: str = "") -> AudioBridge:
    if backend in ("auto", "sounddevice"):
        try:
            a = SoundDeviceAudio(sample_rate, frame_ms, input_device, output_device)
            a._sd.query_devices()
            return a
        except Exception as e:  # noqa: BLE001 – saknat bibliotek/ljudkort
            if backend == "sounddevice":
                log.error("sounddevice kunde inte startas (%s) – kör simulerat ljud", e)
            else:
                log.info("Inget USB-ljud tillgängligt (%s) – kör simulerat ljud", e)
    return MockAudio(sample_rate, frame_ms)
