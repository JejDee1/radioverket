"""Automatiska tester för Radioverkets Pi-server. Kör:  python -m pytest -q"""
import json
import time

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

import nirpl
from app import create_app
from audio import MockAudio
from channels import load_channels, Channel
from config import Settings
from controller import RadioController, TxRefused
from mock_radio import MockRadio
from watchdog import PttWatchdog

PIN = "4711"


def make_settings(**kw):
    base = dict(mode="mock", pin=PIN, token_secret="x" * 32, max_tx_seconds=60, heartbeat_timeout_seconds=3,
                watchdog_interval_seconds=0.02, status_interval_seconds=0.05, audio_backend="mock",
                install_signal_handlers=False)
    base.update(kw)
    s = Settings(**base)
    s.finalize()
    return s


@pytest.fixture
def client_factory():
    clients = []

    def make(**kw):
        app = create_app(make_settings(**kw))
        c = TestClient(app)
        c.__enter__()
        clients.append(c)
        return c

    yield make
    for c in clients:
        c.__exit__(None, None, None)


def login(c):
    r = c.post("/api/login", json={"pin": PIN})
    assert r.status_code == 200
    return {"Authorization": "Bearer " + r.json()["token"]}


def wait_until(fn, timeout=3.0):
    end = time.time() + timeout
    while time.time() < end:
        if fn():
            return True
        time.sleep(0.02)
    return False


# ------------------------------------------------------------------ grund
def test_health(client_factory):
    c = client_factory()
    r = c.get("/api/health")
    assert r.status_code == 200 and r.json()["ok"] is True and r.json()["mode"] == "mock"


def test_login_and_unauthorized(client_factory):
    c = client_factory()
    assert c.get("/api/status").status_code == 401
    assert c.post("/api/ptt", json={"on": True}).status_code == 401
    assert c.get("/api/status", headers={"Authorization": "Bearer fel.token"}).status_code == 401
    assert c.post("/api/login", json={"pin": "0000"}).status_code == 401
    h = login(c)
    assert c.get("/api/status", headers=h).status_code == 200


def test_login_lockout(client_factory):
    c = client_factory()
    codes = [c.post("/api/login", json={"pin": "9999"}).status_code for _ in range(6)]
    assert codes[:5] == [401] * 5 and codes[5] == 429


def test_cookie_login_works(client_factory):
    c = client_factory()
    c.post("/api/login", json={"pin": PIN})  # TestClient sparar cookien
    assert c.get("/api/status").status_code == 200


# ------------------------------------------------------------------ kanaler
def test_channel_list_and_switch(client_factory):
    c = client_factory()
    h = login(c)
    data = c.get("/api/channels", headers=h).json()
    ids = [x["id"] for x in data["channels"]]
    assert "K01" in ids and "M16" in ids and len(ids) == len(set(ids))
    r = c.post("/api/channel", json={"id": "K05"}, headers=h)
    assert r.status_code == 200 and r.json()["id"] == "K05"
    assert c.get("/api/channel", headers=h).json()["id"] == "K05"
    assert c.post("/api/channel", json={"id": "FINNS_EJ"}, headers=h).status_code == 404


def test_channels_json_policy():
    chans = load_channels(make_settings().resolve("channels.json"))
    for ch in chans:
        if ch.grupp.startswith("69 MHz"):
            assert ch.tx_allowed is True and ch.in_band()
        if ch.grupp in ("Marin VHF", "Repeatrar GBG", "Repeatrar Blekinge"):
            assert ch.tx_allowed is False and not ch.tx_permitted()[0]


# ------------------------------------------------------------------ TX-spärr
def test_ptt_blocked_on_tx_locked_channel(client_factory):
    c = client_factory()
    h = login(c)
    for cid in ("M16", "R01", "AK1", "4M"):
        assert c.post("/api/channel", json={"id": cid}, headers=h).status_code == 200
        r = c.post("/api/ptt", json={"on": True}, headers=h)
        assert r.status_code == 403, cid
        assert c.post("/api/tone", json={"call": 1}, headers=h).status_code == 403
    assert c.app.state.radio.ptt_on is False
    assert not any(cmd.startswith("Tx_") and cmd.endswith("/press") for cmd in c.app.state.radio.commands)


def test_ptt_blocked_via_websocket(client_factory):
    c = client_factory()
    h = login(c)
    c.post("/api/channel", json={"id": "M16"}, headers=h)
    with c.websocket_connect("/ws/control", headers=h) as ws:
        assert ws.receive_json()["type"] == "hello"
        ws.send_json({"type": "ptt", "on": True})
        msg = ws.receive_json()
        while msg["type"] == "status":
            msg = ws.receive_json()
        assert msg["type"] == "error" and msg["status"] == 403
    assert c.app.state.radio.ptt_on is False


