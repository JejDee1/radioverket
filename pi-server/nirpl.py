"""NIRPL-drivrutin för Radioverket Aurora m/26 (Niros TRX3001 B) via seriell port.

VIKTIGT – LÄS INNAN DU ÄNDRAR
=============================
Källa: NIRPL.pdf (Niros Telecommunication, NIRPL.DOC rev 0, 1999-03-24),
sparad som /workspace/c52-research/NIRPL.txt.

NIRPL är radions *skriptspråk* för funktionslogik (kompileras av COACH).
Dokumentet definierar:
  * Appendix B – funktionsnamn (Tx_Key, Tx_Ls, ChStep, Ch_Sel, Call_0..7, Sq_Tgl ...)
  * Appendix C – tangenternas symbolnamn och bitmasker (0–9, A–F, M, T2, S, T1 ...)
  * Appendix G – systemflaggor (Sq, Scan, LsCarr, PaH/M/L, SysTx ...)

Dokumentet definierar INTE hur bytes ser ut på serielinjen (ingen baudrate,
ingen ramning, ingen checksumma). Därför gör den här modulen så här:

  1. Kommandobyggaren (func/key/ptt/channel_select/call_tone) accepterar BARA
     namn som står i NIRPL-dokumentets Appendix B och C. Inget annat hittas på.
  2. Översättningen till bytes ("wire map") läses från wire_map.json, som
     fylls i med RIKTIGA bytes fångade från Comline-servern/radion
     (USB-avlyssning med Wireshark+USBPcap, se TECHNICAL_REFERENCE.md avsnitt 5).
     Utan wire_map.json vägrar seriedrivrutinen att skicka något.
  3. Svar från radion sparas som rå hex och matchas bara mot mönster som du själv
     lagt in i wire_map.json ("rx_patterns").

>>> MÅSTE VERIFIERAS MED RIKTIG HÅRDVARA <<<
  * baudrate / paritet / stoppbitar (RADIOVERKET_BAUD m.fl. i .env)
  * alla bytes i wire_map.json
  * makrot för kanalval (Ch_Sel + siffertangenter är en tolkning av Appendix B/C)
  * tolkningen av svar (rx_patterns)
"""
from __future__ import annotations

import json
import logging
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Dict, Iterable, List, Optional

from radio_base import RadioBackend, RadioError, RadioNotConfigured

log = logging.getLogger("radioverket.nirpl")

# ---------------------------------------------------------------------------
# Appendix B – List of Function name (NIRPL.txt rad 5194–5340), ordagrant.
# ---------------------------------------------------------------------------
FUNCTION_NAMES = frozenset("""
Alarm Alarm_1 Alarm_2 Alarm_3 Battery Call_0 Call_1 Call_2 Call_3 Call_4 Call_5
Call_6 Call_7 Call_X CallStc Ch_Scan Ch_Sel ChStep ChStepDn Del_Off Dial DisCon
DisStand Dtmf DtmfDir DtmfDis DtmfDisX DtmfX EAl_Tgl Ext I/E_Sel I/E_Tgl Int
KeyLock Long_Off Ls_Off Ls_On Ls_Tgl M_Light MENU MENU_0 MENU_1 MENU_2 MENU_3
MENU_4 MENU_5 MENU_6 MENU_7 No_Func Off PA_HL PA_HML PA_Sel PagerT Pilot PinCode
Quick100 Quick101 Quick102 Quick103 Quick104 Quick105 Quick106 Quick107 Quick108
Quick109 Quick110 QuickNr QuickR QuickSel Rev_Off Rev_On Rev_Tgl Rf_Meter
Scan_Off Scan_On Scan_Tgl SetupDef SetupIni SetupPUR SetupSel SetupStb SpcChSel
SpcChStp SPEC_0 SPEC_1 SPEC_2 SPEC_3 SPEC_4 SPEC_5 SPEC_6 SPEC_7 Sq_Off Sq_On
Sq_Tgl Standby Status StepSetup StoreSet T_Light Text TextSel TimFunc ToneText
Tx_Auto Tx_Key Tx_Ls TxCarrLs U_On U_Stb USER_0 USER_1 USER_2 USER_3 USER_4
USER_5 USER_6 USER_7 Vol_- Vol_+ Volume
""".split())

