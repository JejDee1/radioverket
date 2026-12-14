"""Radioverket – server för Raspberry Pi (FastAPI + Uvicorn).

Starta i testläge:   python app.py           (RADIOVERKET_MODE=mock är standard)
Öppna sedan:          http://<pi-adress>:8080/

API (alla utom /api/health och /api/login kräver inloggning):
  GET  /api/health                 – lever servern?
  POST /api/login   {"pin": "..."} – ger token (sparas även som cookie)
  GET  /api/status                 – kanal, PTT, radiostatus
  GET  /api/channels               – hela kanalbanken
  GET  /api/channel                – aktuell kanal
  POST /api/channel {"id": "K01"}  – byt kanal
  POST /api/ptt     {"on": true}   – PTT på (upprepa minst var 3:e s som heartbeat) / {"on": false}
  POST /api/tone    {"call": 0-7}  – sänd tonkod Call_0..Call_7
  WS   /ws/control                 – styrning i realtid (JSON)
  WS   /ws/audio                   – ljud (16-bit PCM mono)
"""
from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import uuid
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

import nirpl
from audio import AudioBridge, MockAudio, create_audio
from auth import COOKIE_NAME, AuthManager, LockedOut, extract_token
from channels import load_channels
from config import Settings
from controller import RadioController, TxRefused
from mock_radio import MockRadio
from md785_mock import MockMD785
from radio_models import get_model
from radio_base import RadioBackend, RadioError
from watchdog import install_signal_handlers

VERSION = "0.1.0"
log = logging.getLogger("radioverket")
STATIC_DIR = Path(__file__).resolve().parent / "static"


class LoginBody(BaseModel):
    pin: str


class ChannelBody(BaseModel):
    id: str


class PttBody(BaseModel):
    on: bool


class ToneBody(BaseModel):
    call: int


def build_radio(settings: Settings) -> RadioBackend:
    model = get_model(settings.radio_model)
    if model.id.startswith("md785"):
        return MockMD785(model)  # finalize() har redan stoppat serieläge för MD785
    if settings.mode == "mock":
        return MockRadio(settings.ptt_function)
    wire_map = None
    try:
        wire_map = nirpl.WireMap.load(settings.resolve(settings.wire_map_file))
    except RadioError as e:
        log.warning("%s", e)
    return nirpl.SerialNirplRadio(settings.serial_port, settings.baud, wire_map,
                                  settings.serial_parity, settings.serial_stopbits, settings.ptt_function)