def test_band_guard_even_if_tx_allowed_true():
    ch = Channel("X", "Fel", "test", 156.8, 156.8, 25, True)
    ok, reason = ch.tx_permitted()
    assert not ok and "68–88" in reason


def test_ptt_allowed_on_tx_channel(client_factory):
    c = client_factory()
    h = login(c)
    c.post("/api/channel", json={"id": "K01"}, headers=h)
    r = c.post("/api/ptt", json={"on": True}, headers=h)
    assert r.status_code == 200 and r.json()["active"] is True
    assert c.app.state.radio.ptt_on is True
    assert c.post("/api/channel", json={"id": "K02"}, headers=h).status_code == 409  # inget kanalbyte under TX
    r = c.post("/api/ptt", json={"on": False}, headers=h)
    assert r.json()["active"] is False and c.app.state.radio.ptt_on is False
    assert c.post("/api/tone", json={"call": 3}, headers=h).status_code == 200
    assert "Call_3" in c.app.state.radio.commands


# ------------------------------------------------------------------ vakthund
def test_watchdog_releases_on_max_tx(client_factory):
    c = client_factory(max_tx_seconds=0.3, heartbeat_timeout_seconds=30)
    h = login(c)
    c.post("/api/ptt", json={"on": True}, headers=h)
    assert c.app.state.radio.ptt_on is True
    assert wait_until(lambda: c.app.state.radio.ptt_on is False)
    st = c.get("/api/status", headers=h).json()
    assert st["ptt"]["active"] is False and st["ptt"]["last_release_reason"] == "max_tid"


def test_watchdog_releases_on_missing_heartbeat(client_factory):
    c = client_factory(heartbeat_timeout_seconds=0.3)
    h = login(c)
    with c.websocket_connect("/ws/control", headers=h) as ws:
        ws.receive_json()
        ws.send_json({"type": "ptt", "on": True})
        assert wait_until(lambda: c.app.state.radio.ptt_on is True, 1)
        assert wait_until(lambda: c.app.state.radio.ptt_on is False)
        assert c.app.state.controller.watchdog.last_release_reason == "heartbeat"


def test_watchdog_releases_on_websocket_disconnect(client_factory):
    c = client_factory()
    h = login(c)
    with c.websocket_connect("/ws/control", headers=h) as ws:
        ws.receive_json()
        ws.send_json({"type": "ptt", "on": True})
        assert wait_until(lambda: c.app.state.radio.ptt_on is True, 1)
    assert wait_until(lambda: c.app.state.radio.ptt_on is False)
    assert c.app.state.controller.watchdog.last_release_reason == "frankopplad"


def test_ptt_released_on_shutdown():
    app = create_app(make_settings())
    with TestClient(app) as c:
        h = login(c)
        c.post("/api/ptt", json={"on": True}, headers=h)
        assert app.state.radio.ptt_on is True
    assert app.state.radio.ptt_on is False
    assert app.state.controller.watchdog.last_release_reason == "avstangning"


def test_watchdog_unit_with_fake_clock():
    t = [0.0]
    released = []
    wd = PttWatchdog(lambda: released.append(t[0]), max_tx_seconds=60, heartbeat_timeout_seconds=3, clock=lambda: t[0])
    wd.start("a")
    t[0] = 2.0; assert wd.check() is None
    wd.heartbeat("a")
    t[0] = 4.5; assert wd.check() is None
    t[0] = 5.1; assert wd.check() == "heartbeat"
    wd.start("a")
    for s in range(6, 70):
        t[0] = float(s); wd.heartbeat("a"); wd.check()
    assert wd.last_release_reason == "max_tid" and not wd.active


def test_watchdog_retries_failed_release():
    calls = {"n": 0}

    def flaky():
        calls["n"] += 1
        if calls["n"] == 1:
            raise IOError("serieport borta")

    t = [0.0]
    wd = PttWatchdog(flaky, 1, 1, clock=lambda: t[0])
    wd.start("a")
    t[0] = 2
    wd.check()
    assert wd.release_pending
    wd.check()
    assert not wd.release_pending and not wd.active


def test_ws_requires_auth(client_factory):
    c = client_factory()
    with c.websocket_connect("/ws/control") as ws:
        ws.send_json({"type": "auth", "token": "fel"})
        msg = ws.receive_json()
        assert msg["type"] == "error" and msg["status"] == 401