# PTT-funktioner enligt Appendix B:
#   Tx_Key  = Unconditional PTT
#   Tx_Ls   = PTT with L.S. open and occupied channel check   (standard här – säkrast)
#   Tx_Auto = PTT with carrier check and auto L.S. open
#   TxCarrLs= PTT with auto ls on, but only if no carrier
PTT_FUNCTIONS = ("Tx_Ls", "Tx_Auto", "TxCarrLs", "Tx_Key")

# Funktioner som innebär att radion sänder (används för spärrkontroller).
TX_FUNCTIONS = frozenset(PTT_FUNCTIONS) | {"Call_%d" % i for i in range(8)} | {
    "Call_X", "Alarm", "Alarm_1", "Alarm_2", "Alarm_3", "Pilot", "DtmfDir", "QuickNr", "QuickR", "DisCon"}

# ---------------------------------------------------------------------------
# Appendix C – List of Key: symbolnamn -> bitmask. "Key" resp. "Extended Key".
# ---------------------------------------------------------------------------
KEYS: Dict[str, int] = {s: i for i, s in enumerate("0 1 2 3 4 5 6 7 8 9 A B C D E F".split())}
EXTENDED_KEYS: Dict[str, int] = {s: i for i, s in enumerate("M T2 S T1 Al P On X Sw Pu Pd Et Ep EAl Pause Sys".split())}

# Appendix G – List of System flag (namn som har beskrivning i dokumentet).
SYSTEM_FLAGS = frozenset("""
AlEna AutoStb ChRev Crypt CueEna ExtAl KeyLock LocTx Ls LsA LsB LsC LsCarr OptTx
PaH PaL PaM PostAni PreAni Scan Sq SysTx TestTx ToneTx
""".split())

ACTIONS = ("trigger", "press", "release")


class NirplError(ValueError):
    """Ogiltigt NIRPL-kommando (namnet finns inte i dokumentationen)."""


@dataclass(frozen=True)
class NirplCommand:
    kind: str            # "func" (Appendix B) eller "key" (Appendix C)
    name: str
    action: str = "trigger"

    @property
    def wire_key(self) -> str:
        """Nyckeln som slås upp i wire_map.json, t.ex. 'Tx_Ls/press' eller 'key:5'."""
        base = ("key:" + self.name) if self.kind == "key" else self.name
        return base if self.action == "trigger" else base + "/" + self.action

    @property
    def is_tx(self) -> bool:
        return self.kind == "func" and self.name in TX_FUNCTIONS and self.action != "release"


# ----------------------------- kommandobyggare -----------------------------
def func(name: str, action: str = "trigger") -> NirplCommand:
    if name not in FUNCTION_NAMES:
        raise NirplError("Okänd NIRPL-funktion %r – finns inte i NIRPL Appendix B" % name)
    if action not in ACTIONS:
        raise NirplError("Okänd action %r (tillåtna: %s)" % (action, ", ".join(ACTIONS)))
    return NirplCommand("func", name, action)


def key(symname: str, action: str = "trigger") -> NirplCommand:
    if symname not in KEYS and symname not in EXTENDED_KEYS:
        raise NirplError("Okänd tangent %r – finns inte i NIRPL Appendix C" % symname)
    if action not in ACTIONS:
        raise NirplError("Okänd action %r" % action)
    return NirplCommand("key", symname, action)


def key_bitmask(symname: str):
    """Returnerar (extended, bitmask) enligt Appendix C."""
    if symname in KEYS:
        return False, KEYS[symname]
    if symname in EXTENDED_KEYS:
        return True, EXTENDED_KEYS[symname]
    raise NirplError("Okänd tangent %r" % symname)


def ptt(on: bool, function: str = "Tx_Ls") -> NirplCommand:
    if function not in PTT_FUNCTIONS:
        raise NirplError("%r är ingen PTT-funktion. Välj en av %s" % (function, ", ".join(PTT_FUNCTIONS)))
    return func(function, "press" if on else "release")


def channel_step(up: bool = True) -> NirplCommand:
    return func("ChStep" if up else "ChStepDn")


DEFAULT_CHANNEL_SELECT_MACRO = ("func:Ch_Sel", "digits")