def create_app(settings: Optional[Settings] = None, radio: Optional[RadioBackend] = None,
               audio: Optional[AudioBridge] = None) -> FastAPI:
    settings = settings or Settings.from_env()
    for w in settings.warnings:
        log.warning(w)
    channels = load_channels(settings.resolve(settings.channels_file))
    radio = radio or build_radio(settings)
    if audio is None:
        audio = MockAudio(settings.audio_sample_rate, settings.audio_frame_ms) if settings.audio_backend == "mock" \
            else create_audio(settings.audio_backend, settings.audio_sample_rate, settings.audio_frame_ms,
                              settings.audio_input_device, settings.audio_output_device)
    controller = RadioController(radio, channels, settings.max_tx_seconds, settings.heartbeat_timeout_seconds,
                                 settings.start_channel, on_release=audio.flush_tx,
                                 model=get_model(settings.radio_model))
    auth = AuthManager(settings.pin, settings.token_secret, settings.token_ttl_hours)

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI):
        radio.open()
        controller.watchdog.emergency_release("avstangning")  # börja alltid med PTT av
        with contextlib.suppress(Exception):
            radio.select_channel(controller.current)
        if settings.install_signal_handlers:
            install_signal_handlers(controller.watchdog)
        await audio.start()
        wd_task = asyncio.create_task(controller.watchdog.run(settings.watchdog_interval_seconds))
        log.info("Radioverket %s startad i %s-läge", VERSION, settings.mode)
        try:
            yield
        finally:
            controller.watchdog.emergency_release("avstangning")
            wd_task.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await wd_task
            await audio.stop()
            radio.close()

    app = FastAPI(title="Radioverket Aurora m/26 – Pi-server", version=VERSION, lifespan=lifespan)
    app.state.settings, app.state.radio, app.state.controller = settings, radio, controller
    app.state.auth, app.state.audio = auth, audio

    # -------------------------------------------------------------- hjälp
    def require_auth(request: Request) -> dict:
        payload = auth.verify(extract_token(request.headers, request.query_params, request.cookies))
        if payload is None:
            raise HTTPException(401, "Inte inloggad – logga in med PIN-koden först.")
        return payload

    def refused(e: TxRefused):
        raise HTTPException(e.status_code, e.message)

    @app.exception_handler(RadioError)
    async def radio_error(request: Request, exc: RadioError):
        return JSONResponse({"detail": str(exc)}, status_code=exc.status_code)

    # -------------------------------------------------------------- REST
    @app.get("/api/health")
    def health():
        return {"ok": True, "version": VERSION, "mode": settings.mode, "audio": audio.backend}

    @app.post("/api/login")
    def login(body: LoginBody, request: Request):
        client = request.client.host if request.client else "?"
        try:
            ok = auth.check_pin(body.pin, client)
        except LockedOut as e:
            raise HTTPException(429, str(e))
        if not ok:
            raise HTTPException(401, "Fel PIN-kod.")
        token = auth.issue_token()
        resp = JSONResponse({"token": token, "expires_in": int(auth.ttl)})
        resp.set_cookie(COOKIE_NAME, token, max_age=int(auth.ttl), httponly=True, samesite="strict")
        return resp

    @app.get("/api/status")
    def status(user: dict = Depends(require_auth)):
        return controller.status()

    @app.get("/api/channels")
    def list_channels(user: dict = Depends(require_auth)):
        return {"current": controller.current.id, "channels": [c.to_dict(controller.model) for c in controller.channels]}

    @app.get("/api/channel")
    def get_channel(user: dict = Depends(require_auth)):
        return controller.current.to_dict(controller.model)

    @app.post("/api/channel")
    def set_channel(body: ChannelBody, user: dict = Depends(require_auth)):
        try:
            return controller.select_channel(body.id).to_dict(controller.model)
        except TxRefused as e:
            refused(e)

    @app.post("/api/ptt")
    def set_ptt(body: PttBody, user: dict = Depends(require_auth)):
        owner = "rest:" + user["sid"]
        try:
            if body.on:
                controller.ptt_on(owner)
            else:
                controller.ptt_off(owner)
        except TxRefused as e:
            refused(e)
        return controller.watchdog.snapshot()

    @app.post("/api/tone")
    def tone(body: ToneBody, user: dict = Depends(require_auth)):
        try:
            controller.call_tone("rest:" + user["sid"], body.call)
        except TxRefused as e:
            refused(e)
        return {"ok": True, "sent": "Call_%d" % body.call}

    # -------------------------------------------------------------- WebSocket
    async def ws_auth(ws: WebSocket) -> Optional[dict]:
        await ws.accept()
        payload = auth.verify(extract_token(ws.headers, ws.query_params, ws.cookies))
        if payload is None:
            try:
                msg = await asyncio.wait_for(ws.receive_json(), timeout=5)
                payload = auth.verify(msg.get("token")) if isinstance(msg, dict) and msg.get("type") == "auth" else None
            except Exception:  # noqa: BLE001
                payload = None
        if payload is None:
            with contextlib.suppress(Exception):
                await ws.send_json({"type": "error", "status": 401, "detail": "Inte inloggad"})
                await ws.close(code=4401)
            return None
        return payload

    @app.websocket("/ws/control")
    async def ws_control(ws: WebSocket):
        user = await ws_auth(ws)
        if user is None:
            return
        owner = "ws:" + uuid.uuid4().hex[:12]
        await ws.send_json({"type": "hello", "owner_id": owner, "status": controller.status()})

        async def pusher():
            while True:
                await asyncio.sleep(settings.status_interval_seconds)
                await ws.send_json({"type": "status", "status": controller.status()})

        push_task = asyncio.create_task(pusher())
        try:
            while True:
                msg = await ws.receive_json()
                controller.heartbeat(owner)  # varje meddelande räknas som livstecken
                if not isinstance(msg, dict):
                    continue
                t = msg.get("type")
                try:
                    if t in ("heartbeat", "ping"):
                        await ws.send_json({"type": "pong"})
                    elif t == "ptt":
                        if msg.get("on"):
                            controller.ptt_on(owner)
                        else:
                            controller.ptt_off(owner)
                        await ws.send_json({"type": "ptt", "ptt": controller.watchdog.snapshot()})
                    elif t == "channel":
                        ch = controller.select_channel(str(msg.get("id")))
                        await ws.send_json({"type": "channel", "channel": ch.to_dict(controller.model)})
                    elif t == "tone":
                        controller.call_tone(owner, int(msg.get("call", -1)))
                        await ws.send_json({"type": "tone", "ok": True})
                    elif t == "status":
                        await ws.send_json({"type": "status", "status": controller.status()})
                    else:
                        await ws.send_json({"type": "error", "status": 400, "detail": "Okänd meddelandetyp %r" % t})
                except TxRefused as e:
                    await ws.send_json({"type": "error", "status": e.status_code, "detail": e.message})
                except RadioError as e:
                    await ws.send_json({"type": "error", "status": e.status_code, "detail": str(e)})
        except (WebSocketDisconnect, RuntimeError, json.JSONDecodeError):
            pass
        finally:
            push_task.cancel()
            controller.owner_gone(owner)  # släpp PTT om den här klienten sände

    @app.websocket("/ws/audio")
    async def ws_audio(ws: WebSocket):
        user = await ws_auth(ws)
        if user is None:
            return
        await ws.send_json(audio.format_info())
        q = audio.subscribe()

        async def sender():
            while True:
                await ws.send_bytes(await q.get())

        send_task = asyncio.create_task(sender())
        try:
            while True:
                msg = await ws.receive()
                if msg.get("type") == "websocket.disconnect":
                    break
                data = msg.get("bytes")
                # TX-ljud släpps bara igenom när PTT faktiskt är på.
                if data and controller.watchdog.active:
                    audio.write_tx(data)
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            send_task.cancel()
            audio.unsubscribe(q)

    # -------------------------------------------------------------- webbsida
    @app.get("/")
    def index():
        return FileResponse(STATIC_DIR / "index.html")

    return app


app = create_app()

if __name__ == "__main__":
    import uvicorn

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    s: Settings = app.state.settings
    uvicorn.run(app, host=s.host, port=s.port)