def test_ws_auth_via_query_and_audio(client_factory):
    c = client_factory()
    token = login(c)["Authorization"][7:]
    with c.websocket_connect("/ws/audio?token=" + token) as ws:
        fmt = ws.receive_json()
        assert fmt["type"] == "format" and fmt["sample_format"] == "s16le"
        frame = ws.receive_bytes()
        assert len(frame) == fmt["sample_rate"] * fmt["frame_ms"] // 1000 * 2
        ws.send_bytes(b"\x00\x00" * 320)  # PTT av -> ska ignoreras
    assert c.app.state.audio.tx_frames == 0


# ------------------------------------------------------------------ NIRPL
def test_nirpl_function_and_key_validation():
    assert nirpl.func("ChStep").wire_key == "ChStep"
    assert nirpl.ptt(True).wire_key == "Tx_Ls/press"
    assert nirpl.ptt(False, "Tx_Key").wire_key == "Tx_Key/release"
    assert nirpl.key("5").wire_key == "key:5"
    assert nirpl.key_bitmask("F") == (False, 15)
    assert nirpl.key_bitmask("M") == (True, 0)
    assert nirpl.key_bitmask("Sys") == (True, 15)
    for bad in ("Tx_On", "PTT", "MrsPtt"):
        with pytest.raises(nirpl.NirplError):
            nirpl.func(bad)
    with pytest.raises(nirpl.NirplError):
        nirpl.key("Z")
    with pytest.raises(nirpl.NirplError):
        nirpl.ptt(True, "ChStep")
    assert nirpl.call_tone(7).name == "Call_7"
    with pytest.raises(nirpl.NirplError):
        nirpl.call_tone(8)
    assert len(nirpl.FUNCTION_NAMES) == 121  # exakt Appendix B
    assert nirpl.ptt(True).is_tx and not nirpl.ptt(False).is_tx and not nirpl.func("Sq_Tgl").is_tx


def test_nirpl_channel_select_sequence():
    seq = [c.wire_key for c in nirpl.channel_select(42)]
    assert seq == ["Ch_Sel", "key:4", "key:2"]
    seq = [c.wire_key for c in nirpl.channel_select(7, ["key:M", "digits", "key:Et"])]
    assert seq == ["key:M", "key:7", "key:Et"]
    with pytest.raises(nirpl.NirplError):
        nirpl.channel_select(1000)


WIRE = {"prefix_hex": "02", "suffix_hex": "03",
        "commands": {"Tx_Ls/press": "A1 01", "Tx_Ls/release": "A1 00", "Ch_Sel": "B0",
                     "key:4": "34", "key:2": "32", "Call_1": "C1"},
        "rx_patterns": {"carrier": "EE 01"}}


def test_wire_map_encode_and_validation():
    wm = nirpl.WireMap(WIRE)
    assert wm.encode(nirpl.ptt(True)) == bytes.fromhex("02A10103")
    with pytest.raises(nirpl.RadioNotConfigured):
        wm.encode(nirpl.func("Scan_Tgl"))
    with pytest.raises(nirpl.NirplError):
        nirpl.WireMap({"commands": {"PåHittat": "01"}})
    with pytest.raises(nirpl.NirplError):
        nirpl.WireMap({"commands": {"ChStep": "ZZ"}})


class FakeSerial:
    def __init__(self, *a, **kw):
        self.kw = kw
        self.written = bytearray()
        self.closed = False

    def write(self, b):
        self.written += b

    def flush(self):
        pass

    def read(self, n):
        time.sleep(0.01)
        return b""

    def close(self):
        self.closed = True


def test_serial_driver_with_fake_port():
    fake = FakeSerial()
    r = nirpl.SerialNirplRadio("/dev/ttyUSB0", 9600, nirpl.WireMap(WIRE), serial_factory=lambda *a, **kw: fake)
    r.open()
    r.set_ptt(True); r.set_ptt(False)
    r.select_channel(Channel("K", "K", "g", 69.0, 69.0, 25, True, radio_kanal=42))
    assert bytes(fake.written) == bytes.fromhex("02A10103" "02A10003" "02B003" "023403" "023203")
    with pytest.raises(nirpl.RadioNotConfigured):  # saknar radio_kanal
        r.select_channel(Channel("K", "K", "g", 69.0, 69.0, 25, True))
    r.feed_rx(bytes.fromhex("00EE0100"))
    assert "carrier" in r.status()["rx_pattern_seen_seconds_ago"]
    r.close()
    assert fake.closed