def channel_select(radio_kanal: int, macro: Optional[Iterable[str]] = None) -> List[NirplCommand]:
    """Kanalval: Ch_Sel följt av kanalnumrets siffertangenter.

    EJ VERIFIERAT: exakt sekvens beror på radions COACH-programmering.
    Kan ändras med "macros": {"channel_select": [...]} i wire_map.json, där
    varje steg är "func:<Appendix B-namn>", "key:<Appendix C-namn>" eller "digits".
    """
    if not isinstance(radio_kanal, int) or radio_kanal < 0 or radio_kanal > 999:
        raise NirplError("radio_kanal måste vara ett heltal 0–999 (radion har 1000 kanaler)")
    seq: List[NirplCommand] = []
    for step in (macro or DEFAULT_CHANNEL_SELECT_MACRO):
        if step == "digits":
            seq.extend(key(d) for d in str(radio_kanal))
        elif step.startswith("func:"):
            seq.append(func(step[5:]))
        elif step.startswith("key:"):
            seq.append(key(step[4:]))
        else:
            raise NirplError("Okänt makrosteg %r" % step)
    return seq


def call_tone(n: int) -> NirplCommand:
    """Call_0..Call_7 = 'Transmit Tx tone code N' (Appendix B)."""
    if not isinstance(n, int) or not 0 <= n <= 7:
        raise NirplError("Tonkod måste vara 0–7 (Call_0..Call_7)")
    return func("Call_%d" % n)


# ------------------------------- wire map ---------------------------------
def _hex(s: str, where: str) -> bytes:
    try:
        return bytes.fromhex(str(s).replace(" ", "").replace(":", ""))
    except ValueError:
        raise NirplError("Ogiltig hex i wire_map (%s): %r" % (where, s))


class WireMap:
    """Översättning NIRPL-kommando -> bytes, inläst från wire_map.json."""

    def __init__(self, data: dict):
        self.prefix = _hex(data.get("prefix_hex", ""), "prefix_hex")
        self.suffix = _hex(data.get("suffix_hex", ""), "suffix_hex")
        self.commands: Dict[str, bytes] = {}
        for k, v in (data.get("commands") or {}).items():
            if k.startswith("_") or v in (None, ""):
                continue
            self._validate_key(k)
            self.commands[k] = _hex(v, k)
        self.macros = {k: list(v) for k, v in (data.get("macros") or {}).items() if not k.startswith("_")}
        self.rx_patterns: Dict[str, bytes] = {
            k: _hex(v, "rx_patterns." + k) for k, v in (data.get("rx_patterns") or {}).items()
            if not k.startswith("_") and v not in (None, "")}

    @staticmethod
    def _validate_key(k: str) -> None:
        base, _, action = k.partition("/")
        if action and action not in ACTIONS:
            raise NirplError("wire_map: okänd action i %r" % k)
        if base.startswith("key:"):
            key(base[4:])
        else:
            func(base)

    @classmethod
    def load(cls, path: Path) -> "WireMap":
        p = Path(path)
        if not p.is_file():
            raise RadioNotConfigured(
                "wire_map.json saknas (%s). Radions serieprotokoll är inte inspelat än – "
                "se pi-server/README.md avsnittet 'Koppla in riktiga radion'." % p)
        try:
            return cls(json.loads(p.read_text(encoding="utf-8")))
        except json.JSONDecodeError as e:
            raise RadioNotConfigured("Fel i %s rad %d: %s" % (p.name, e.lineno, e.msg))

    def encode(self, cmd: NirplCommand) -> bytes:
        payload = self.commands.get(cmd.wire_key)
        if payload is None:
            raise RadioNotConfigured(
                "Inga inspelade bytes för %r i wire_map.json – kommandot skickas inte." % cmd.wire_key)
        return self.prefix + payload + self.suffix