def test_serial_driver_refuses_without_wire_map():
    fake = FakeSerial()
    r = nirpl.SerialNirplRadio("loop://", 9600, None, serial_factory=lambda *a, **kw: fake)
    r.open()
    with pytest.raises(nirpl.RadioNotConfigured):
        r.set_ptt(True)
    assert fake.written == b""
    r.close()


def test_serial_driver_pyserial_loop_url():
    pytest.importorskip("serial")
    r = nirpl.SerialNirplRadio("loop://", 9600, nirpl.WireMap(WIRE))
    r.open()
    r.send_call_tone(1)
    time.sleep(0.2)  # loop:// ekar tillbaka det vi skrev
    assert "02 c1 03" in r.status()["rx_hex_tail"]
    r.close()


def test_mock_radio_shares_interface():
    m = MockRadio()
    ctrl = RadioController(m, load_channels(make_settings().resolve("channels.json")))
    ctrl.select_channel("K03")
    ctrl.ptt_on("x")
    assert m.ptt_on and m.commands[-1] == "Tx_Ls/press"
    with pytest.raises(TxRefused):
        ctrl.ptt_on("annan")  # någon annan sänder
    ctrl.ptt_off("x")
    assert not m.ptt_on


# ---------------------------------------------------------------- Hytera MD785 (mock) + bandspärr per modell
from md785_mock import MockMD785
from radio_models import get_model, MODELS


def _ch(cid, mhz, allowed=True):
    return Channel(id=cid, namn=cid, grupp="t", tx_mhz=mhz, rx_mhz=mhz, max_w=25, tx_allowed=allowed)


def test_model_band_lock_per_model():
    aurora, vhf, uhf1, uhf3 = (get_model(m) for m in ("aurora", "md785-vhf", "md785-uhf1", "md785-uhf3"))
    k1, m16, r70 = _ch("K1", 69.0125), _ch("M16", 156.8), _ch("SK6AG70", 432.7875)
    assert k1.tx_permitted(aurora)[0] and not k1.tx_permitted(vhf)[0]
    assert m16.tx_permitted(vhf)[0] and not m16.tx_permitted(aurora)[0] and not m16.tx_permitted(uhf1)[0]
    assert r70.tx_permitted(uhf1)[0] and not r70.tx_permitted(vhf)[0] and not r70.tx_permitted(uhf3)[0]
    assert "136–174 MHz" in m16.tx_permitted(uhf1)[1] or "400–470 MHz" in m16.tx_permitted(uhf1)[1]
    # tx_allowed: false spärrar alltid, oavsett modell
    assert not _ch("X", 156.8, allowed=False).tx_permitted(vhf)[0]
    # standard (ingen modell) = Aurora, som förut
    assert k1.tx_permitted()[0] and not m16.tx_permitted()[0]


def test_md785_controller_refuses_out_of_band_and_allows_in_band():
    radio = MockMD785(get_model("md785-vhf"))
    chans = [_ch("K1", 69.0125), _ch("M16", 156.8)]
    c = RadioController(radio, chans, model=get_model("md785-vhf"))
    with pytest.raises(TxRefused):
        c.ptt_on("a")
    c.select_channel("M16")
    c.ptt_on("a")
    assert radio.ptt_on and radio.commands[-1] == "MAP26:PTT=LOW"
    c.ptt_off("a")
    st = c.status()
    assert st["model"]["id"] == "md785-vhf" and st["radio"]["model"] == "md785-vhf"


def test_md785_settings_mock_only():
    s = make_settings(radio_model="MD785-UHF1")
    assert s.radio_model == "md785-uhf1"
    with pytest.raises(ValueError):
        Settings(mode="serial", pin="98765", token_secret="y" * 32, radio_model="md785-vhf").finalize()
    with pytest.raises(ValueError):
        make_settings(radio_model="okand")


def test_md785_app_status(client_factory):
    c = client_factory(radio_model="md785-vhf")
    h = login(c)
    st = c.get("/api/status", headers=h).json()
    assert st["model"]["id"] == "md785-vhf" and st["radio"]["backend"] == "mock"
    chans = c.get("/api/channels", headers=h).json()["channels"]
    assert all(ch["tx_mojlig"] is False for ch in chans if ch["tx_mhz"] < 136 or ch["tx_mhz"] > 174)


def test_blekinge_repeaters_present_and_locked():
    chans = {ch.id: ch for ch in load_channels(make_settings().resolve("channels.json"))}
    for cid, rx in (("R19", 145.75), ("R20", 145.725), ("R21", 434.75), ("R22", 434.875)):
        assert cid in chans, cid
        assert chans[cid].rx_mhz == rx
        assert chans[cid].tx_allowed is False