# --------------------------- seriell drivrutin ----------------------------
class SerialNirplRadio(RadioBackend):
    mode = "serial"

    def __init__(self, port: str, baud: int, wire_map: Optional[WireMap], parity: str = "N",
                 stopbits: float = 1, ptt_function: str = "Tx_Ls",
                 serial_factory: Optional[Callable] = None):
        ptt(True, ptt_function)  # validerar namnet
        self.port_name, self.baud, self.parity, self.stopbits = port, baud, parity, stopbits
        self.wire_map = wire_map
        self.ptt_function = ptt_function
        self._factory = serial_factory
        self._ser = None
        self._lock = threading.Lock()
        self._rx = bytearray()
        self._rx_flags: Dict[str, float] = {}
        self._last_rx = 0.0
        self._reader: Optional[threading.Thread] = None
        self._stop = threading.Event()
        self.ptt_on = False
        self.sent: List[str] = []

    # öppna/stäng --------------------------------------------------------
    def open(self) -> None:
        factory = self._factory
        if factory is None:
            import serial  # pyserial
            factory = serial.serial_for_url
        try:
            self._ser = factory(self.port_name, baudrate=self.baud, parity=self.parity,
                                stopbits=self.stopbits, bytesize=8, timeout=0.1)
        except Exception as e:  # noqa: BLE001
            raise RadioError("Kunde inte öppna serieporten %s: %s" % (self.port_name, e))
        self._stop.clear()
        self._reader = threading.Thread(target=self._read_loop, name="nirpl-rx", daemon=True)
        self._reader.start()
        log.info("Serieport %s öppnad (%d baud, %s, %s stoppbit) – EJ VERIFIERADE parametrar",
                 self.port_name, self.baud, self.parity, self.stopbits)

    def close(self) -> None:
        self._stop.set()
        if self._ser is not None:
            try:
                self._ser.close()
            except Exception:  # noqa: BLE001
                pass
        if self._reader is not None:
            self._reader.join(timeout=1)

    # skicka -------------------------------------------------------------
    def _require_map(self) -> WireMap:
        if self.wire_map is None:
            raise RadioNotConfigured("wire_map.json saknas – seriell styrning är avstängd tills protokollet spelats in.")
        return self.wire_map

    def encode(self, cmd: NirplCommand) -> bytes:
        return self._require_map().encode(cmd)

    def send(self, cmds: Iterable[NirplCommand]) -> None:
        cmds = list(cmds)
        frames = [self.encode(c) for c in cmds]  # allt kodas först – inget halvt skickat
        if self._ser is None:
            raise RadioError("Serieporten är inte öppen")
        with self._lock:
            for c, f in zip(cmds, frames):
                self._ser.write(f)
                self.sent.append(c.wire_key)
                del self.sent[:-50]
            try:
                self._ser.flush()
            except Exception:  # noqa: BLE001
                pass

    # RadioBackend -------------------------------------------------------
    def set_ptt(self, on: bool) -> None:
        self.send([ptt(on, self.ptt_function)])
        self.ptt_on = on

    def select_channel(self, channel) -> None:
        if channel.radio_kanal is None:
            raise RadioNotConfigured(
                "Kanalen %s saknar \"radio_kanal\" i channels.json – fyll i vilket kanalnummer den har i radions programmering." % channel.id)
        macro = self._require_map().macros.get("channel_select")
        self.send(channel_select(channel.radio_kanal, macro))

    def send_call_tone(self, n: int) -> None:
        self.send([call_tone(n)])

    def send_function(self, name: str) -> None:
        cmd = func(name)
        if cmd.is_tx:
            raise NirplError("%s sänder – använd PTT/ton-API:t som har spärrar" % name)
        self.send([cmd])

    # mottagning ---------------------------------------------------------
    def _read_loop(self) -> None:
        while not self._stop.is_set():
            try:
                data = self._ser.read(256) if self._ser is not None else b""
            except Exception as e:  # noqa: BLE001
                log.warning("Läsfel på serieporten: %s", e)
                time.sleep(0.5)
                continue
            if data:
                self.feed_rx(data)

    def feed_rx(self, data: bytes) -> None:
        """Sparar rådata och matchar rx_patterns. EJ VERIFIERAD tolkning."""
        now = time.monotonic()
        with self._lock:
            self._rx.extend(data)
            del self._rx[:-4096]
            self._last_rx = now
            if self.wire_map:
                window = bytes(self._rx[-512:])
                for name, pat in self.wire_map.rx_patterns.items():
                    if pat and pat in window:
                        self._rx_flags[name] = now

    def status(self) -> dict:
        now = time.monotonic()
        with self._lock:
            tail = bytes(self._rx[-32:]).hex(" ")
            flags = {k: round(now - t, 1) for k, t in self._rx_flags.items()}
        return {
            "backend": "serial",
            "port": self.port_name,
            "baud": self.baud,
            "wire_map_loaded": self.wire_map is not None,
            "ptt": self.ptt_on,
            "rx_hex_tail": tail,
            "rx_seconds_since_data": (round(now - self._last_rx, 1) if self._last_rx else None),
            "rx_pattern_seen_seconds_ago": flags,
            "last_commands": self.sent[-10:],
            "obs": "Rå seriedata – tolkningen är EJ VERIFIERAD mot riktig radio.",
        }
