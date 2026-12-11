import { useState, useEffect, useRef, useReducer, useCallback, Image, useGrokTheme } from "./grok-canvas";
import type { CSSProperties, ChangeEvent, MouseEvent, SyntheticEvent } from "./grok-canvas";

/* ───────── Easter egg: ljudfils-hook ─────────
   Trigger: exakt 16 st "*" i rad följt direkt av Enter (↵) i Mobilstation eller Handjagare.
   Ljudfilen ligger i repot som assets/easter-egg.mp3 (bredvid index.html). Byt fil genom att ersätta den
   eller ändra EASTER_EGG_AUDIO_URL nedan. Saknas filen spelas ett kort placeholder-ljud och en statusrad visas.
   EASTER_EGG_AUDIO_DATA används bara i Canvas-versionen (inbäddad MP3), annars är den tom. */
const EASTER_EGG_AUDIO_URL = "./assets/easter-egg.mp3";
const EASTER_EGG_AUDIO_DATA = "";
const EASTER_EGG_STARS = 16;
type EggResult = "file" | "fallback" | "muted";
let eggAudioEl: HTMLAudioElement | null = null;
function easterEggFallbackSound() {
  ensureEng();
  beep([660], 120, 0.06, "square", 0); beep([880], 120, 0.06, "square", 0.14); beep([1320], 220, 0.06, "square", 0.28);
}
function playEasterEggAudio(enabled: boolean, done: (r: EggResult) => void) {
  if (!enabled) { done("muted"); return; }
  const url = EASTER_EGG_AUDIO_DATA !== "" ? EASTER_EGG_AUDIO_DATA : EASTER_EGG_AUDIO_URL;
  let settled = false;
  const fallback = () => { if (settled) return; settled = true; easterEggFallbackSound(); done("fallback"); };
  try {
    if (eggAudioEl) { try { eggAudioEl.pause(); } catch (e) { /* ignorera */ } }
    const a = new Audio(url);
    eggAudioEl = a;
    a.preload = "auto";
    a.addEventListener("error", fallback);
    const pr = a.play();
    if (pr && typeof pr.then === "function") pr.then(() => { if (!settled) { settled = true; done("file"); } }, fallback);
    else { settled = true; done("file"); }
  } catch (err) { fallback(); }
}

/* ───────── Identitet ───────── */
const EMBLEM = "asset:rv-v2-emblem.png";
const LOGO = "asset:rv-v2-horiz-dark.png";

/* ───────── Kanalbank (simulator) ───────── */
type Pw = 1 | 5 | 25;
type Grp = "K25" | "K5" | "AK" | "AM" | "MA" | "RP";
interface Ch { code: string; short: string; name: string; mhz: number; rx: number; dup: boolean; w: Pw; g: Grp; note?: string; band?: string; hw?: string }
const DUPN = "Allmän trafik (samtalsförmedling) · hamn/manövrering";
/* Marin VHF: [kanal, fartyg TX MHz, kust TX MHz (samma = simplex), benämning, kustradiostationer/anmärkning, max W] */
const MARINE: [string, number, number, string, string, Pw][] = [
  ["01", 156.050, 160.650, DUPN, "Kinnekulle", 25],
  ["02", 156.100, 160.700, DUPN, "", 25],
  ["03", 156.150, 160.750, DUPN, "Trollhättan", 25],
  ["04", 156.200, 160.800, DUPN, "", 25],
  ["05", 156.250, 160.850, DUPN, "Bäckefors", 25],
  ["06", 156.300, 156.300, "Mellan fartyg (även fartyg–luftfarkost vid sök och räddning)", "", 25],
  ["07", 156.350, 160.950, DUPN, "", 25],
  ["08", 156.400, 156.400, "Mellan fartyg", "", 25],
  ["09", 156.450, 156.450, "Mellan fartyg · hamn/manövrering", "", 25],
  ["10", 156.500, 156.500, "Mellan fartyg · hamn/manövrering (även sök, räddning och oljebekämpning)", "", 25],
  ["11", 156.550, 156.550, "Hamn eller manövrering", "", 25],
  ["12", 156.600, 156.600, "Hamn eller manövrering", "", 25],
  ["13", 156.650, 156.650, "Mellan fartyg · lots · hamn/manövrering", "", 25],
  ["14", 156.700, 156.700, "Sjöräddning (ej nödtrafik) · hamn/manövrering", "", 25],
  ["15", 156.750, 156.750, "Intraship · mellan fartyg (max 1 W)", "", 1],
  ["16", 156.800, 156.800, "Internationell nöd-, säkerhets- och anropsfrekvens", "", 25],
  ["17", 156.850, 156.850, "Intraship · mellan fartyg (max 1 W)", "", 1],
  ["18", 156.900, 161.500, DUPN, "", 25],
  ["19", 156.950, 161.550, DUPN, "", 25],
  ["20", 157.000, 161.600, DUPN, "", 25],
  ["21", 157.050, 161.650, DUPN, "Kivik", 25],
  ["22", 157.100, 161.700, DUPN, "Ölands Södra Udde, Strömstad, Grimeton", 25],
  ["23", 157.150, 161.750, DUPN, "Skellefteå, Härnösand, Gävle, Stockholm/Nacka, Västervik, Kungshamn, Jönköping", 25],
  ["24", 157.200, 161.800, DUPN, "", 25],
  ["25", 157.250, 161.850, DUPN, "", 25],
  ["26", 157.300, 161.900, DUPN, "Stockholm/Nacka", 25],
  ["27", 157.350, 161.950, DUPN, "", 25],
  ["28", 157.400, 162.000, DUPN, "", 25],
  ["60", 156.025, 160.625, DUPN, "Kalix, Sundsvall, Kalmar, Göteborg, Helsingborg", 25],
  ["61", 156.075, 160.675, DUPN, "Luleå, Hudiksvall, Torö, Uddevalla", 25],
  ["62", 156.125, 160.725, DUPN, "Umeå, Östhammar, Fårö, Hoburgen, Karlshamn (Hörvik), Grebbestad, Halmstad, Motala", 25],
  ["63", 156.175, 160.775, DUPN, "Örnsköldsvik, Visby, Västerås", 25],
  ["64", 156.225, 160.825, DUPN, "Mjällom, Norrköping", 25],
  ["65", 156.275, 160.875, DUPN, "Gotska Sandön, Malmö, Karlstad", 25],
  ["66", 156.325, 160.925, DUPN, "Södertälje", 25],
  ["67", 156.375, 156.375, "SAR-arbetskanal", "", 25],
  ["68", 156.425, 156.425, "Hamn eller manövrering", "", 25],
  ["69", 156.475, 156.475, "Mellan fartyg · hamn/manövrering", "", 25],
  ["71", 156.575, 156.575, "Hamn eller manövrering (VTS)", "", 25],
  ["72", 156.625, 156.625, "Mellan fartyg", "", 25],
  ["73", 156.675, 156.675, "Mellan fartyg · hamn/manövrering", "", 25],
  ["74", 156.725, 156.725, "SAR-arbetskanal", "", 25],
  ["75", 156.775, 156.775, "Skyddsband vid kanal 16 · begränsad effekt (max 1 W)", "", 1],
  ["76", 156.825, 156.825, "Skyddsband vid kanal 16 · begränsad effekt (max 1 W)", "", 1],
  ["77", 156.875, 156.875, "Mellan fartyg", "", 25],
  ["78", 156.925, 161.525, DUPN, "", 25],
  ["79", 156.975, 161.575, DUPN, "", 25],
  ["80", 157.025, 161.625, DUPN, "", 25],
  ["81", 157.075, 161.675, DUPN, "Karlskrona, Tjörn", 25],
  ["82", 157.125, 161.725, DUPN, "Väddö", 25],
  ["83", 157.175, 161.775, DUPN, "Kramfors, Svenska Högarna", 25],
  ["84", 157.225, 161.825, DUPN, "", 25],
  ["85", 157.275, 161.875, DUPN, "", 25],
  ["86", 157.325, 161.925, DUPN, "", 25],
  ["87", 157.375, 157.375, "Allmän trafik · hamn/manövrering (simplex)", "", 25],
  ["88", 157.425, 157.425, "Kommersiell trafik · endast mellan fartyg", "", 25],
];
/* Amatörrepeatrar i Göteborgsområdet.
   out = repeaterns utfrekvens (det radion lyssnar på), inp = repeaterns infrekvens (det radion sänder på).
   Källor: RepeaterBook (detaljsidor per repeater) och sk6ag.org/repeaterinfo. */
const REPEATERS: { call: string; place: string; band: string; out: number; inp: number; mode: string; tone: string; src: string }[] = [
  { call: "SK6AG", place: "Göteborg, Guldheden", band: "6 m", out: 51.870, inp: 51.270, mode: "FM", tone: "1750 Hz / CTCSS 114,8 Hz / DTMF 6", src: "sk6ag.org" },
  { call: "SK6BA", place: "Skene", band: "2 m VHF", out: 145.600, inp: 145.000, mode: "FM · EchoLink · IRLP", tone: "CTCSS 94,8 Hz", src: "RepeaterBook, sk6ba.se" },
  { call: "SK6RPE", place: "Kungälv", band: "2 m VHF", out: 145.6125, inp: 145.0125, mode: "FM", tone: "CTCSS 114,8 Hz", src: "RepeaterBook" },
  { call: "SK6RIC", place: "Alingsås", band: "2 m VHF", out: 145.625, inp: 145.025, mode: "FM", tone: "CTCSS 114,8 Hz", src: "RepeaterBook" },
  { call: "SK6QA", place: "Stenungsund", band: "2 m VHF", out: 145.7125, inp: 145.1125, mode: "FM · DMR", tone: "CTCSS 114,8 Hz", src: "RepeaterBook" },
  { call: "SK6RJW", place: "Kungsbacka", band: "2 m VHF", out: 145.725, inp: 145.125, mode: "FM", tone: "CTCSS 114,8 Hz", src: "RepeaterBook" },
  { call: "SK6RKI", place: "Öckerö", band: "2 m VHF", out: 145.750, inp: 145.150, mode: "FM", tone: "CTCSS 114,8 Hz", src: "RepeaterBook" },
  { call: "SK6LK", place: "Borås", band: "2 m VHF", out: 145.775, inp: 145.175, mode: "FM", tone: "CTCSS 114,8 Hz", src: "RepeaterBook" },
  { call: "SK6SA", place: "Göteborg, Guldheden", band: "70 cm UHF", out: 434.5125, inp: 432.5125, mode: "D-Star", tone: "", src: "sk6ag.org" },
  { call: "SK6QA B", place: "Stenungsund", band: "70 cm UHF", out: 434.5375, inp: 432.5375, mode: "D-Star", tone: "", src: "RepeaterBook" },
  { call: "SM6TKT", place: "Borås", band: "70 cm UHF", out: 434.550, inp: 432.550, mode: "DMR", tone: "CC 6", src: "RepeaterBook" },
  { call: "SK6QA/R", place: "Stenungsund", band: "70 cm UHF", out: 434.5625, inp: 432.5625, mode: "DMR", tone: "CC 6", src: "RepeaterBook" },
  { call: "SK6LK-B", place: "Borås", band: "70 cm UHF", out: 434.5875, inp: 432.5875, mode: "D-Star", tone: "", src: "RepeaterBook" },
  { call: "SK6RFQ", place: "Göteborg, Guldheden", band: "70 cm UHF", out: 434.600, inp: 432.600, mode: "FM · Fusion", tone: "CTCSS 114,8 Hz", src: "RepeaterBook" },
  { call: "SK6RJW", place: "Kungsbacka", band: "70 cm UHF", out: 434.725, inp: 432.725, mode: "FM", tone: "1750 Hz / DTMF 6 / CTCSS 114,8 Hz", src: "RepeaterBook" },
  { call: "SK6AG", place: "Göteborg, Guldheden", band: "70 cm UHF", out: 434.7875, inp: 432.7875, mode: "DMR", tone: "CC 6", src: "sk6ag.org, RepeaterBook" },
  { call: "SK6RBS", place: "Borås", band: "70 cm UHF", out: 434.800, inp: 432.800, mode: "FM", tone: "CTCSS 114,8 Hz", src: "RepeaterBook" },
  { call: "SK6BA", place: "Skene", band: "70 cm UHF", out: 434.950, inp: 432.950, mode: "FM · EchoLink · IRLP", tone: "CTCSS 94,8 Hz", src: "RepeaterBook, sk6ba.se" },
];
function rpHw(band: string): string {
  if (band === "2 m VHF") return "UTANFÖR 68–88 MHz · 2 m kräver C54/TRX3001 C eller extern radio";
  if (band === "70 cm UHF") return "UTANFÖR 68–88 MHz · 70 cm kräver C55 eller extern radio";
  return "UTANFÖR 68–88 MHz · kräver extern radio";
}
const CHANNELS: Ch[] = (() => {
  const out: Ch[] = [];
  for (let i = 1; i <= 8; i++) out.push({ code: "0" + i, short: "KANAL " + i, name: "Kanal " + i + " – 69 MHz landmobil, 25 W e.r.p.", mhz: 69.0125 + 0.025 * (i - 1), rx: 69.0125 + 0.025 * (i - 1), dup: false, w: 25, g: "K25", note: i === 1 ? "Endast mobila sändare i Västra Götalands och Hallands län" : "" });
  for (let i = 11; i <= 20; i++) out.push({ code: String(i), short: "KANAL " + i, name: "Kanal " + i + " – 69 MHz mobil, 5 W e.r.p., 12,5 kHz", mhz: 69.60625 + 0.0125 * (i - 11), rx: 69.60625 + 0.0125 * (i - 11), dup: false, w: 5, g: "K5" });
  const ak = [85.9375, 85.9625, 86.6625, 87.2875];
  for (let i = 1; i <= 4; i++) out.push({ code: "Å" + i, short: "ÅKERI " + i, name: "Åkeririks " + i + " – åkeriradio 85–87 MHz (communityuppgift)", mhz: ak[i - 1], rx: ak[i - 1], dup: false, w: 25, g: "AK" });
  out.push({ code: "4M", short: "4 M AMATÖR", name: "70 MHz (4 m) amatörradio – kräver PTS-specialtillstånd", mhz: 70.1375, rx: 70.1375, dup: false, w: 25, g: "AM" });
  for (const m of MARINE) {
    const dup = m[1] !== m[2];
    out.push({ code: "M" + m[0], short: "MARIN " + m[0], name: "Marin kanal " + m[0] + " – " + m[3], mhz: m[1], rx: m[2], dup, w: m[5], g: "MA", note: m[4] });
  }
  out.push({ code: "L1", short: "FRITID L1", name: "Fritidsbåtar L1 – mellan fartyg (Norden)", mhz: 155.5, rx: 155.5, dup: false, w: 25, g: "MA" });
  out.push({ code: "L2", short: "FRITID L2", name: "Fritidsbåtar L2 – mellan fartyg (Norden)", mhz: 155.525, rx: 155.525, dup: false, w: 25, g: "MA" });
  out.push({ code: "L3", short: "FRITID L3", name: "Fritidsbåtar L3 – mellan fartyg (FI, IS, NO)", mhz: 155.65, rx: 155.65, dup: false, w: 25, g: "MA" });
  REPEATERS.forEach((r, i) => {
    const inBand = r.out >= 68 && r.out <= 88;
    out.push({
      code: "R" + (i + 1 < 10 ? "0" : "") + (i + 1), short: r.call, g: "RP", w: 25, dup: true,
      mhz: r.inp, rx: r.out, band: r.band,
      name: r.call + " – " + r.place + " · " + r.band + " repeater · " + r.mode,
      note: (r.tone ? r.tone + " · " : "") + (inBand ? "Inom 68–88 MHz" : rpHw(r.band)),
      hw: inBand ? "Inom 68–88 MHz" : rpHw(r.band),
    });
  });
  return out;
})();
const N = CHANNELS.length;
const GROUP_IDX: Record<Grp, number[]> = { K25: [], K5: [], AK: [], AM: [], MA: [], RP: [] };
CHANNELS.forEach((c, i) => GROUP_IDX[c.g].push(i));
const GROUPS: { id: "alla" | Grp; label: string }[] = [
  { id: "alla", label: "Alla (" + N + ")" },
  { id: "K25", label: "Kanal 1–8" },
  { id: "K5", label: "Kanal 11–20" },
  { id: "AK", label: "Åkeririks" },
  { id: "AM", label: "Amatör 4 m" },
  { id: "MA", label: "Marin VHF" },
  { id: "RP", label: "Repeatrar GBG" },
];
const GNOTE: Record<Grp, string> = {
  K25: "69,0–69,2 MHz landmobil, 25 W e.r.p., 25 kHz kanalbredd (PTSFS 2025:1). Kanal 1 (69,0125 MHz): endast mobila sändare i Västra Götalands och Hallands län.",
  K5: "69,600–69,725 MHz mobila sändare, max 5 W e.r.p., 12,5 kHz kanalbredd, sändningscykel högst 10 % (PTSFS 2025:1).",
  AK: "Åkeririks 1–4 (85,9375 / 85,9625 / 86,6625 / 87,2875 MHz) är uppgifter från en community-lista och inte verifierade mot PTS. Kräver tillstånd.",
  AM: "70 MHz (4 m) är inget allmänt amatörband i Sverige. 70,1375 MHz kräver särskilt tillstånd från PTS – sänd bara med giltigt tillstånd och din anropssignal.",
  RP: "Amatörrepeatrar i och kring Göteborg/Fotskäl. RX = repeaterns utfrekvens (lyssna), TX = repeaterns infrekvens (sänd). Ingen av dem ligger inom 68–88 MHz: 2 m (144–146 MHz) kräver C54/TRX3001 C eller extern radio, 70 cm (432–438 MHz) kräver C55 eller extern radio, och 6 m ligger också utanför. Alla är därför bara simulerade på C52. Sändning kräver amatörradiocertifikat. Källor: RepeaterBook och sk6ag.org.",
  MA: "Marin VHF 156–162 MHz kräver C54/TRX3001 C-hårdvara (146–174 MHz). C52 med TRX3001 B täcker 68–88 MHz, så de här kanalerna är bara simulerade. Kanal 70, 87B, 88B (DSC/AIS) och ASM 2027/2028 ingår inte. Sändning kräver tillstånd och behörigt certifikat.",
};
const WHO = ["Centralen", "Lastbil 7", "Åkeri 14", "Hamnen", "Bil 22", "Lagret"];
const MENU = ["UTEFFEKT", "CTCSS", "BRUSSPÄRR", "ANROPSTYP", "GRUPP", "1750 HZ"];
const GRP_ORDER: Grp[] = ["K25", "K5", "AK", "AM", "MA", "RP"];
function fmtMhz(m: number): string {
  let t = m.toFixed(5);
  while (t.charAt(t.length - 1) === "0" && t.length - t.indexOf(".") - 1 > 3) t = t.slice(0, -1);
  return t.replace(".", ",");
}
const freqTxt = (c: Ch) => (c.g === "RP" ? "RX " + fmtMhz(c.rx) + " (ut) / TX " + fmtMhz(c.mhz) + " (in) MHz · skift " + fmtMhz(c.rx - c.mhz) : c.dup ? "TX " + fmtMhz(c.mhz) + " / RX " + fmtMhz(c.rx) + " MHz · duplex" : fmtMhz(c.mhz) + " MHz · simplex");
const pad2 = (n: number) => (n < 10 ? "0" : "") + n;
const fmtTimer = (ms: number) => { const sec = Math.floor(ms / 1000); return pad2(Math.floor(sec / 60)) + ":" + pad2(sec % 60) + "," + Math.floor((ms % 1000) / 100); };
const fmtSec = (ms: number) => (ms / 1000).toFixed(1).replace(".", ",") + " s";
const fmtT = (ts: number) => new Date(ts).toLocaleTimeString("sv-SE");

/* ───────── Radiotillstånd ───────── */
type ToneMode = "5-ton" | "DTMF";
type LogK = "sys" | "rx" | "tx" | "tone";
interface LogE { id: number; t: string; k: LogK; m: string }
interface Inc { ch: number; who: string; left: number; total: number }
interface S {
  on: boolean; ch: number; vol: number; sq: boolean; scan: boolean; scanAcc: number; hang: number;
  pw: Pw; ctcss: boolean; lock: boolean; ptt: boolean; txMs: number; callLeft: number; callSeq: string;
  inc: Inc | null; tone: ToneMode; dial: string; menu: number | null; lvl: number; peak: number;
  snd: boolean; lat: number; netAcc: number; log: LogE[]; seq: number;
  star: number; egg: number; eggMsg: string;
}
const isTx = (s: S) => s.on && (s.ptt || s.callLeft > 0);
const isRx = (s: S) => s.on && !isTx(s) && s.inc !== null && s.inc.ch === s.ch;
const effPw = (s: S): Pw => Math.min(s.pw, CHANNELS[s.ch].w) as Pw;
const chDesc = (i: number) => CHANNELS[i].short + " · " + fmtMhz(CHANNELS[i].mhz) + " MHz" + (CHANNELS[i].dup ? " (duplex, RX " + fmtMhz(CHANNELS[i].rx) + ")" : "");
function lg(s: S, ts: number, k: LogK, m: string): { log: LogE[]; seq: number } {
  return { log: [{ id: s.seq, t: fmtT(ts), k, m }, ...s.log].slice(0, 60), seq: s.seq + 1 };
}
function withLog(s: S, ts: number, k: LogK, m: string, patch: Partial<S>): S {
  const n: S = { ...s, ...patch };
  return { ...n, ...lg(n, ts, k, m) };
}
function hwWarn(s: S, ts: number, to: number): S {
  if (CHANNELS[to].g === "RP" && CHANNELS[s.ch].g !== "RP") return { ...s, ...lg(s, ts, "sys", "Obs: repeatern ligger utanför 68–88 MHz – " + (CHANNELS[to].band || "") + " kräver annan hårdvara, kanalen är simulerad") };
  if (CHANNELS[to].g === "MA" && CHANNELS[s.ch].g !== "MA") return { ...s, ...lg(s, ts, "sys", "Obs: 156–162 MHz kräver C54/TRX3001 C-hårdvara – kanalen är simulerad") };
  return s;
}
function nextPw(s: S): Pw {
  const opts = ([1, 5, 25] as Pw[]).filter((w) => w <= CHANNELS[s.ch].w);
  const i = opts.indexOf(effPw(s));
  return opts[(i + 1) % opts.length];
}
const DIGITS5 = "0123456789";
const DIGITS_DTMF = "0123456789ABCD*#";
function digitOk(mode: ToneMode, dial: string, k: string): boolean {
  if (mode === "5-ton") return DIGITS5.indexOf(k) >= 0 && dial.length < 5;
  return DIGITS_DTMF.indexOf(k) >= 0 && dial.length < 16;
}

function findCh(n: string, cur: number): number {
  if (n.length === 0 || n.length > 2) return -1;
  const list = GROUP_IDX[CHANNELS[cur].g];
  for (const i of list) { const dg = CHANNELS[i].code.replace(/\D/g, ""); if (dg !== "" && Number(dg) === Number(n)) return i; }
  return -1;
}
function grpLabel(i: number): string { const g = GROUPS.find((x) => x.id === CHANNELS[i].g); return g ? g.label : ""; }
function menuVal(s: S): string {
  if (s.menu === 0) return effPw(s) + " W";
  if (s.menu === 1) return s.ctcss ? "PÅ" : "AV";
  if (s.menu === 2) return s.sq ? "ÖPPEN" : "STÄNGD";
  if (s.menu === 3) return s.tone;
  if (s.menu === 4) return grpLabel(s.ch).toUpperCase();
  return "↵ SÄND";
}

type Action =
  | { type: "power"; ts: number } | { type: "ch"; i: number; ts: number } | { type: "chStep"; d: number; ts: number }
  | { type: "vol"; v: number } | { type: "sq"; ts: number } | { type: "scan"; ts: number }
  | { type: "pw"; w?: Pw; ts: number } | { type: "ctcss"; ts: number } | { type: "lock"; ts: number }
  | { type: "pttDown"; ts: number } | { type: "pttUp"; ts: number }
  | { type: "digit"; k: string } | { type: "dialBack" } | { type: "dialClear" }
  | { type: "tone"; m: ToneMode; ts: number } | { type: "call"; ts: number }
  | { type: "incoming"; ch: number; who: string; ms: number; ts: number }
  | { type: "menuNext" } | { type: "menuMove"; d: number } | { type: "menuChange"; ts: number }
  | { type: "mute" } | { type: "star"; ts: number } | { type: "starReset" } | { type: "egg"; ts: number } | { type: "eggMsg"; msg: string } | { type: "toneburst"; ts: number } | { type: "chNum"; n: string; ts: number }
  | { type: "tick"; dt: number; ts: number; r1: number; r2: number };

const LOCKED = ["ch", "chStep", "vol", "sq", "scan", "pw", "ctcss", "digit", "dialBack", "dialClear", "tone", "call", "menuNext", "menuMove", "menuChange", "pttDown", "toneburst", "chNum"];
const ALWAYS = ["power", "mute", "tick", "lock"];

function init(): S {
  const ts = Date.now();
  const base: S = {
    on: true, ch: 0, vol: 12, sq: false, scan: false, scanAcc: 0, hang: 0, pw: 25, ctcss: false, lock: false,
    ptt: false, txMs: 0, callLeft: 0, callSeq: "", inc: null, tone: "5-ton", dial: "", menu: null, lvl: 0, peak: 0,
    snd: true, lat: 42, netAcc: 0, log: [], seq: 1, star: 0, egg: 0, eggMsg: "",
  };
  const b = withLog(base, ts, "sys", "Simulatorn startad – ingen riktig radio är ansluten", {});
  return withLog(b, ts, "sys", "Radion påslagen · " + chDesc(0), {});
}

function reduce(s: S, a: Action): S {
  const n = reduceInner(s, a);
  if (a.type === "tick") return n.egg > 0 ? { ...n, egg: Math.max(0, n.egg - a.dt) } : n;
  if (a.type === "star" || a.type === "egg" || a.type === "eggMsg") return n;
  return n.star !== 0 ? { ...n, star: 0 } : n;
}
function reduceInner(s: S, a: Action): S {
  if (!s.on && ALWAYS.indexOf(a.type) < 0) return s;
  if (s.lock && LOCKED.indexOf(a.type) >= 0) return s;
  switch (a.type) {
    case "power":
      if (s.on) return withLog(s, a.ts, "sys", "Radion avstängd", { on: false, ptt: false, callLeft: 0, txMs: 0, inc: null, scan: false, lvl: 0, peak: 0, menu: null });
      return withLog(s, a.ts, "sys", "Radion påslagen · " + chDesc(s.ch), { on: true, hang: 0 });
    case "ch": {
      const w = hwWarn(s, a.ts, a.i);
      return withLog(w, a.ts, "sys", (s.scan ? "Scan av · " : "") + chDesc(a.i) + " vald", { ch: a.i, scan: false, menu: null });
    }
    case "chStep": {
      const i = (s.ch + a.d + N) % N;
      const w = hwWarn(s, a.ts, i);
      return withLog(w, a.ts, "sys", (s.scan ? "Scan av · " : "") + chDesc(i) + " vald", { ch: i, scan: false });
    }
    case "vol":
      return { ...s, vol: Math.max(0, Math.min(15, Math.round(a.v))) };
    case "sq":
      return withLog(s, a.ts, "sys", s.sq ? "Brusspärr stängd" : "Brusspärr öppnad (monitor)", { sq: !s.sq });
    case "scan":
      return withLog(s, a.ts, "sys", s.scan ? "Scan av" : "Scan på – söker bland " + GROUP_IDX[CHANNELS[s.ch].g].length + " kanaler i gruppen", { scan: !s.scan, scanAcc: 0 });
    case "pw": {
      const w = a.w !== undefined ? a.w : nextPw(s);
      if (w > CHANNELS[s.ch].w) return s;
      return withLog(s, a.ts, "sys", "Uteffekt " + w + " W", { pw: w });
    }
    case "ctcss":
      return withLog(s, a.ts, "sys", s.ctcss ? "CTCSS 88,5 Hz av" : "CTCSS 88,5 Hz på", { ctcss: !s.ctcss });
    case "lock":
      return withLog(s, a.ts, "sys", s.lock ? "Tangentlås av" : "Tangentlås på", { lock: !s.lock, menu: null });
    case "pttDown": {
      if (s.ptt) return s;
      const am = CHANNELS[s.ch].g === "AM" ? " · kräver PTS-specialtillstånd" : "";
      return withLog(s, a.ts, "tx", "Sändning startad · " + CHANNELS[s.ch].short + " · " + effPw(s) + " W" + (s.ctcss ? " · CTCSS" : "") + am, { ptt: true, txMs: s.callLeft > 0 ? s.txMs : 0 });
    }
    case "pttUp":
      if (!s.ptt) return s;
      return withLog(s, a.ts, "tx", "Sändning avslutad · " + fmtSec(s.txMs), { ptt: false, txMs: s.callLeft > 0 ? s.txMs : 0 });
    case "digit":
      if (!digitOk(s.tone, s.dial, a.k)) return s;
      return { ...s, dial: s.dial + a.k };
    case "dialBack":
      return { ...s, dial: s.dial.slice(0, -1) };
    case "dialClear":
      return { ...s, dial: "" };
    case "tone":
      return withLog(s, a.ts, "tone", "Anropstyp: " + a.m, { tone: a.m, dial: "" });
    case "call":
      if (s.dial.length === 0 || s.callLeft > 0) return s;
      return withLog(s, a.ts, "tone", s.tone + "-anrop " + s.dial + " skickas på " + CHANNELS[s.ch].short, { callSeq: s.dial, dial: "", callLeft: s.dial.length * (s.tone === "5-ton" ? 70 : 100) + 300, txMs: s.ptt ? s.txMs : 0 });
    case "incoming":
      return withLog(s, a.ts, "rx", "Simulerad signal från " + a.who + " på " + CHANNELS[a.ch].short, { inc: { ch: a.ch, who: a.who, left: a.ms, total: a.ms }, hang: 0 });
    case "menuNext":
      return { ...s, menu: s.menu === null ? 0 : s.menu >= MENU.length - 1 ? null : s.menu + 1 };
    case "menuMove":
      return s.menu === null ? s : { ...s, menu: (s.menu + a.d + MENU.length) % MENU.length };
    case "menuChange": {
      if (s.menu === null) return s;
      if (s.menu === 0) return reduce(s, { type: "pw", ts: a.ts });
      if (s.menu === 1) return reduce(s, { type: "ctcss", ts: a.ts });
      if (s.menu === 2) return reduce(s, { type: "sq", ts: a.ts });
      if (s.menu === 4) {
        const g = GRP_ORDER[(GRP_ORDER.indexOf(CHANNELS[s.ch].g) + 1) % GRP_ORDER.length];
        return { ...reduce(s, { type: "ch", i: GROUP_IDX[g][0], ts: a.ts }), menu: s.menu };
      }
      if (s.menu === 5) return reduce(s, { type: "toneburst", ts: a.ts });
      return reduce(s, { type: "tone", m: s.tone === "5-ton" ? "DTMF" : "5-ton", ts: a.ts });
    }
    case "toneburst":
      if (s.ptt || s.callLeft > 0) return s;
      return withLog(s, a.ts, "tone", "1750 Hz tonstöt (repeateröppning) skickas på " + CHANNELS[s.ch].short, { callSeq: "1750 Hz", callLeft: 600, txMs: 0 });
    case "chNum": {
      const i = findCh(a.n, s.ch);
      if (i < 0) return withLog(s, a.ts, "sys", "Kanal " + a.n + " finns inte i gruppen " + grpLabel(s.ch), { dial: "" });
      const w = hwWarn(s, a.ts, i);
      return withLog(w, a.ts, "sys", (s.scan ? "Scan av · " : "") + chDesc(i) + " vald (direktval " + a.n + ")", { ch: i, scan: false, menu: null, dial: "" });
    }
    case "star":
      return { ...s, star: s.star + 1 };
    case "starReset":
      return s;
    case "egg": {
      const am = CHANNELS[s.ch].g === "AM" ? " · kräver PTS-specialtillstånd" : "";
      return withLog(s, a.ts, "tone", "Easter egg: 16 × * + Enter – spelar upp ljudfilen" + am, { star: 0, dial: "", menu: null, egg: 6000, eggMsg: "EASTER EGG ♪", callSeq: "EASTER EGG", callLeft: s.callLeft > 0 ? s.callLeft : 3400, txMs: s.ptt || s.callLeft > 0 ? s.txMs : 0 });
    }
    case "eggMsg":
      return withLog(s, Date.now(), "sys", a.msg, { eggMsg: a.msg.indexOf("saknas") >= 0 || a.msg.indexOf("kunde") >= 0 ? "EASTER EGG · LJUDFIL SAKNAS" : s.eggMsg });
    case "mute":
      return { ...s, snd: !s.snd };
    case "tick": {
      const n: S = { ...s };
      const msgs: [LogK, string][] = [];
      const dt = a.dt;
      const wasRx = isRx(s);
      if (s.inc) {
        const left = s.inc.left - dt;
        if (left <= 0) {
          n.inc = null; n.hang = 1500;
          if (wasRx) msgs.push(["rx", "Anrop från " + s.inc.who + " avslutat · " + fmtSec(s.inc.total)]);
        } else n.inc = { ...s.inc, left };
      }
      if (s.callLeft > 0) {
        const left = s.callLeft - dt;
        if (left <= 0) { n.callLeft = 0; msgs.push(["tone", "Anrop skickat · " + s.callSeq]); } else n.callLeft = left;
      }
      const tx = s.on && (n.ptt || n.callLeft > 0);
      if (tx) {
        n.txMs = s.txMs + dt;
        if (n.txMs >= 60000) { n.ptt = false; n.callLeft = 0; n.txMs = 0; msgs.push(["tx", "Sändartidsgräns (TOT) 60 s nådd – sändningen avbröts"]); }
      } else n.txMs = 0;
      if (n.hang === s.hang && s.hang > 0) n.hang = Math.max(0, s.hang - dt);
      const rxNow = s.on && !tx && n.inc !== null && n.inc.ch === n.ch;
      if (s.on && n.scan && !tx && !rxNow && n.hang <= 0) {
        n.scanAcc = s.scanAcc + dt;
        if (n.scanAcc >= 450) {
          const list = GROUP_IDX[CHANNELS[s.ch].g];
          n.scanAcc = 0; n.ch = list[(list.indexOf(s.ch) + 1) % list.length];
          if (n.inc && n.inc.ch === n.ch) msgs.push(["rx", "Scan stannade på " + CHANNELS[n.ch].short + " – signal från " + n.inc.who]);
        }
      }
      const rxLvl = s.on && !tx && n.inc !== null && n.inc.ch === n.ch;
      const tgt = !s.on ? 0 : tx ? 0.35 + 0.6 * a.r1 : rxLvl ? 0.45 + 0.45 * a.r1 : n.sq ? 0.06 + 0.12 * a.r1 : 0;
      n.lvl = s.lvl + (tgt - s.lvl) * 0.55;
      if (n.lvl < 0.005) n.lvl = 0;
      n.peak = Math.max(n.lvl, s.peak - 0.025);
      n.netAcc = s.netAcc + dt;
      if (n.netAcc >= 1000) { n.netAcc = 0; n.lat = 36 + Math.floor(a.r2 * 18); }
      let out = n;
      for (const m of msgs) out = { ...out, ...lg(out, a.ts, m[0], m[1]) };
      return out;
    }
  }
}

/* ───────── Ljud (Web Audio, valfritt) ───────── */
interface Eng { ctx: AudioContext; master: GainNode; hiss: GainNode; voice: GainNode; osc: OscillatorNode; noise: AudioBuffer }
let ENG: Eng | null = null;
const ENG_FLAG = { ready: false };
function ensureEng(): Eng | null {
  if (ENG) { if (ENG.ctx.state === "suspended") void ENG.ctx.resume(); return ENG; }
  try {
    const W = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const AC = W.AudioContext ?? W.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 2);
    const noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2200; bp.Q.value = 0.5;
    const hiss = ctx.createGain(); hiss.gain.value = 0;
    src.connect(bp); bp.connect(hiss); hiss.connect(master); src.start();
    const osc = ctx.createOscillator(); osc.type = "sawtooth"; osc.frequency.value = 118;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1100; f.Q.value = 1.2;
    const am = ctx.createGain(); am.gain.value = 0.6;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 3.7;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.5; lfo.connect(lfoG); lfoG.connect(am.gain);
    const voice = ctx.createGain(); voice.gain.value = 0;
    osc.connect(f); f.connect(am); am.connect(voice); voice.connect(master); osc.start(); lfo.start();
    ENG = { ctx, master, hiss, voice, osc, noise };
    return ENG;
  } catch (err) { return null; }
}
function beep(freqs: number[], ms: number, g: number, type: OscillatorType, delay: number) {
  const E = ENG; if (!E) return;
  const t = E.ctx.currentTime + delay;
  const gn = E.ctx.createGain();
  gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(g, t + 0.006);
  gn.gain.setValueAtTime(g, t + Math.max(0.01, ms / 1000 - 0.012)); gn.gain.linearRampToValueAtTime(0, t + ms / 1000);
  gn.connect(E.master);
  for (const f of freqs) { const o = E.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(gn); o.start(t); o.stop(t + ms / 1000 + 0.03); }
}
function burst(ms: number, g: number) {
  const E = ENG; if (!E) return;
  const t = E.ctx.currentTime;
  const s = E.ctx.createBufferSource(); s.buffer = E.noise;
  const gn = E.ctx.createGain(); gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(0.0008, t + ms / 1000);
  s.connect(gn); gn.connect(E.master); s.start(t, Math.random()); s.stop(t + ms / 1000 + 0.02);
}
const CCIR: Record<string, number> = { "1": 1124, "2": 1197, "3": 1275, "4": 1358, "5": 1446, "6": 1540, "7": 1640, "8": 1747, "9": 1860, "0": 1981 };
const DT_ROWS = [697, 770, 852, 941], DT_COLS = [1209, 1336, 1477, 1633];
const DT_KEYS = ["123A", "456B", "789C", "*0#D"];
function toneFreqs(mode: ToneMode, k: string): number[] {
  if (mode === "5-ton") return CCIR[k] ? [CCIR[k]] : [];
  for (let r = 0; r < 4; r++) { const c = DT_KEYS[r].indexOf(k); if (c >= 0) return [DT_ROWS[r], DT_COLS[c]]; }
  return [];
}

const R_TONE = 2110;
function ccirSeq(d: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < d.length; i++) out.push(i > 0 && d.charAt(i - 1) === d.charAt(i) ? R_TONE : (CCIR[d.charAt(i)] || 0));
  return out;
}
const sfx = {
  key: () => beep([2000], 24, 0.05, "square", 0),
  ok: () => { beep([1700], 42, 0.05, "square", 0); beep([2550], 95, 0.05, "square", 0.06); },
  err: () => { beep([330], 95, 0.075, "square", 0); beep([330], 95, 0.075, "square", 0.16); },
  init: () => { beep([880], 90, 0.06, "square", 0); beep([1320], 90, 0.06, "square", 0.1); beep([1760], 160, 0.06, "square", 0.2); },
  off: () => { beep([1760], 80, 0.06, "square", 0); beep([1175], 80, 0.06, "square", 0.09); beep([784], 150, 0.06, "square", 0.18); },
  pttOn: () => { burst(14, 0.2); beep([760], 45, 0.035, "sine", 0.01); },
  pttOff: () => { burst(10, 0.15); beep([1050], 45, 0.035, "sine", 0.005); },
  ring: () => { for (let i = 0; i < 3; i++) { beep([880], 170, 0.06, "sine", 0.15 + i * 0.4); beep([1175], 170, 0.06, "sine", 0.35 + i * 0.4); } },
  t1750: () => beep([1750], 500, 0.06, "sine", 0),
  call: (mode: ToneMode, dial: string) => {
    if (mode === "5-ton") ccirSeq(dial).forEach((f, i) => { if (f) beep([f], 70, 0.06, "sine", i * 0.07); });
    else for (let i = 0; i < dial.length; i++) { const f = toneFreqs("DTMF", dial.charAt(i)); if (f.length) beep(f, 70, 0.05, "sine", i * 0.1); }
  },
};
const DT_OF: Record<string, string> = { Pu: "A", Pd: "B", Sq: "C", X: "D", T1: "A", T2: "B", Hs: "#", Ent: "*", E: "*", F: "#" };

/* ───────── Gemensamma byggstenar ───────── */
type View = "mobil" | "hand" | "rv";
type Night = "ng" | "no";
interface Ctx { s: S; act: (a: Action) => void; pressKey: (k: string) => void; pttPress: (down: boolean) => void; simulate: () => void }

function holdProps(x: Ctx) {
  return {
    onPointerDown: () => x.pttPress(true),
    onPointerUp: () => x.pttPress(false),
    onPointerLeave: () => { if (x.s.ptt) x.pttPress(false); },
    onPointerCancel: () => x.pttPress(false),
    onContextMenu: (e: SyntheticEvent) => e.preventDefault(),
  };
}

function HKey(p: { label: string; tag?: string; onClick: () => void; cls?: string; active?: boolean; dim?: boolean; title?: string }) {
  return (
    <button className={"hk " + (p.cls || "") + (p.active ? " act" : "") + (p.dim ? " dim" : "")} onClick={p.onClick} title={p.title} aria-label={p.title || p.label}>
      {p.tag ? <span className="tag">{p.tag}</span> : null}
      <span className="lab">{p.label}</span>
    </button>
  );
}

function Vu(p: { lvl: number; peak: number; seg: number; h: number }) {
  const items: JSX.Element[] = [];
  for (let i = 0; i < p.seg; i++) {
    const x = (i + 1) / p.seg;
    const lit = x <= p.lvl + 0.001;
    const isPeak = !lit && Math.abs(x - p.peak) < 0.5 / p.seg + 0.001 && p.peak > 0.02;
    const col = x < 0.6 ? "#2FB36B" : x < 0.85 ? "#FFD100" : "#E8731C";
    items.push(<span key={i} style={{ flex: 1, height: "100%", borderRadius: 2, background: lit || isPeak ? col : "rgba(127,127,127,.22)" }} />);
  }
  return <div style={{ display: "flex", gap: 2, height: p.h }} role="img" aria-label="Ljudnivå">{items}</div>;
}

function Lcd({ s, night }: { s: S; night?: Night }) {
  const c = CHANNELS[s.ch]; const tx = isTx(s); const rx = isRx(s); const w = effPw(s);
  let line = c.name.toUpperCase();
  if (s.menu !== null) line = "MENY " + (s.menu + 1) + "/4 " + MENU[s.menu] + ": " + (s.menu === 0 ? w + " W" : s.menu === 1 ? (s.ctcss ? "PÅ" : "AV") : s.menu === 2 ? (s.sq ? "ÖPPEN" : "STÄNGD") : s.tone.toUpperCase());
  else if (s.lock) line = "TANGENTLÅS PÅ";
  else if (tx) line = (s.callLeft > 0 && !s.ptt ? "ANROP " + s.callSeq : "SÄNDER") + "  " + fmtTimer(s.txMs);
  else if (rx && s.inc) line = "FRÅN " + s.inc.who.toUpperCase();
  else if (s.dial) line = (s.tone === "5-ton" ? "5-TON " : "DTMF ") + s.dial + "_";
  else if (s.scan) line = "SÖKER KANAL…";
  else if (s.sq) line = "BRUSSPÄRR ÖPPEN";
  const segs: JSX.Element[] = [];
  for (let i = 1; i <= 15; i++) segs.push(<span key={i} className={"vs" + (i <= s.vol ? " on" : "")} style={{ height: 6 + i * 0.9 }} />);
  const sig: JSX.Element[] = [];
  for (let i = 1; i <= 10; i++) sig.push(<span key={i} className={"ss" + (i / 10 <= s.lvl + 0.001 ? " on" : "")} />);
  return (
    <div className={"lcd" + (s.on ? " lit" : "") + (night ? " night " + night : "")} aria-live="polite">
      <div className="lcd-in" style={{ opacity: s.on ? 1 : 0 }}>
        <div className="lcd-top">
          <span className={"sym" + (tx ? " on tx" : "")}>TX</span>
          <span className={"sym" + (rx ? " on" : "")}>RX</span>
          <span className={"sym" + (rx ? " on" : "")}>● UPPT</span>
          <span className={"sym" + (s.scan ? " on blink" : "")}>SCAN</span>
          <span className={"sym" + (s.ctcss ? " on" : "")}>CTCSS</span>
          <span className={"sym" + (s.lock ? " on" : "")}>LÅS</span>
          <span className="sym on">{s.tone === "5-ton" ? "5T" : "DT"}</span>
          <span className="sym on" style={{ marginLeft: "auto" }}>{w} W</span>
        </div>
        <div className="lcd-mid">
          <div className="big">{c.code}</div>
          <div className="lcd-r">
            <div className="nm">{c.short}</div>
            <div className="fq">{fmtMhz(c.mhz)}<small> MHz</small></div>
            <div className="ex">{c.g === "RP" ? "REPEATER · TX " + fmtMhz(c.mhz) : c.dup ? "DUPLEX · RX " + fmtMhz(c.rx) : "SIMPLEX"}</div>
          </div>
        </div>
        <div className="lcd-line">{line}</div>
        <div className="lcd-bars">
          <div className="bar"><span className="bl">VOL</span><span className="vsw">{segs}</span><span className="bn">{s.vol}</span></div>
          <div className="bar"><span className="bl">SIGNAL</span><span className="ssw">{sig}</span></div>
        </div>
      </div>
    </div>
  );
}

function Knob({ s, act }: { s: S; act: (a: Action) => void }) {
  const deg = -135 + (s.vol / 15) * 270;
  const ticks: JSX.Element[] = [];
  for (let i = 0; i <= 15; i++) ticks.push(<span key={i} className={"kt" + (i <= s.vol ? " on" : "")} style={{ transform: "rotate(" + (-135 + (i / 15) * 270) + "deg)" }} />);
  return (
    <div className="knobwrap">
      <div className="knob" role="slider" tabIndex={0} aria-label="Volym" aria-valuemin={0} aria-valuemax={15} aria-valuenow={s.vol}
        onClick={(e: MouseEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); act({ type: "vol", v: s.vol + (e.clientX > r.left + r.width / 2 ? 1 : -1) }); }}
        onWheel={(e) => { act({ type: "vol", v: s.vol + (e.deltaY < 0 ? 1 : -1) }); }}
        onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowRight") act({ type: "vol", v: s.vol + 1 }); if (e.key === "ArrowDown" || e.key === "ArrowLeft") act({ type: "vol", v: s.vol - 1 }); }}>
        {ticks}
        <div className="cap" style={{ transform: "rotate(" + deg + "deg)" }}><span className="ptr" /></div>
      </div>
      <div className="knobrow">
        <button className="hk mini" onClick={() => act({ type: "vol", v: s.vol - 1 })} aria-label="Volym ner">−</button>
        <span className="vl">VOL {s.vol}</span>
        <button className="hk mini" onClick={() => act({ type: "vol", v: s.vol + 1 })} aria-label="Volym upp">+</button>
      </div>
    </div>
  );
}

const PAD: [string, string, string, boolean][][] = [
  [["1", "1", "1", false], ["2", "2", "2", false], ["3", "3", "3", false], ["A", "A", "A", true]],
  [["4", "4", "4", false], ["5", "5", "5", false], ["6", "6", "6", false], ["B", "B", "B", true]],
  [["7", "7", "7", false], ["8", "8", "8", false], ["9", "9", "9", false], ["C", "C", "C", true]],
  [["*", "E", "E", true], ["0", "0", "0", false], ["#", "F", "F", true], ["D", "D", "D", true]],
];
function PadKeys({ x, cls }: { x: Ctx; cls: string }) {
  const dtmfOnly = x.s.tone === "5-ton";
  return (
    <div className={"pad " + cls}>
      {PAD.map((row, ri) => row.map((k) => (
        <HKey key={k[0] + ri} label={k[0]} tag={k[1] !== k[0] ? k[1] : undefined} cls={"num" + (cls.indexOf("a-pad") >= 0 ? " rub" : "")} dim={k[3] && dtmfOnly} onClick={() => x.pressKey(k[2])} title={"Tangent " + k[0]} />
      )))}
    </div>
  );
}
function SoftKeys({ x, rub }: { x: Ctx; rub: boolean }) {
  const { s, pressKey } = x; const c = rub ? " rub" : "";
  return (
    <div className="softs a-soft">
      <HKey label={s.menu !== null ? "ÄNDRA" : "EFFEKT"} tag="T1" cls={"soft" + c} onClick={() => pressKey("T1")} title="T1 – uteffekt (ändra i menyn)" />
      <HKey label="CTCSS" tag="T2" cls={"soft" + c} active={s.ctcss} onClick={() => pressKey("T2")} title="T2 – CTCSS 88,5 Hz" />
      <HKey label="SCAN" tag="S" cls={"soft" + c} active={s.scan} onClick={() => pressKey("S")} title="S – scan" />
      <HKey label="MENY" tag="M" cls={"soft" + c} active={s.menu !== null} onClick={() => pressKey("M")} title="M – meny" />
    </div>
  );
}
function NavKeys({ x, rub }: { x: Ctx; rub: boolean }) {
  const { s, pressKey } = x; const c = rub ? "rub" : "";
  return (
    <div className="navs a-nav">
      <HKey label="▼" tag="Pd" cls={c} onClick={() => pressKey("Pd")} title="Pd – kanal ner" />
      <HKey label="▲" tag="Pu" cls={c} onClick={() => pressKey("Pu")} title="Pu – kanal upp" />
      <HKey label="SPÄRR" tag="Sw" cls={c} active={s.sq} onClick={() => pressKey("Sw")} title="Sw – brusspärr öppen/stängd" />
      <HKey label="ANROP" tag="Al" cls={c} onClick={() => pressKey("Al")} title="Al – skicka anrop (5-ton/DTMF)" />
      <HKey label={s.lock ? "LÅST" : "LÅS"} tag="X" cls={c} active={s.lock} onClick={() => pressKey("X")} title="X – tangentlås" />
    </div>
  );
}
function Leds({ s }: { s: S }) {
  const tx = isTx(s); const rx = isRx(s);
  return (
    <div className="leds">
      <span className="ledbox"><i className={"led g" + (s.on ? " on" : "")} />PÅ</span>
      <span className="ledbox"><i className={"led g" + (rx ? " on" : "")} />RX</span>
      <span className="ledbox"><i className={"led r" + (tx ? " on" : "")} />TX</span>
    </div>
  );
}

/* Handjagarens ↵* är en delad tangent: kort tryck = "*", långt tryck (håll ≥ 600 ms) = Enter */
function HjEnterStar({ x }: { x: Ctx }) {
  const down = useRef(0);
  const held = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = () => { if (timer.current !== null) { clearTimeout(timer.current); timer.current = null; } };
  const label = "Enter / * – kort tryck skriver *, håll ned minst 0,6 s för Enter";
  return (
    <button className={"hk2 bl" + (held.current ? " on" : "")} title={label} aria-label="Enter / * – kort tryck = * (Enter om meny eller inmatning är öppen), håll ned = Enter" style={{ touchAction: "none", userSelect: "none" }}
      onPointerDown={() => { down.current = Date.now(); held.current = false; clear(); timer.current = setTimeout(() => { held.current = true; }, 600); }}
      onPointerUp={() => { clear(); if (down.current === 0) return; const long = down.current > 0 && Date.now() - down.current >= 600; down.current = 0; x.pressKey(long ? "Ent" : "HStar"); }}
      onPointerLeave={() => { clear(); down.current = 0; }}
      onPointerCancel={() => { clear(); down.current = 0; }}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); x.pressKey(e.shiftKey ? "Ent" : "HStar"); } }}
      onContextMenu={(e: SyntheticEvent) => e.preventDefault()}>
      <MIcon k="enter" /><small>*</small>
    </button>
  );
}

/* ───────── Handjagare ───────── */
function HandView({ x }: { x: Ctx }) {
  const { s, act, pressKey } = x;
  const tx = isTx(s); const rx = isRx(s);
  const key = (label: JSX.Element | string, sub: string, cls: string, onClick: () => void, title: string, on?: boolean) => (
    <button className={"hk2 " + cls + (on ? " on" : "")} onClick={onClick} title={title} aria-label={title}>
      <span>{label}</span>{sub ? <small>{sub}</small> : null}
    </button>
  );
  return (
    <div className="hj">
      <div className="hjbody">
        <button className={"sideptt" + (tx ? " tx" : "")} aria-label="Sänd (PTT) på vänster sida – håll nedtryckt eller Mellanslag" style={{ touchAction: "none" }} {...holdProps(x)}>
          <span>{tx ? "SÄNDER" : "SÄND · PTT"}</span>
        </button>
        <div className="hjtop">
          <div className="hjknobwrap">
            <div className="hjknob" role="slider" tabIndex={0} aria-label="Volym – klicka höger/vänster halva, mushjul byter kanal" aria-valuemin={0} aria-valuemax={15} aria-valuenow={s.vol}
              onClick={(e: MouseEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); act({ type: "vol", v: s.vol + (e.clientX > r.left + r.width / 2 ? 1 : -1) }); }}
              onWheel={(e) => { act({ type: "chStep", d: e.deltaY < 0 ? 1 : -1, ts: Date.now() }); }}
              onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowRight") act({ type: "vol", v: s.vol + 1 }); if (e.key === "ArrowDown" || e.key === "ArrowLeft") act({ type: "vol", v: s.vol - 1 }); }} />
            <i className={"hjlled" + (tx ? " tx" : rx ? " rx" : s.on ? " idle" : "")} aria-label={tx ? "Sänder" : rx ? "Tar emot" : "Status"} />
          </div>
          <div className="hjtb">
            <button className={s.on ? "on" : ""} onClick={() => pressKey("On")} title="På/av">PÅ/AV</button>
            <button className={s.menu !== null ? "on" : ""} onClick={() => pressKey("M")} title="M – meny">M</button>
            <button className={s.scan ? "on" : ""} onClick={() => pressKey("S")} title="S – scan">S</button>
          </div>
          <div className="ant" aria-hidden="true"><span className="rod" /><span className="bnc" /></div>
        </div>
        <div className="hjfront">
          <div className="hjbrand">
            <span className="bemb"><Image src={EMBLEM} alt="Radioverkets emblem" width="100%" ratio="1400/1400" /></span>
            <span className="bword">Radioverket</span>
          </div>
          <MobLcd s={s} />
          <div className="hkeys">
            {key("↑", "A", "bl", () => pressKey("Pu"), "Upp / A – kanal upp")}
            {key("↓", "B", "bl", () => pressKey("Pd"), "Ner / B – kanal ner")}
            {key("←", "C", "bl", () => pressKey("Sq"), "Vänster / C – brusspärr", s.sq)}
            {key("→", "D", "bl", () => pressKey("X"), "Höger / D – tangentlås", s.lock)}
            {key("1", "", "tq", () => pressKey("1"), "Tangent 1")}
            {key("2", "", "tq", () => pressKey("2"), "Tangent 2")}
            {key("3", "", "tq", () => pressKey("3"), "Tangent 3")}
            <button className={"hk2 bl" + (s.sq ? " on" : "")} onClick={() => pressKey("Hs")} title="Högtalare / # – brusspärr (under sändning: DTMF #)" aria-label="Högtalare"><MIcon k="spk" /><small>#</small></button>
            {key("4", "", "tq", () => pressKey("4"), "Tangent 4")}
            {key("5", "", "tq", () => pressKey("5"), "Tangent 5")}
            {key("6", "", "tq", () => pressKey("6"), "Tangent 6")}
            <HjEnterStar x={x} />
            {key("7", "", "tq", () => pressKey("7"), "Tangent 7")}
            {key("8", "", "tq", () => pressKey("8"), "Tangent 8")}
            {key("9", "", "tq", () => pressKey("9"), "Tangent 9")}
            {key("0", "", "tq", () => pressKey("0"), "Tangent 0")}
          </div>
          <div className="hjbot">
            <span className="micdot" aria-hidden="true" />
            <span className="slots" aria-hidden="true"><i /><i /><i /></span>
          </div>
        </div>
      </div>
      <div className="hjhint">Sänd: håll <b>SÄND · PTT</b> på vänster sida eller <b>Mellanslag</b> · skriv kanalnummer + <b>↵</b> · M = meny (rensar inmatning) · ratten: klick = volym, mushjul = kanal</div>
    </div>
  );
}

/* ───────── Mobilstation (efter foto av C52 Aurora bilradiofront) ───────── */
function MIcon(p: { k: "scan" | "spk" | "horn" | "car" | "hand" | "power" | "enter" }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (p.k === "spk" || p.k === "horn") return (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" /><path d="M15 9c1.2 1 1.2 5 0 6M18 6.5c2.4 2.4 2.4 8.6 0 11" {...s} /></svg>
  );
  if (p.k === "scan") return (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5M20 12a8 8 0 0 1-14 5" {...s} /><path d="M18 3v4h-4M6 21v-4h4" {...s} /></svg>
  );
  if (p.k === "car") return (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15l2-6h12l2 6v4h-2v-2H6v2H4z" fill="currentColor" /><circle cx="8" cy="16.5" r="1.2" fill="#b4ee00" /><circle cx="16" cy="16.5" r="1.2" fill="#b4ee00" /></svg>
  );
  if (p.k === "hand") return (
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="8" height="18" rx="2" fill="currentColor" /><path d="M12 1v2" {...s} /><rect x="10" y="6" width="4" height="4" fill="#b4ee00" /></svg>
  );
  if (p.k === "power") return (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v8" {...s} strokeWidth={2.6} /><path d="M7 6.5a7 7 0 1 0 10 0" {...s} strokeWidth={2.6} /></svg>
  );
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6v6a3 3 0 0 1-3 3H6" {...s} strokeWidth={2.6} /><path d="M9 11l-4 4 4 4" {...s} strokeWidth={2.6} /></svg>
  );
}

function MobLcd({ s }: { s: S }) {
  const c = CHANNELS[s.ch]; const tx = isTx(s); const rx = isRx(s);
  const shown = c.g === "RP" ? c.rx : c.mhz;
  const w = effPw(s);
  let info = c.short + (c.g === "RP" ? " · UTANFÖR 68–88" : "");
  if (s.egg > 0) info = s.eggMsg;
  else if (s.star > 0) info = "*" + s.star;
  else if (s.menu !== null) info = "MENY " + (s.menu + 1) + "/" + MENU.length + " " + MENU[s.menu] + ": " + menuVal(s);
  else if (s.lock) info = "TANGENTLÅS";
  else if (tx) info = "SÄNDER " + (s.callLeft > 0 && !s.ptt ? s.callSeq : fmtTimer(s.txMs));
  else if (s.dial) info = (s.dial.length <= 2 ? "KAN " : "ANROP ") + s.dial + "_";
  else if (rx && s.inc) info = "RX " + s.inc.who.toUpperCase();
  const bars: JSX.Element[] = [];
  for (let i = 1; i <= 8; i++) bars.push(<i key={i} className={i / 8 <= s.lvl + 0.001 ? "on" : ""} style={{ height: (3 + i * 1.6) + "px" }} />);
  return (
    <div className={"mlcd" + (s.on ? " lit" : "")} aria-live="polite" aria-label={s.on ? "Display: kanal " + c.code + " " + fmtMhz(shown) + " MHz. " + info : "Display av"}>
      <div className="mlcd-in" style={{ opacity: s.on ? 1 : 0 }}>
        <div className="mlcd-top">
          <b className={w === 25 ? "" : "dim"}>H</b>
          <span className={"ic" + (s.scan ? " blink" : "")}><MIcon k="scan" /></span>
          <span className={"ic" + (rx || s.sq ? "" : " dim")}><MIcon k="spk" /></span>
          <span className={"ic" + (s.callLeft > 0 ? "" : " dim")}><MIcon k="horn" /></span>
          <span className="st">{tx ? "TX" : rx ? "RX" : ""}{s.ctcss ? " CT" : ""}{s.lock ? " LÅS" : ""}</span>
          <span className="bars">{bars}</span>
        </div>
        <div className="mlcd-mid">
          <span className="mcode"><u>{c.code}</u></span>
          <span className="mfreq">{fmtMhz(shown)}</span>
        </div>
        <div className="mlcd-info">{info}</div>
        <div className="mlcd-bot">
          <span className={"mb" + (s.dial !== "" && s.dial.length <= 2 ? " on" : "")}>KAN</span>
          <span className={"mb" + (s.scan ? " on" : "")}>SCAN</span>
          <span className="mb hml"><i className={w === 25 ? "on" : ""}>H</i><i className={w === 5 ? "on" : ""}>M</i><i className={w === 1 ? "on" : ""}>L</i></span>
          <span className="sp" />
          <span className={"ic" + (s.on ? "" : " dim")}><MIcon k="car" /></span>
          <span className={"ic" + (s.on ? "" : " dim")}><MIcon k="hand" /></span>
        </div>
      </div>
    </div>
  );
}

function MobilView({ x }: { x: Ctx }) {
  const { s, act, pressKey } = x;
  const tx = isTx(s); const rx = isRx(s);
  const pk = (k: string, label: string, cls: string, title: string) => (
    <button key={k + cls} className={"mk " + cls} onClick={() => pressKey(k)} title={title} aria-label={title}>{label}</button>
  );
  const deg = -135 + (s.vol / 15) * 270;
  return (
    <div className={"mob2" + (s.on ? "" : " offp")}>
      <div className="rig">
        <div className="fins" aria-hidden="true" />
        <div className="face">
          <div className="side">
            <div className="clip" aria-hidden="true"><i /><i /></div>
            <div className="jack" aria-hidden="true"><i /></div>
          </div>
          <div className="disp">
            <div className="brand">
              <span className="bemb"><Image src={EMBLEM} alt="Radioverkets emblem" width="100%" ratio="1400/1400" /></span>
              <span className="bword">Radioverket</span>
              <span className="bmodel">C52 AURORA</span>
            </div>
            <MobLcd s={s} />
            <div className="abcd">
              <button className="ov" onClick={() => pressKey("T1")} title="A – uteffekt">A</button>
              <button className={"ov" + (s.ctcss ? " on" : "")} onClick={() => pressKey("T2")} title="B – CTCSS 88,5 Hz">B</button>
              <button className={"ov" + (s.sq ? " on" : "")} onClick={() => pressKey("Sq")} title="C – brusspärr">C</button>
              <button className={"ov" + (s.lock ? " on" : "")} onClick={() => pressKey("X")} title="D – tangentlås">D</button>
            </div>
          </div>
          <div className="keys">
            {pk("1", "1", "tq", "Tangent 1")}{pk("2", "2", "tq", "Tangent 2")}{pk("3", "3", "tq", "Tangent 3")}
            <button className={"mk bl" + (s.menu !== null ? " on" : "")} onClick={() => pressKey("M")} title="M – meny">M</button>
            {pk("4", "4", "tq", "Tangent 4")}{pk("5", "5", "tq", "Tangent 5")}{pk("6", "6", "tq", "Tangent 6")}
            <button className={"mk bl" + (s.scan ? " on" : "")} onClick={() => pressKey("S")} title="S – scan">S</button>
            {pk("7", "7", "tq", "Tangent 7")}{pk("8", "8", "tq", "Tangent 8")}{pk("9", "9", "tq", "Tangent 9")}
            <button className={"mk bl" + (s.sq ? " on" : "")} onClick={() => pressKey("Sw")} title="Högtalare – brusspärr öppen/stängd" aria-label="Högtalare – brusspärr"><MIcon k="spk" /></button>
            {pk("Star", "*", "bl", "Tangent *")}{pk("0", "0", "tq", "Tangent 0")}{pk("F", "#", "bl", "Tangent #")}
            <button className="mk bl" onClick={() => pressKey("Ent")} title="Enter – välj kanalnummer (1–2 siffror), skicka anrop (3+ siffror) eller bekräfta i menyn" aria-label="Enter"><MIcon k="enter" /></button>
          </div>
          <div className="rstrip">
            <button className={"pwrb" + (s.on ? " on" : "")} onClick={() => pressKey("On")} title="På/av" aria-label="På/av"><MIcon k="power" /></button>
            <div className={"sled" + (tx ? " tx" : rx ? " rx" : s.on ? " idle" : "")} aria-label={tx ? "Sänder" : rx ? "Tar emot" : "Status"} />
            <div className="vknob" role="slider" tabIndex={0} aria-label="Volym eller kanal" aria-valuemin={0} aria-valuemax={15} aria-valuenow={s.vol}
              onClick={(e: MouseEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); act({ type: "vol", v: s.vol + (e.clientX > r.left + r.width / 2 ? 1 : -1) }); }}
              onWheel={(e) => { act({ type: "chStep", d: e.deltaY < 0 ? 1 : -1, ts: Date.now() }); }}
              onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowRight") act({ type: "vol", v: s.vol + 1 }); if (e.key === "ArrowDown" || e.key === "ArrowLeft") act({ type: "vol", v: s.vol - 1 }); }}>
              <span className="vptr" style={{ transform: "rotate(" + deg + "deg)" }} />
            </div>
            <span className="vlab">VOL {s.vol}</span>
            <button className="warnb" onClick={() => pressKey("Al")} title="Larm/anrop – skicka inknappat 5-ton/DTMF-anrop" aria-label="Larm eller anrop"><span>△</span></button>
          </div>
        </div>
      </div>
      <div className="fmrow">
        <div className="fmwrap">
          <svg className="fmcord" viewBox="0 0 70 44" aria-hidden="true">
            <path d="M8 0 C 8 30, 22 36, 70 34" fill="none" stroke="#070707" strokeWidth="6" strokeLinecap="round" />
            <path d="M8 0 C 8 30, 22 36, 70 34" fill="none" stroke="#3a3c40" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <div className={"fist" + (tx ? " tx" : "")}>
            <div className="fistspk" aria-hidden="true" />
            <button className={"fistptt" + (tx ? " tx" : "")} aria-label="Sänd (PTT) på handmikrofonen – håll nedtryckt eller Mellanslag" style={{ touchAction: "none" }} {...holdProps(x)}>
              <span>{tx ? "SÄNDER" : "SÄND"}</span><small>PTT</small>
            </button>
            <div className="fistmic" aria-hidden="true" />
          </div>
        </div>
        <div className="mhint">Handmikrofon i uttaget till vänster · håll <b>SÄND</b> eller <b>Mellanslag</b> · skriv kanalnummer + <b>↵</b> (3+ siffror = anrop) · M = meny · ratten: klick = volym, mushjul = kanal</div>
      </div>
    </div>
  );
}

/* ───────── Radioverket (modern) ───────── */
function Tile(p: { label: string; value: string; on: boolean; onClick: () => void; disabled?: boolean; hint?: string }) {
  return (
    <button className={"tile" + (p.on ? " on" : "")} onClick={p.onClick} disabled={p.disabled} title={p.hint}>
      <span className="td" /><span className="tl">{p.label}</span><span className="tv">{p.value}</span>
    </button>
  );
}
type Tab = "kan" | "snabb" | "anrop" | "logg";
const TABS: { id: Tab; label: string }[] = [{ id: "kan", label: "Kanaler" }, { id: "snabb", label: "Snabbval" }, { id: "anrop", label: "Anrop" }, { id: "logg", label: "Logg" }];
const TONEKEYS = ["1", "2", "3", "A", "4", "5", "6", "B", "7", "8", "9", "C", "*", "0", "#", "D"];

function RvView({ x, q, setQ, grp, setGrp, pttMode, setPttMode, tonePanel, setTonePanel }: {
  x: Ctx; q: string; setQ: (v: string) => void; grp: "alla" | Grp; setGrp: (g: "alla" | Grp) => void;
  pttMode: "hold" | "toggle"; setPttMode: (m: "hold" | "toggle") => void; tonePanel: boolean; setTonePanel: (v: boolean) => void;
}) {
  const [tab, setTab] = useState<Tab>("kan");
  const { s, act, pttPress } = x;
  const c = CHANNELS[s.ch]; const tx = isTx(s); const rx = isRx(s); const w = effPw(s);
  const dis = !s.on; const dlock = !s.on || s.lock;
  const ql = q.trim().toLowerCase();
  const list = CHANNELS.map((ch, i) => ({ ch, i })).filter(({ ch }) => (grp === "alla" || ch.g === grp) && (ql === "" || (ch.name + " " + ch.code + " " + fmtMhz(ch.mhz) + " " + fmtMhz(ch.rx) + " " + (ch.note || "")).toLowerCase().indexOf(ql) >= 0));
  const status = !s.on ? "RADION AV" : tx ? (s.callLeft > 0 && !s.ptt ? "SÄNDER ANROP " + s.callSeq : "SÄNDER · " + fmtTimer(s.txMs)) : rx && s.inc ? "MOTTAGER · " + s.inc.who.toUpperCase() : s.scan ? "SÖKER…" : s.sq ? "SPÄRR ÖPPEN · BRUS" : "KANALEN LEDIG";
  const heroCls = "hero" + (!s.on ? " off" : tx ? " tx" : rx ? " rx" : "");
  const noteGrp: Grp = grp === "alla" ? c.g : grp;
  const sh = (t: Tab) => (tab === t ? " show" : "");
  const toneKey = (k: string) => (
    <button key={k} className="tk" disabled={dlock || !digitOk(s.tone, s.dial, k)} onClick={() => x.pressKey(k === "*" ? "E" : k === "#" ? "F" : k)}>{k}</button>
  );
  const hold = holdProps(x);
  const pttHandlers = pttMode === "hold" ? hold : { onPointerDown: () => pttPress(true), onContextMenu: hold.onContextMenu };
  const modeSeg = (
    <div className="seg2">
      <button className={pttMode === "hold" ? "on" : ""} onClick={() => setPttMode("hold")}>Håll</button>
      <button className={pttMode === "toggle" ? "on" : ""} onClick={() => setPttMode("toggle")}>Lås på</button>
    </div>
  );
  return (
    <div className="modern">
      <div className={heroCls}>
        <div className="hl">
          <div className="hcode">{c.code}</div>
          <div style={{ minWidth: 0 }}>
            <div className="hname">{c.name}</div>
            <div className="hfreq">{c.g === "RP" ? fmtMhz(c.rx) : fmtMhz(c.mhz)} <small>MHz{c.g === "RP" ? " · RX ut · TX in " + fmtMhz(c.mhz) : c.dup ? " · RX " + fmtMhz(c.rx) + " · duplex" : " · simplex"}</small></div>
          </div>
        </div>
        <div className="hr">
          <div className="hstat">{status}</div>
          <Vu lvl={s.lvl} peak={s.peak} seg={36} h={26} />
          <div className="chips">
            <span className={"chip" + (tx ? " tx" : "")}>TX</span>
            <span className={"chip" + (rx ? " rx" : "")}>RX</span>
            <span className={"chip" + (s.scan ? " on" : "")}>SCAN</span>
            <span className={"chip" + (s.ctcss ? " on" : "")}>CTCSS 88,5 Hz</span>
            <span className={"chip" + (s.on ? " on" : "")}>{w} W</span>
            {s.lock ? <span className="chip warn">TANGENTLÅS</span> : null}
            {c.g === "MA" ? <span className="chip warn">KRÄVER C54-HÅRDVARA</span> : null}
            {c.g === "RP" ? <span className="chip warn">UTANFÖR 68–88 MHz</span> : null}
            {c.g === "AM" ? <span className="chip warn">PTS-TILLSTÅND</span> : null}
          </div>
        </div>
      </div>

      <div className={"netstrip pn" + sh("logg")}>
        <div className="nt"><i className="nd ok" /><b>Raspberry Pi</b><span>simulerad · uppkopplad</span></div>
        <div className="nt"><i className={"nd" + (s.on ? " ok" : "")} /><b>Comline (USB)</b><span>{s.on ? "simulerad · radion svarar" : "radion är avstängd"}</span></div>
        <div className="nt"><i className="nd ok" /><b>WebRTC-ljud</b><span>{s.lat} ms · simulerat</span></div>
        <div className="nt"><i className="nd ok" /><b>Säker tunnel</b><span>simulerad</span></div>
      </div>

      <div className="mg">
        <div className="col">
          <div className="card pttc">
            <div className="ct">Sänd</div>
            <button className={"bigptt" + (tx ? " tx" : "")} disabled={dis} aria-label="Sänd (PTT)" style={{ touchAction: "none" }} {...pttHandlers}>
              <span className="bp1">{tx ? "SÄNDER" : "SÄND"}</span>
              <span className="bp2">{tx ? fmtTimer(s.txMs) : pttMode === "hold" ? "Håll nedtryckt · eller håll Mellanslag" : "Tryck för att sända · tryck igen för att sluta"}</span>
            </button>
            <div className="row hm" style={{ marginTop: 12 }}><span className="lbl">Sändläge</span>{modeSeg}</div>
          </div>

          <div className={"card pn" + sh("snabb")}>
            <div className="ct">Snabbval</div>
            <div className="tiles">
              <Tile label="Scan" value={s.scan ? "PÅ" : "AV"} on={s.scan} disabled={dlock} onClick={() => act({ type: "scan", ts: Date.now() })} />
              <Tile label="Brusspärr" value={s.sq ? "ÖPPEN" : "STÄNGD"} on={s.sq} disabled={dlock} onClick={() => act({ type: "sq", ts: Date.now() })} />
              <Tile label="Uteffekt" value={w + " W"} on={true} disabled={dlock} hint="Växlar mellan 1, 5 och 25 W (kanalen begränsar)" onClick={() => act({ type: "pw", ts: Date.now() })} />
              <Tile label="CTCSS 88,5 Hz" value={s.ctcss ? "PÅ" : "AV"} on={s.ctcss} disabled={dlock} onClick={() => act({ type: "ctcss", ts: Date.now() })} />
              <Tile label="5-ton / DTMF" value={tonePanel ? "PANEL VISAS" : "PANEL DOLD"} on={tonePanel} onClick={() => setTonePanel(!tonePanel)} />
              <Tile label="Tangentlås" value={s.lock ? "PÅ" : "AV"} on={s.lock} disabled={dis} onClick={() => act({ type: "lock", ts: Date.now() })} />
              <Tile label="1750 Hz" value="TONSTÖT" on={false} disabled={dlock} hint="Tonstöt för att öppna repeater" onClick={() => act({ type: "toneburst", ts: Date.now() })} />
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <span className="lbl">Uteffekt</span>
              <div className="seg2">
                {([1, 5, 25] as Pw[]).map((v) => (
                  <button key={v} className={w === v ? "on" : ""} disabled={dlock || v > c.w} title={v > c.w ? "Kanalen begränsar till " + c.w + " W" : undefined} onClick={() => act({ type: "pw", w: v, ts: Date.now() })}>{v} W</button>
                ))}
              </div>
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <span className="lbl">Volym</span>
              <input className="rng" type="range" min={0} max={15} value={s.vol} disabled={dlock} aria-label="Volym" onChange={(e: ChangeEvent<HTMLInputElement>) => act({ type: "vol", v: Number(e.target.value) })} />
              <b className="vnum">{s.vol}</b>
            </div>
            <div className="row dm" style={{ marginTop: 12 }}><span className="lbl">Sändläge</span>{modeSeg}</div>
            {s.lock ? <div className="note">Tangentlåset är på – kanal, volym och snabbval är låsta. Sändknappen fungerar som vanligt.</div> : null}
          </div>
        </div>

        <div className="col">
          <div className={"card pn kanc" + sh("kan")}>
            <div className="ct">Kanalbank <span className="sm">· simulatorns exempelbank</span></div>
            <input className="srch" type="text" placeholder="Sök kanal, benämning eller frekvens…" value={q} aria-label="Sök kanal" onChange={(e: ChangeEvent<HTMLInputElement>) => setQ(e.target.value)} />
            <div className="gchips">
              {GROUPS.map((g) => (<button key={g.id} className={"gc" + (grp === g.id ? " on" : "")} onClick={() => setGrp(g.id)}>{g.label}</button>))}
            </div>
            <div className={"gnote" + (noteGrp === "MA" || noteGrp === "AM" ? " warn" : "")}>{GNOTE[noteGrp]}</div>
            <div className="clist">
              {list.map(({ ch, i }) => {
                const a1 = i === s.ch; const busy = a1 && rx;
                return (
                  <button key={ch.code + i} className={"ci" + (a1 ? " active" : "") + (busy ? " busy" : "")} disabled={dlock} onClick={() => act({ type: "ch", i, ts: Date.now() })}>
                    <span className="cc">{ch.code}</span>
                    <span className="cn"><b>{ch.name}</b><em>{freqTxt(ch)}{ch.note ? " · " + ch.note : ""}</em></span>
                    <span className="cw">{ch.w} W</span>
                    <span className="cs">{a1 ? (tx ? "SÄNDER" : rx ? "RX" : s.scan ? "SCAN" : "VALD") : ""}</span>
                  </button>
                );
              })}
              {list.length === 0 ? <div className="note">Inga kanaler matchar sökningen.</div> : null}
            </div>
          </div>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (<button key={t.id} role="tab" aria-selected={tab === t.id} className={"tb" + (tab === t.id ? " on" : "")} onClick={() => setTab(t.id)}>{t.label}</button>))}
      </div>

      <div className="mg bt">
        <div className={"card pn" + sh("anrop") + (tonePanel ? "" : " dhide")}>
          <div className="ct">Anrop · {s.tone}</div>
          <div className="row tonehead">
            <div className="seg2">
              <button className={s.tone === "5-ton" ? "on" : ""} disabled={dlock} onClick={() => act({ type: "tone", m: "5-ton", ts: Date.now() })}>CCIR 5-ton</button>
              <button className={s.tone === "DTMF" ? "on" : ""} disabled={dlock} onClick={() => act({ type: "tone", m: "DTMF", ts: Date.now() })}>DTMF</button>
            </div>
            <div className="dialbox">{s.dial === "" ? <span style={{ opacity: 0.45, letterSpacing: 0, fontSize: 14 }}>{s.tone === "5-ton" ? "Upp till 5 siffror" : "DTMF-tecken"}</span> : s.dial}</div>
          </div>
          <div className="tgrid">{TONEKEYS.map(toneKey)}</div>
          <div className="row" style={{ marginTop: 8, gap: 8 }}>
            <button className="btn ghost" disabled={dlock} onClick={() => act({ type: "dialBack" })}>⌫</button>
            <button className="btn ghost" disabled={dlock} onClick={() => act({ type: "dialClear" })}>Rensa</button>
            <button className="btn solid" disabled={dlock || s.dial === "" || s.callLeft > 0} onClick={() => x.pressKey("Al")}>Skicka anrop</button>
          </div>
        </div>
        <div className={"card pn" + sh("logg")}>
          <div className="ct">Aktivitetslogg</div>
          <div className="log" role="log" aria-live="polite">
            {s.log.map((e) => (<div key={e.id} className={"le " + e.k}><time>{e.t}</time><i /><span>{e.m}</span></div>))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────── Stilar ───────── */
const CSS = [
  "@import url('https://fonts.googleapis.com/css2?family=Barlow:ital,wght@0,400;0,500;0,600;0,700;1,700;1,800&family=Barlow+Condensed:ital,wght@0,600;0,700;1,700&display=swap');",
  ".rv *{box-sizing:border-box}",
  ".rv button{font-family:inherit;cursor:pointer}",
  ".rv button:disabled{cursor:not-allowed}",
  ".rv button:focus-visible,.rv .knob:focus-visible,.rv input:focus-visible{outline:3px solid #FFD100;outline-offset:2px}",
  ".rv{border-radius:14px;overflow:hidden;min-height:640px;transition:background .3s}",
  ".rv.o{background:radial-gradient(1200px 500px at 50% 0%,#1d2a3d 0%,#0e1219 70%)}",
  ".rv.m{background:#F4F1E8}",
  ".head{display:flex;align-items:center;gap:16px;flex-wrap:wrap;background:#0B1F3A;padding:10px 18px;border-bottom:4px solid #FFD100;position:relative}",
  ".head:after{content:'';position:absolute;left:0;right:0;bottom:-8px;height:4px;background:#E8731C;z-index:2}",
  ".lg{width:210px;flex:0 0 210px}",
  ".badge{display:inline-flex;align-items:center;gap:8px;border:2px solid #E8731C;color:#E8731C;font-weight:700;letter-spacing:.14em;font-size:13px;padding:6px 12px;border-radius:6px;background:rgba(232,115,28,.1)}",
  ".badge .dot{width:9px;height:9px;border-radius:50%;background:#E8731C;animation:rvp 1.6s ease-in-out infinite}",
  "@keyframes rvp{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.7)}}",
  "@keyframes rvb{0%,100%{opacity:1}50%{opacity:.25}}",
  ".toggle{position:relative;display:grid;grid-template-columns:repeat(3,1fr);align-items:center;min-width:500px;height:54px;border-radius:999px;border:3px solid #FFD100;background:#10294a;padding:0;overflow:hidden;color:#F4F1E8}",
  ".toggle .thumb{position:absolute;top:3px;bottom:3px;left:3px;width:calc(33.333% - 2px);border-radius:999px;background:#FFD100;transition:transform .28s cubic-bezier(.3,.9,.3,1);box-shadow:0 2px 8px rgba(0,0,0,.4)}",
  ".toggle .opt{position:relative;z-index:1;font-weight:800;font-size:16px;letter-spacing:.1em;text-align:center;transition:color .2s}",
  ".toggle .opt.on{color:#0B1F3A}",
  ".toggle:hover{box-shadow:0 0 0 4px rgba(255,209,0,.25)}",
  ".tools{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:16px 18px 6px}",
  ".tbtn{border:2px solid #0069B4;background:#0069B4;color:#fff;font-weight:700;font-size:15px;padding:10px 16px;border-radius:10px;transition:transform .08s,background .15s}",
  ".tbtn:hover:not(:disabled){background:#0a7bd0}.tbtn:active:not(:disabled){transform:translateY(1px)}.tbtn:disabled{opacity:.45}",
  ".tbtn.q{background:transparent;color:inherit;border-color:currentColor;opacity:.85}",
  ".opchip{font-size:12px;font-weight:700;letter-spacing:.06em;padding:6px 10px;border-radius:999px;border:2px solid #FFD100;color:#FFD100;white-space:nowrap}",
  ".m .opchip{color:#0B1F3A;background:#FFD100}",
  ".hint{font-size:14px;opacity:.8}",
  ".sh{display:none}",
  ".o .tools{color:#d9dde3}.m .tools{color:#0B1F3A}",
  /* gemensamt: kontrollenhet */
  ".orig,.mob{padding:14px 18px 26px}",
  ".unit{position:relative;max-width:1060px;margin:10px auto 0;border-radius:24px;padding:18px 22px 16px;background:linear-gradient(180deg,#3a3d44 0%,#2a2c31 35%,#1e2024 100%);border:1px solid #0a0b0d;box-shadow:inset 0 2px 0 #55595f,inset 0 -4px 0 #0f1012,0 24px 50px rgba(0,0,0,.6)}",
  ".screw{position:absolute;width:11px;height:11px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#8a8e95,#3b3d42);box-shadow:inset 0 0 0 1px #111}",
  ".plate{display:flex;align-items:center;gap:14px;padding:8px 14px;border-radius:12px;background:linear-gradient(180deg,#14171c,#0d0f13);box-shadow:inset 0 1px 6px #000,0 1px 0 #4d5158;margin:0 14px}",
  ".pe{width:54px;flex:0 0 54px}",
  ".word{display:flex;flex-direction:column;line-height:1;min-width:0}",
  ".w1{font-family:'Barlow Condensed','Barlow',sans-serif;font-style:italic;font-weight:700;font-size:34px;color:#F4F1E8;letter-spacing:.01em}",
  ".w2{font-size:11px;font-weight:700;letter-spacing:.22em;color:#FFD100;margin-top:4px;white-space:nowrap}",
  ".leds{margin-left:auto;display:flex;gap:14px}",
  ".ledbox{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:700;letter-spacing:.1em;color:#9aa0a8}",
  ".led{width:11px;height:11px;border-radius:50%;background:#26292e;box-shadow:inset 0 1px 2px #000;display:inline-block}",
  ".led.g.on{background:#3be58a;box-shadow:0 0 9px #3be58a}.led.r.on{background:#ff4036;box-shadow:0 0 11px #ff4036}",
  ".main{display:grid;grid-template-columns:140px minmax(0,1fr) 236px;gap:20px;margin-top:16px}",
  ".left{display:flex;flex-direction:column;align-items:center;gap:16px}",
  ".center{display:flex;flex-direction:column;gap:12px;min-width:0}",
  ".right{display:flex;flex-direction:column;gap:14px}",
  ".hk{position:relative;border:0;color:#e8eaed;background:linear-gradient(180deg,#505359,#383a3f);border-radius:10px;height:48px;font-size:17px;font-weight:700;box-shadow:0 4px 0 #141518,0 6px 8px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.2);transition:transform .05s,box-shadow .05s,filter .15s;padding:0 4px}",
  ".hk:hover{filter:brightness(1.12)}",
  ".hk:active{transform:translateY(4px);box-shadow:0 0 0 #141518,inset 0 3px 6px rgba(0,0,0,.55)}",
  ".hk .tag{position:absolute;top:3px;left:6px;font-size:9px;font-weight:700;color:#FFD100;opacity:.65;letter-spacing:.04em}",
  ".hk.act{box-shadow:0 4px 0 #141518,0 0 0 2px #FFD100,0 0 14px rgba(255,209,0,.35),inset 0 1px 0 rgba(255,255,255,.2);color:#FFD100}",
  ".hk.dim{opacity:.35}",
  ".hk.soft{height:38px;font-size:12px;letter-spacing:.09em;background:linear-gradient(180deg,#43464c,#2e3035)}.hk.soft .tag{top:2px}",
  ".hk.num{height:50px;font-size:21px}",
  ".hk.mini{height:30px;width:34px;font-size:18px;border-radius:8px}",
  ".hk.pwr{width:92px;height:44px;font-size:13px;letter-spacing:.12em;color:#ffb3a8}.hk.pwr.lit{color:#7bf0b0}",
  ".softs{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:0 6px}",
  ".navs{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;padding:0 6px}",
  ".navs .hk{font-size:13px;letter-spacing:.06em;height:44px}",
  ".pad{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}",
  ".hk.ptt{height:96px;font-size:26px;letter-spacing:.14em;background:linear-gradient(180deg,#f0842f,#b44d0a);color:#fff;box-shadow:0 5px 0 #5a2504,0 8px 10px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.35);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;user-select:none;-webkit-user-select:none}",
  ".hk.ptt .sub{font-size:10px;letter-spacing:.08em;font-weight:600;opacity:.9}",
  ".hk.ptt.tx,.hk.ptt:active{background:linear-gradient(180deg,#ff5a4d,#c4170c);transform:translateY(5px);box-shadow:0 0 0 #5a0b05,0 0 28px rgba(255,64,54,.65),inset 0 3px 8px rgba(0,0,0,.4)}",
  ".foot{margin-top:14px;font-size:11px;color:#8d939c;text-align:center;letter-spacing:.03em}",
  ".knobwrap{display:flex;flex-direction:column;align-items:center;gap:8px}",
  ".knob{position:relative;width:104px;height:104px;border-radius:50%;background:radial-gradient(circle at 50% 40%,#2a2c31,#141518);box-shadow:inset 0 2px 6px #000,0 1px 0 #54585e;cursor:pointer}",
  ".kt{position:absolute;left:50%;top:0;width:3px;height:9px;margin-left:-1.5px;border-radius:2px;background:#4c5058;transform-origin:50% 52px}.kt.on{background:#FFD100}",
  ".knob .cap{position:absolute;left:14px;top:14px;right:14px;bottom:14px;border-radius:50%;background:conic-gradient(from 0deg,#5a5e65,#2f3136,#5a5e65,#2f3136,#5a5e65);box-shadow:0 5px 10px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.25);transition:transform .2s}",
  ".knob .ptr{position:absolute;left:50%;top:5px;width:4px;height:16px;margin-left:-2px;border-radius:2px;background:#fff}",
  ".knobrow{display:flex;align-items:center;gap:8px}",
  ".vl{font-size:12px;font-weight:700;letter-spacing:.1em;color:#c3c8cf;min-width:52px;text-align:center}",
  /* LCD */
  ".lcd{position:relative;border-radius:10px;border:7px solid #08090b;background:#101a0f;box-shadow:inset 0 0 0 2px #000,inset 0 8px 18px rgba(0,0,0,.65),0 1px 0 #50545b;padding:10px 14px 12px;min-height:236px;transition:background .35s,box-shadow .35s;color:#1a2909;font-family:'Barlow Condensed','Barlow',sans-serif}",
  ".lcd.lit{background:linear-gradient(180deg,#bdd367,#a5bd50);box-shadow:inset 0 0 0 2px #000,inset 0 0 46px rgba(60,85,10,.38),0 0 34px rgba(170,205,60,.22)}",
  ".lcd.lit:after{content:'';position:absolute;inset:0;border-radius:3px;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.06) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(0,0,0,.05) 0 1px,transparent 1px 3px)}",
  ".lcd.ng{--lc:#52ff86;--lb:#04160a}.lcd.no{--lc:#ffa233;--lb:#190b01}",
  ".lcd.lit.night{color:var(--lc);background:radial-gradient(120% 120% at 50% 40%,var(--lb),#000);box-shadow:inset 0 0 0 2px #000,inset 0 0 40px rgba(0,0,0,.6),0 0 28px color-mix(in srgb,var(--lc) 26%,transparent)}",
  ".lcd.lit.night:after{background:repeating-linear-gradient(0deg,rgba(0,0,0,.28) 0 1px,transparent 1px 3px)}",
  ".night .lcd-top,.night .lcd-line{border-color:color-mix(in srgb,var(--lc) 40%,transparent)}",
  ".night .big{text-shadow:0 0 12px var(--lc)}",
  ".night .vs,.night .ss{background:color-mix(in srgb,var(--lc) 14%,transparent)}",
  ".night .vs.on,.night .ss.on{background:var(--lc);box-shadow:0 0 6px var(--lc)}",
  ".night .sym.tx{background:var(--lc);color:var(--lb)}",
  ".lcd-in{transition:opacity .3s}",
  ".lcd-top{display:flex;gap:7px;flex-wrap:wrap;align-items:center;border-bottom:2px solid rgba(26,41,9,.35);padding-bottom:6px;font-size:14px;font-weight:700;letter-spacing:.08em}",
  ".sym{opacity:.16}.sym.on{opacity:1}.sym.tx{background:#1a2909;color:#bdd367;padding:0 5px;border-radius:2px}",
  ".sym.blink{animation:rvb .7s steps(2,start) infinite}",
  ".lcd-mid{display:flex;align-items:center;gap:20px;padding:6px 0 2px}",
  ".big{font-size:clamp(60px,10vw,96px);font-weight:700;line-height:.95;letter-spacing:.02em;min-width:1.6em;text-shadow:1px 1px 0 rgba(255,255,255,.14)}",
  ".lcd-r{display:flex;flex-direction:column;gap:2px;min-width:0}",
  ".lcd-r .nm{font-size:30px;font-weight:700;letter-spacing:.06em;line-height:1;white-space:nowrap}",
  ".lcd-r .fq{font-size:36px;font-weight:700;letter-spacing:.03em;line-height:1.05;white-space:nowrap}.lcd-r .fq small{font-size:18px}",
  ".lcd-r .ex{font-size:13px;letter-spacing:.16em;opacity:.7;font-weight:600;white-space:nowrap}",
  ".lcd-line{font-size:20px;font-weight:700;letter-spacing:.08em;border-top:2px solid rgba(26,41,9,.35);border-bottom:2px solid rgba(26,41,9,.35);padding:3px 2px;margin:4px 0 6px;min-height:34px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".lcd-bars{display:flex;gap:18px;flex-wrap:wrap}",
  ".bar{display:flex;align-items:flex-end;gap:8px;font-size:13px;font-weight:700;letter-spacing:.1em}",
  ".vsw{display:flex;align-items:flex-end;gap:2px;height:20px}",
  ".vs{width:5px;background:rgba(26,41,9,.15);border-radius:1px}.vs.on{background:#1a2909}",
  ".ssw{display:flex;gap:2px;height:14px;align-items:flex-end}",
  ".ss{width:12px;height:100%;background:rgba(26,41,9,.15);border-radius:1px}.ss.on{background:#1a2909}",
  /* Mobilstation */
  ".mob{--bl:#52ff86}.mob.no{--bl:#ffa233}",
  ".dash{max-width:1120px;margin:6px auto 0;border-radius:22px;padding:26px 22px 22px;background:repeating-linear-gradient(45deg,#15171a 0 3px,#1b1d21 3px 6px);border:1px solid #000;box-shadow:inset 0 0 70px rgba(0,0,0,.75),0 20px 40px rgba(0,0,0,.5)}",
  ".yoke{display:flex;align-items:flex-start;justify-content:center;gap:14px}",
  ".mwrap{position:relative;flex:1;max-width:780px;padding:0 24px 26px}",
  ".arm{position:absolute;top:34px;bottom:8px;width:16px;background:linear-gradient(90deg,#6a6e75,#2b2d32);border-radius:5px;box-shadow:0 0 0 1px #000,inset 0 1px 0 rgba(255,255,255,.2)}.arm.l{left:2px}.arm.r{right:2px}",
  ".arm i{position:absolute;left:-7px;top:46%;width:30px;height:30px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#8d9199,#33353a 70%);box-shadow:0 0 0 1px #000,0 3px 5px rgba(0,0,0,.6)}",
  ".base{position:absolute;left:12px;right:12px;bottom:0;height:18px;background:linear-gradient(#52555c,#1f2024);border-radius:0 0 14px 14px;box-shadow:0 0 0 1px #000}",
  ".mhouse{position:relative;border-radius:16px 16px 34px 34px;background:linear-gradient(180deg,#303236,#18191c);border:2px solid #050506;box-shadow:inset 0 2px 0 #4a4d54,inset 0 -6px 14px #000,0 16px 30px rgba(0,0,0,.7);padding:14px 16px 18px;transform:perspective(1100px) rotateX(3deg);transform-origin:50% 100%;display:grid;gap:12px 16px;grid-template-columns:190px minmax(0,1fr) 140px;grid-template-areas:'plate plate plate' 'left lcd ctrl' 'left soft ctrl' 'left nav ctrl'}",
  ".a-plate{grid-area:plate;margin:0}.mleft{grid-area:left;display:flex;flex-direction:column;gap:12px}.a-lcd{grid-area:lcd}.a-soft{grid-area:soft}.a-nav{grid-area:nav}",
  ".a-ctrl{grid-area:ctrl;display:flex;flex-direction:column;align-items:center;gap:16px}",
  ".grille{flex:0 0 58px;border-radius:8px;background:repeating-linear-gradient(90deg,#050506 0 3px,#202226 3px 8px);box-shadow:inset 0 2px 6px #000,0 1px 0 #4d5158;display:flex;align-items:flex-end;justify-content:center}",
  ".grille span{font-size:9px;font-weight:700;letter-spacing:.2em;color:#8d939c;background:#18191c;padding:1px 6px;border-radius:3px;margin-bottom:3px}",
  ".mleft .pad{flex:1}",
  ".nbtn{border:1.5px solid var(--bl);background:transparent;color:var(--bl);font-weight:700;font-size:11px;letter-spacing:.08em;padding:5px 9px;border-radius:6px;white-space:nowrap}",
  ".hk.rub{background:linear-gradient(180deg,#2b2d31,#1a1b1e);color:var(--bl);text-shadow:0 0 7px var(--bl);box-shadow:0 4px 0 #08090a,0 6px 7px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.1);border-radius:8px}",
  ".hk.rub .tag{color:var(--bl);opacity:.5}",
  ".hk.rub.act{box-shadow:0 4px 0 #08090a,0 0 0 2px var(--bl),0 0 14px var(--bl);color:var(--bl)}",
  ".hk.rub.pwr{color:#ff7468;text-shadow:0 0 6px #ff7468}.hk.rub.pwr.lit{color:var(--bl);text-shadow:0 0 7px var(--bl)}",
  ".mob.offp .hk.rub,.mob.offp .nbtn{color:#4b4d53;text-shadow:none;border-color:#3a3c41}",
  ".hs{position:relative;display:flex;flex-direction:column;align-items:center;width:150px;padding-top:8px;flex:0 0 150px}",
  ".hook{position:absolute;top:0;left:50%;width:76px;height:16px;margin-left:-38px;background:linear-gradient(#5a5d64,#2a2c30);border-radius:7px 7px 0 0;box-shadow:0 0 0 1px #000}",
  ".coil{width:62px;height:96px;margin-top:10px;margin-bottom:-6px}",
  ".hsbody{position:relative;width:122px;min-height:330px;border-radius:36px 36px 50px 50px;background:linear-gradient(90deg,#1a1b1e,#34373c 46%,#17181b);border:2px solid #050506;box-shadow:inset 0 2px 0 #50535a,0 14px 24px rgba(0,0,0,.65);display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px 10px 20px;transition:box-shadow .15s}",
  ".hsbody.tx{box-shadow:inset 0 2px 0 #50535a,0 0 30px rgba(255,64,54,.55),0 14px 24px rgba(0,0,0,.65)}",
  ".hsspk{width:72px;height:40px;border-radius:8px;background:radial-gradient(circle,#000 1.6px,transparent 2.2px) 0 0/8px 8px,#0f1012}",
  ".hsbadge{width:34px}",
  ".hsptt{width:88px;flex:1;min-height:100px;border:0;border-radius:20px;background:linear-gradient(180deg,#f0842f,#b44d0a);color:#fff;font-weight:800;letter-spacing:.1em;font-size:16px;box-shadow:0 5px 0 #5a2504,inset 0 1px 0 rgba(255,255,255,.35);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;user-select:none;-webkit-user-select:none}",
  ".hsptt small{font-size:10px;opacity:.85;letter-spacing:.2em}",
  ".hsptt.tx,.hsptt:active{background:linear-gradient(180deg,#ff5a4d,#c4170c);transform:translateY(4px);box-shadow:0 0 22px rgba(255,64,54,.7)}",
  ".hsmic{width:44px;height:44px;border-radius:50%;background:radial-gradient(circle,#000 1.4px,transparent 2px) 0 0/7px 7px,#0f1012;box-shadow:inset 0 2px 5px #000}",
  /* Radioverket */
  ".modern{padding:16px 18px 26px;color:#0B1F3A;max-width:1280px;margin:0 auto}",
  ".hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:22px;align-items:center;background:#0B1F3A;color:#F4F1E8;border-radius:18px;padding:22px 26px;border-left:10px solid #FFD100;transition:background .25s,border-color .25s}",
  ".hero.rx{background:#0069B4;border-left-color:#2FB36B}.hero.tx{background:#8d1a14;border-left-color:#E5322D}.hero.off{background:#3b4452;border-left-color:#7d8794}",
  ".hl{display:flex;align-items:center;gap:20px;min-width:0}",
  ".hcode{font-family:'Barlow Condensed','Barlow',sans-serif;font-weight:700;font-style:italic;font-size:clamp(64px,11vw,116px);line-height:.9;color:#FFD100}",
  ".hname{font-size:clamp(18px,2.4vw,26px);font-weight:700;line-height:1.15}",
  ".hfreq{font-size:clamp(24px,3.4vw,36px);font-weight:700;color:#cfe6f7;margin-top:4px}.hfreq small{font-size:14px;font-weight:500;opacity:.85}",
  ".hr{display:flex;flex-direction:column;gap:12px;min-width:0}",
  ".hstat{font-weight:800;font-size:clamp(18px,2.6vw,26px);letter-spacing:.1em}",
  ".chips{display:flex;flex-wrap:wrap;gap:6px}",
  ".chip{font-size:12px;font-weight:700;letter-spacing:.08em;padding:4px 9px;border-radius:6px;border:1.5px solid rgba(244,241,232,.3);color:rgba(244,241,232,.55)}",
  ".chip.on{color:#0B1F3A;background:#FFD100;border-color:#FFD100}.chip.rx{color:#fff;background:#2FB36B;border-color:#2FB36B}.chip.tx{color:#fff;background:#E5322D;border-color:#E5322D}.chip.warn{color:#0B1F3A;background:#E8731C;border-color:#E8731C}",
  ".netstrip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0 16px}",
  ".nt{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:8px;align-items:center;background:#fff;border:1px solid #d9d3c0;border-radius:12px;padding:9px 12px;font-size:13px}",
  ".nt b{font-size:14px}.nt span{grid-column:2;opacity:.7}.nt i{grid-row:1/3;width:11px;height:11px;border-radius:50%;background:#b9b4a3}.nt i.ok{background:#2FB36B;box-shadow:0 0 0 3px rgba(47,179,107,.2)}",
  ".mg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:16px;align-items:start}",
  ".mg.bt{margin-top:16px}",
  ".col{display:flex;flex-direction:column;gap:16px;min-width:0}",
  ".card{background:#fff;border:1px solid #d9d3c0;border-radius:16px;padding:18px;min-width:0}",
  ".ct{font-weight:800;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#0069B4;margin-bottom:12px}",
  ".ct .sm{text-transform:none;letter-spacing:0;font-weight:500;color:#5a6577;font-size:13px}",
  ".bigptt{width:100%;min-height:128px;border:0;border-radius:18px;color:#fff;background:linear-gradient(180deg,#F0842F,#E8731C);box-shadow:0 6px 0 #9a4a0f;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;user-select:none;-webkit-user-select:none;transition:transform .06s,box-shadow .06s,background .2s}",
  ".bigptt:disabled{opacity:.4}",
  ".bigptt .bp1{font-size:38px;font-weight:800;letter-spacing:.16em}.bigptt .bp2{font-size:14px;font-weight:600;opacity:.95;padding:0 10px;text-align:center}",
  ".bigptt:active:not(:disabled),.bigptt.tx{transform:translateY(6px);box-shadow:0 0 0 #7a0f08,0 0 36px rgba(229,50,45,.55);background:linear-gradient(180deg,#ff5a4d,#D12419)}",
  ".bigptt.tx .bp2{font-size:24px;font-weight:800;letter-spacing:.06em;font-variant-numeric:tabular-nums}",
  ".row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}",
  ".lbl{font-size:14px;font-weight:700;min-width:78px}",
  ".seg2{display:inline-flex;border:2px solid #0B1F3A;border-radius:10px;overflow:hidden}",
  ".seg2 button{border:0;background:#fff;color:#0B1F3A;font-weight:700;font-size:15px;padding:8px 14px}.seg2 button+button{border-left:2px solid #0B1F3A}",
  ".seg2 button.on{background:#0B1F3A;color:#FFD100}.seg2 button:disabled{opacity:.35}",
  ".tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}",
  ".tile{position:relative;text-align:left;border:2px solid #d9d3c0;background:#FBFAF5;color:#0B1F3A;border-radius:12px;padding:10px 12px 10px 26px;display:flex;flex-direction:column;gap:2px;min-height:68px;transition:border-color .15s,background .15s,transform .06s}",
  ".tile:hover:not(:disabled){border-color:#0069B4}.tile:active:not(:disabled){transform:translateY(1px)}.tile:disabled{opacity:.45}",
  ".tile .td{position:absolute;left:10px;top:14px;width:9px;height:9px;border-radius:50%;background:#c3bdaa}",
  ".tile .tl{font-size:13px;font-weight:600}.tile .tv{font-size:17px;font-weight:800;letter-spacing:.04em}",
  ".tile.on{background:#e6f1fa;border-color:#0069B4}.tile.on .td{background:#0069B4;box-shadow:0 0 0 3px rgba(0,105,180,.2)}",
  ".rng{flex:1;min-width:140px;accent-color:#0069B4;height:28px}.vnum{min-width:26px;text-align:right;font-size:20px}",
  ".note{margin-top:12px;font-size:14px;padding:9px 12px;border-radius:10px;background:#FFF3C4;border:1px solid #e6cf6a}",
  ".srch{width:100%;font:inherit;font-size:16px;padding:10px 12px;border-radius:10px;border:2px solid #d9d3c0;background:#FBFAF5;color:#0B1F3A}",
  ".gchips{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}",
  ".gc{border:2px solid #d9d3c0;background:#fff;color:#0B1F3A;font-weight:600;font-size:13px;padding:6px 11px;border-radius:999px;white-space:nowrap}.gc.on{background:#0069B4;border-color:#0069B4;color:#fff}",
  ".gnote{font-size:13px;line-height:1.35;padding:8px 10px;border-radius:10px;background:#e6f1fa;border:1px solid #b9d6ec;margin-bottom:10px}.gnote.warn{background:#FFF3C4;border-color:#e6cf6a}",
  ".clist{display:flex;flex-direction:column;gap:6px;max-height:520px;overflow:auto;padding-right:2px}",
  ".ci{display:grid;grid-template-columns:52px 1fr auto 62px;align-items:center;gap:10px;text-align:left;border:2px solid transparent;background:#FBFAF5;color:#0B1F3A;border-radius:12px;padding:8px 10px;transition:background .12s,border-color .12s}",
  ".ci:hover:not(:disabled){border-color:#0069B4}.ci:disabled{opacity:.5}",
  ".ci .cc{font-family:'Barlow Condensed','Barlow',sans-serif;font-weight:700;font-size:26px;text-align:center;color:#0069B4;line-height:1}",
  ".ci .cn{display:flex;flex-direction:column;line-height:1.2;min-width:0}.ci .cn b{font-size:15px}.ci .cn em{font-style:normal;font-size:13px;opacity:.75}",
  ".ci .cw{font-size:13px;font-weight:700;opacity:.7}.ci .cs{font-size:11px;font-weight:800;letter-spacing:.08em;text-align:right}",
  ".ci.active{background:#0B1F3A;color:#F4F1E8;border-color:#FFD100}.ci.active .cc{color:#FFD100}.ci.active .cn em,.ci.active .cw{opacity:.85}",
  ".ci.busy{background:#0069B4;border-color:#2FB36B}",
  ".dialbox{flex:1;min-height:46px;display:flex;align-items:center;justify-content:center;background:#0B1F3A;color:#FFD100;border-radius:12px;font-size:26px;font-weight:700;letter-spacing:.3em;padding:4px 10px;text-align:center}",
  ".tonehead{margin-bottom:10px}",
  ".tgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}",
  ".tk{height:44px;border:2px solid #0B1F3A;background:#fff;color:#0B1F3A;border-radius:10px;font-size:20px;font-weight:700}.tk:hover:not(:disabled){background:#e6f1fa}.tk:active:not(:disabled){background:#FFD100}.tk:disabled{opacity:.3}",
  ".btn{font-weight:700;font-size:15px;padding:10px 14px;border-radius:10px;border:2px solid #0B1F3A}.btn.ghost{background:#fff;color:#0B1F3A}.btn.solid{background:#0069B4;border-color:#0069B4;color:#fff;margin-left:auto}.btn:disabled{opacity:.4}",
  ".log{max-height:360px;overflow:auto;display:flex;flex-direction:column;gap:2px;font-size:14px}",
  ".le{display:grid;grid-template-columns:62px 10px 1fr;gap:8px;align-items:baseline;padding:5px 2px;border-bottom:1px solid #eee9d8}",
  ".le time{font-variant-numeric:tabular-nums;opacity:.6;font-size:13px}.le i{width:8px;height:8px;border-radius:50%;background:#8a93a3;align-self:center}",
  ".le.rx i{background:#2FB36B}.le.tx i{background:#E5322D}.le.tone i{background:#E8731C}.le.sys i{background:#0069B4}",
  ".tabs{display:none}",
  ".foot2{padding:0 18px 18px;font-size:13px;opacity:.75;text-align:center}",
  ".o .foot2{color:#c9ced6}.m .foot2{color:#0B1F3A}",
  ".sm-only{display:none}",
  /* surfplatta / smal skärm (scroll tillåten) */
  "@media (max-width:900px){.main{grid-template-columns:1fr}.left{flex-direction:row;justify-content:center;gap:28px}.right{max-width:420px;width:100%;margin:0 auto}.mg{grid-template-columns:1fr}.hero{grid-template-columns:1fr}.netstrip{grid-template-columns:1fr 1fr}.plate{margin:0}.toggle{min-width:420px}.mhouse{grid-template-columns:150px minmax(0,1fr) 120px}}",
  /* telefon: 100dvh utan vertikal scroll */
  "@media (max-width:700px){",
  ".rv{height:100dvh;min-height:0;display:flex;flex-direction:column;border-radius:0}",
  ".head{padding:6px 10px 8px;gap:6px 10px;flex:none;border-bottom-width:3px}.head:after{display:none}",
  ".lg{width:112px;flex:0 0 112px}",
  ".badge{font-size:10px;padding:4px 8px;letter-spacing:.1em;gap:6px}.badge .dot{width:7px;height:7px}",
  ".toggle{order:3;width:100%;min-width:0;height:38px;border-width:2px}.toggle .opt{font-size:11px;letter-spacing:.03em}",
  ".tools{padding:6px 10px;gap:6px;flex:none;flex-wrap:nowrap}.tbtn{font-size:12.5px;padding:7px 9px;white-space:nowrap}",
  ".opchip{font-size:10px;padding:4px 7px;letter-spacing:0;overflow:hidden;text-overflow:ellipsis;min-width:0}",
  ".hint,.foot2,.lg-only{display:none}.sm-only{display:inline}.lo{display:none}",
  /* Handjagare */
  ".orig{padding:6px 8px 8px;flex:1;min-height:0;display:flex}",
  ".unit{margin:0;max-width:none;width:100%;padding:8px 8px 8px;border-radius:16px;display:flex;flex-direction:column;min-height:0}",
  ".unit .screw,.foot{display:none}",
  ".plate{margin:0;padding:4px 8px;gap:8px;flex:none}.pe{width:30px;flex:0 0 30px}.w1{font-size:22px}.w2{font-size:9px;letter-spacing:.14em;margin-top:2px}.leds{display:none}",
  ".main{flex:1;min-height:0;margin-top:6px;gap:6px;grid-template-columns:minmax(0,1fr) 108px;grid-template-rows:auto auto minmax(0,1fr);grid-template-areas:'c c' 'p l' 'p t'}",
  ".center{grid-area:c;gap:6px}.right{display:contents}.pad{grid-area:p;grid-template-rows:repeat(4,minmax(0,1fr));gap:5px;min-height:0}",
  ".left{grid-area:l;flex-direction:column;gap:4px;align-items:stretch}",
  ".hk.ptt{grid-area:t;height:auto;min-height:0;font-size:20px}.hk.ptt .sub{font-size:9px}",
  ".hk{height:auto;font-size:15px;border-radius:8px;box-shadow:0 3px 0 #141518,0 4px 6px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.2)}",
  ".hk.num{height:auto;font-size:18px}.hk.soft{height:30px;font-size:11px;letter-spacing:.05em}.navs .hk{height:32px;font-size:12px;letter-spacing:.03em}",
  ".softs,.navs{padding:0;gap:5px}",
  ".hk.pwr{width:100%;height:30px;font-size:12px}.knob{display:none}.knobrow{width:100%;justify-content:space-between;gap:4px}.vl{min-width:0;font-size:11px;letter-spacing:.04em}.hk.mini{height:30px;width:32px}",
  ".lcd{min-height:0;padding:6px 8px 8px;border-width:4px;border-radius:8px}",
  ".lcd-top{font-size:11px;gap:4px;padding-bottom:3px}",
  ".lcd-mid{gap:10px;padding:2px 0 0}.big{font-size:50px;min-width:1.5em}.lcd-r .nm{font-size:20px}.lcd-r .fq{font-size:22px}.lcd-r .fq small{font-size:12px}.lcd-r .ex{font-size:10px;letter-spacing:.08em}",
  ".lcd-line{font-size:13px;min-height:22px;margin:3px 0 4px;padding:1px 2px;letter-spacing:.03em}",
  ".lcd-bars{gap:10px;flex-wrap:nowrap}.bar{font-size:10px;gap:5px}.vsw{height:14px}.vs{width:4px}.ssw{height:10px}.ss{width:8px}",
  /* Mobilstation */
  ".mob{padding:6px 8px 8px;flex:1;min-height:0;display:flex}",
  ".dash{margin:0;max-width:none;width:100%;padding:6px;border-radius:14px;flex:1;min-height:0;display:flex}",
  ".yoke{flex:1;min-height:0;gap:4px;align-items:stretch;width:100%}",
  ".mwrap{flex:1;min-width:0;max-width:none;padding:0 8px 8px;display:flex;min-height:0}",
  ".arm{width:7px;top:20px;bottom:6px}.arm i{width:14px;height:14px;left:-3.5px}.base{height:7px;left:6px;right:6px}",
  ".mhouse{transform:none;flex:1;min-width:0;min-height:0;padding:6px;gap:5px;border-radius:10px 10px 18px 18px;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto auto auto minmax(0,1fr) 10px;grid-template-areas:'plate' 'lcd' 'soft' 'nav' 'ctrl' 'pad' 'grille'}",
  ".mleft{display:contents}.a-pad{grid-area:pad;grid-template-rows:repeat(4,minmax(0,1fr));gap:4px;min-height:0}.a-grille{grid-area:grille;flex:none}.grille span{display:none}",
  ".a-ctrl{flex-direction:row;justify-content:space-between;align-items:center;gap:6px}.a-ctrl .knobwrap{flex-direction:row;flex:1}.a-ctrl .hk.pwr{width:74px}",
  ".mhouse .plate{padding:3px 6px;gap:6px}.mhouse .w1{font-size:18px}.mhouse .w2{font-size:7.5px;letter-spacing:.06em}.nbtn{font-size:8.5px;padding:3px 5px;margin-left:auto;letter-spacing:.02em}",
  ".mhouse .hk.soft{height:28px}.mhouse .navs .hk{height:28px}",
  ".hs{width:80px;flex:0 0 80px;padding-top:4px}.hook{width:40px;margin-left:-20px;height:8px}.coil{width:34px;height:40px;margin-top:5px;margin-bottom:-3px}",
  ".hsbody{width:72px;flex:1;min-height:0;border-radius:22px 22px 30px 30px;padding:10px 6px 12px;gap:6px}.hsspk{width:46px;height:22px;background-size:6px 6px}.hsbadge{width:22px}.hsptt{width:56px;min-height:0;font-size:12px;border-radius:12px}.hsptt small{font-size:8px}.hsmic{width:28px;height:28px;background-size:5px 5px}",
  /* Radioverket */
  ".modern{padding:6px 8px 8px;flex:1;min-height:0;display:flex;flex-direction:column;gap:6px;max-width:none;width:100%}",
  ".hero{padding:8px 10px;border-left-width:6px;border-radius:12px;gap:4px;flex:none;order:1}",
  ".hl{gap:10px}.hcode{font-size:46px}.hname{font-size:12.5px;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.hfreq{font-size:19px;margin-top:2px}.hfreq small{font-size:10px}",
  ".hr{gap:4px}.hstat{font-size:13px;letter-spacing:.06em}.chips{display:none}",
  ".mg,.col{display:contents}",
  ".card{padding:8px 10px;border-radius:12px;min-height:0}",
  ".ct{display:none}",
  ".pttc{order:2;flex:none;padding:0;border:0;background:none}.hm{display:none}",
  ".bigptt{min-height:58px;border-radius:14px;box-shadow:0 4px 0 #9a4a0f;gap:2px}.bigptt .bp1{font-size:24px}.bigptt .bp2{font-size:11px}.bigptt.tx .bp2{font-size:18px}",
  ".tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;order:3;flex:none}",
  ".tb{height:32px;border:2px solid #0B1F3A;background:#fff;color:#0B1F3A;font-weight:700;font-size:13px;border-radius:9px}.tb.on{background:#0B1F3A;color:#FFD100}",
  ".pn{display:none;order:5}.pn.show{display:block;flex:1;min-height:0;overflow:auto}",
  ".netstrip.pn{order:4;margin:0;grid-template-columns:1fr 1fr;gap:5px;flex:none}.netstrip.pn.show{display:grid;flex:none;overflow:visible}",
  ".nt{padding:4px 8px;font-size:10.5px}.nt b{font-size:11.5px}",
  ".pn.kanc.show{display:flex;flex-direction:column}.srch{font-size:14px;padding:6px 10px}",
  ".gchips{flex-wrap:nowrap;overflow-x:auto;margin:6px 0}.gc{font-size:12px;padding:4px 9px}",
  ".gnote{font-size:11px;padding:5px 8px;max-height:54px;overflow:auto;margin-bottom:6px;flex:none}",
  ".clist{flex:1;min-height:0;max-height:none;gap:4px}",
  ".ci{grid-template-columns:42px 1fr auto;gap:8px;padding:5px 8px;border-radius:9px}.ci .cc{font-size:20px}.ci .cn b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ci .cn em{font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ci .cs{display:none}.ci .cw{font-size:11px}",
  ".tiles{gap:6px}.tile{min-height:46px;padding:6px 8px 6px 20px}.tile .td{left:7px;top:10px}.tile .tl{font-size:11px}.tile .tv{font-size:13px}",
  ".lbl{min-width:58px;font-size:12px}.seg2 button{font-size:13px;padding:6px 10px}.row{gap:8px}",
  ".dialbox{min-height:36px;font-size:20px}.tonehead{margin-bottom:6px;flex-wrap:nowrap}.tk{height:32px;font-size:17px}.btn{padding:7px 10px;font-size:13px}",
  ".log{max-height:none;height:100%;font-size:12px}.le{padding:3px 2px;grid-template-columns:54px 8px 1fr}",
  ".note{font-size:12px;padding:6px 8px;margin-top:8px}",
  ".dhide{display:none}",
  "}",
  "@media (max-width:700px) and (max-height:640px){.hcode{font-size:38px}.hero{padding:6px 8px}.bigptt{min-height:48px}.tools{padding:4px 10px}.toggle{height:34px}}",
  "@media (min-width:701px){.dhide{display:none}.dm{display:none}}",
  "/* Mobilstation enligt foto – skalar efter fönsterhöjd så allt ryms utan scroll */",
  ".mob2{flex:1;min-height:0;padding:12px 18px 8px;display:flex;flex-direction:column;align-items:center;gap:6px}",
  ".rig,.fmrow{width:100%;max-width:max(640px,min(1180px,calc((100vh - 350px) * 3.15)))}",
  ".fins{height:30px;margin:0 26px -2px;border-radius:10px 10px 0 0;background:repeating-linear-gradient(90deg,#0b0c0d 0 9px,#2a2c2f 9px 13px,#161719 13px 20px);box-shadow:inset 0 -6px 10px rgba(0,0,0,.7),0 -1px 0 #3a3c40}",
  ".face{position:relative;display:grid;grid-template-columns:8.5% minmax(0,1fr) 30% 9%;gap:1.1%;aspect-ratio:3.15/1;padding:1.2% 1.2% 1.4%;border-radius:14px;background:linear-gradient(180deg,#3b3d40 0%,#2c2e31 45%,#232528 100%);border:1px solid #0c0d0e;box-shadow:inset 0 2px 0 #55585c,inset 0 -5px 10px rgba(0,0,0,.55),0 22px 44px rgba(0,0,0,.6);container-type:inline-size}",
  ".side{position:relative;border-radius:8px;background:linear-gradient(180deg,#26282b,#1d1f21);box-shadow:inset 0 2px 6px rgba(0,0,0,.6),inset 0 0 0 1px #151618}",
  ".clip{position:absolute;left:22%;right:22%;top:40%;height:16%;border-radius:6px;background:#141517;box-shadow:inset 0 3px 6px #000,0 1px 0 #44474b;display:flex;justify-content:space-around;align-items:center}",
  ".clip i{width:18%;height:46%;border-radius:2px;background:#3a3d41}",
  ".jack{position:absolute;left:10%;bottom:16%;width:34%;aspect-ratio:1;border-radius:5px;background:linear-gradient(180deg,#d5d7d9,#a9adb1);box-shadow:inset 0 0 0 2px #8d9196,0 1px 2px #000;display:flex;align-items:center;justify-content:center}",
  ".jack i{width:52%;height:42%;border-radius:2px;background:#1a1b1d}",
  ".disp{display:flex;flex-direction:column;min-width:0;min-height:0;border-radius:8px;padding:1.4% 1.6% 1.6%;background:linear-gradient(180deg,#1b1c1e,#141517);box-shadow:inset 0 3px 8px rgba(0,0,0,.75),inset 0 0 0 1px #0b0c0d,0 1px 0 #4a4d51}",
  ".brand{display:flex;align-items:center;gap:.6cqw;height:13%;color:#f2f2f2}",
  ".bemb{width:2.4cqw;flex:0 0 auto;filter:grayscale(1) brightness(2.2)}",
  ".bword{font-weight:700;font-style:italic;font-size:1.7cqw;letter-spacing:.01em;color:#f4f4f4}",
  ".bmodel{margin-left:auto;font-size:1cqw;font-weight:700;letter-spacing:.18em;color:#b9bdc2}",
  "/* LCD: alla mått i cqw av displayens egen bredd, så Mobilstation och Handjagare delar samma display */",
  ".mlcd{position:relative;flex:1;min-height:0;border-radius:4px;background:#0c1206;border:2px solid #070807;box-shadow:inset 0 2px 8px #000;color:#142000;font-family:'Barlow Condensed','Barlow',sans-serif;overflow:hidden;container-type:inline-size}",
  ".mlcd.lit{background:linear-gradient(180deg,#bef400,#a8e800);box-shadow:inset 0 0 0 1px #6f9a00,inset 0 0 26px rgba(70,110,0,.35),0 0 22px rgba(184,240,0,.35)}",
  ".mlcd.lit:after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(20,32,0,.10) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(20,32,0,.10) 0 1px,transparent 1px 3px)}",
  ".mlcd-in{position:absolute;inset:4% 3%;display:flex;flex-direction:column;justify-content:space-between;min-width:0}",
  ".mlcd-top{display:flex;align-items:center;gap:.8em;font-size:clamp(9px,3.3cqw,22px);font-weight:700;line-height:1;min-width:0;overflow:hidden;white-space:nowrap}",
  ".mlcd-top b{font-size:1.1em}",
  ".mlcd .ic{display:inline-flex;width:1.25em;height:1.25em;flex:0 0 auto}.mlcd .ic svg{width:100%;height:100%}",
  ".mlcd .dim{opacity:.22}",
  ".mlcd .blink{animation:rvb .7s steps(2,start) infinite}",
  ".mlcd .st{font-size:.8em;letter-spacing:.06em;overflow:hidden;text-overflow:clip}",
  ".mlcd .bars{margin-left:auto;display:flex;align-items:flex-end;gap:2px;flex:0 0 auto}",
  ".mlcd .bars i{width:max(3px,.9cqw);background:rgba(20,32,0,.16);display:block}.mlcd .bars i.on{background:#142000}",
  ".mlcd-mid{display:flex;align-items:baseline;gap:.22em;line-height:1;font-size:clamp(20px,13.2cqw,92px);min-width:0;white-space:nowrap;overflow:hidden}",
  ".mcode{font-weight:700}.mcode u{text-decoration-thickness:.06em;text-underline-offset:.08em}",
  ".mfreq{font-size:.92em;font-weight:700;letter-spacing:.02em}",
  ".mlcd-info{font-size:clamp(9px,3.7cqw,24px);font-weight:700;letter-spacing:.05em;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}",
  ".mlcd-bot{display:flex;align-items:center;gap:1em;font-size:clamp(9px,3.2cqw,21px);font-weight:700;letter-spacing:.06em;line-height:1}",
  ".mlcd-bot .sp{flex:1}.mb{border-top:2px solid transparent}.mb.on{border-top-color:#142000}",
  ".mb.hml{display:inline-flex;gap:.45em;border-top:0}.mb.hml i{font-style:normal;opacity:.35;border-top:2px solid transparent}.mb.hml i.on{opacity:1;border-top-color:#142000}",
  ".abcd{display:grid;grid-template-columns:repeat(4,1fr);gap:4%;height:17%;margin-top:2%}",
  ".ov{border:0;border-radius:999px;background:linear-gradient(180deg,#4d6bd0,#3c58b8 55%,#31499c);color:#fff;font-weight:700;font-size:1.9cqw;box-shadow:0 .35cqw 0 #1f2f6b,inset 0 1px 0 rgba(255,255,255,.35)}",
  ".ov:active{transform:translateY(2px);box-shadow:0 0 0 #1f2f6b}.ov.on{box-shadow:0 .35cqw 0 #1f2f6b,0 0 0 2px #b4ee00,inset 0 1px 0 rgba(255,255,255,.35)}",
  ".keys{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(4,1fr);gap:6% 7%;min-height:0;padding:0 1%}",
  ".mk{border:0;border-radius:22%;color:#fff;font-weight:700;font-size:2.3cqw;display:flex;align-items:center;justify-content:center;box-shadow:0 .4cqw 0 rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.3);min-width:0;min-height:0;padding:0}",
  ".mk svg{width:52%;height:52%}",
  ".mk.tq{background:linear-gradient(180deg,#45c8b7,#34b8a8 60%,#2a9a8c)}",
  ".mk.bl{background:linear-gradient(180deg,#4d6bd0,#3c58b8 55%,#31499c)}",
  ".mk:active{transform:translateY(2px);box-shadow:inset 0 2px 4px rgba(0,0,0,.4)}",
  ".mk.on{box-shadow:0 .4cqw 0 rgba(0,0,0,.45),0 0 0 2px #b4ee00,inset 0 1px 0 rgba(255,255,255,.3)}",
  ".rstrip{display:flex;flex-direction:column;align-items:center;justify-content:space-between;min-height:0;padding:1% 0}",
  ".pwrb{width:62%;aspect-ratio:1;border-radius:50%;border:0;background:radial-gradient(circle at 40% 32%,#5573d6,#3c58b8 60%,#2c418f);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 .35cqw 0 #1c2a60,inset 0 1px 0 rgba(255,255,255,.35)}",
  ".pwrb svg{width:56%;height:56%}.pwrb.on{box-shadow:0 .35cqw 0 #1c2a60,0 0 10px rgba(90,130,255,.7)}",
  ".sled{width:58%;height:3.2%;min-height:5px;border-radius:2px;background:#0c0d0e;box-shadow:inset 0 1px 3px #000}",
  ".sled.rx{background:#3be58a;box-shadow:0 0 10px #3be58a}.sled.tx{background:#ff4036;box-shadow:0 0 12px #ff4036}.sled.idle{background:#1f5a38}",
  ".vknob{position:relative;width:78%;aspect-ratio:1;border-radius:50%;cursor:pointer;background:repeating-conic-gradient(#0a0a0b 0 6deg,#3a3c40 6deg 9deg,#151618 9deg 14deg);box-shadow:0 .5cqw 0 #050505,0 .7cqw 8px rgba(0,0,0,.7),inset 0 0 0 .35cqw #232427}",
  ".vknob:after{content:'';position:absolute;inset:16%;border-radius:50%;background:radial-gradient(circle at 40% 35%,#34363a,#141517)}",
  ".vptr{position:absolute;left:50%;top:18%;width:7%;height:22%;margin-left:-3.5%;border-radius:2px;background:#c9ccd0;transform-origin:50% 145%;z-index:1}",
  ".vlab{font-size:.95cqw;font-weight:700;letter-spacing:.08em;color:#c3c8cf}",
  ".warnb{width:58%;aspect-ratio:1;border-radius:50%;border:0;background:radial-gradient(circle at 40% 32%,#2c2e31,#111214 70%);display:flex;align-items:center;justify-content:center;box-shadow:0 .35cqw 0 #050505,inset 0 1px 0 rgba(255,255,255,.15)}",
  ".warnb span{color:#e3261c;font-size:2.2cqw;line-height:1;text-shadow:0 0 6px rgba(227,38,28,.6)}",
  ".warnb:active{transform:translateY(2px)}",
  "/* Handmikrofon: kompakt liggande fist-mic under radion, sladd från uttaget till vänster */",
  ".fmrow{display:flex;align-items:flex-start;gap:14px;padding-left:30px}",
  ".fmwrap{position:relative;display:flex;align-items:flex-start;flex:0 0 auto}",
  ".fmcord{width:62px;height:44px;margin-right:-8px;flex:0 0 auto}",
  ".fist{display:flex;flex-direction:row;align-items:center;gap:12px;height:66px;margin-top:2px;padding:6px 16px;border-radius:34px;background:linear-gradient(180deg,#34373c,#151618);border:2px solid #050506;box-shadow:inset 0 2px 0 #50535a,0 10px 18px rgba(0,0,0,.55)}",
  ".fist.tx{box-shadow:inset 0 2px 0 #50535a,0 0 26px rgba(255,64,54,.55),0 10px 18px rgba(0,0,0,.6)}",
  ".fistspk{width:46px;height:34px;border-radius:8px;background:radial-gradient(circle,#000 1.5px,transparent 2px) 0 0/7px 7px,#0f1012}",
  ".fistptt{width:132px;height:48px;border:0;border-radius:24px;background:linear-gradient(180deg,#f0842f,#b44d0a);color:#fff;font-weight:800;letter-spacing:.1em;font-size:17px;box-shadow:0 4px 0 #5a2504,inset 0 1px 0 rgba(255,255,255,.35);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;user-select:none;-webkit-user-select:none;touch-action:none;line-height:1}",
  ".fistptt small{font-size:9px;letter-spacing:.2em;opacity:.9}",
  ".fistptt.tx,.fistptt:active{background:linear-gradient(180deg,#ff5a4d,#c4170c);transform:translateY(3px);box-shadow:0 0 22px rgba(255,64,54,.7)}",
  ".fistmic{width:30px;height:30px;border-radius:50%;background:radial-gradient(circle,#000 1.3px,transparent 1.8px) 0 0/6px 6px,#0f1012;box-shadow:inset 0 2px 5px #000}",
  ".mhint{font-size:12px;line-height:1.35;color:#aeb4bc;text-align:left;flex:1;align-self:center;max-width:520px}",
  "@media (max-width:900px){.face{aspect-ratio:2.4/1}.fins{height:22px}.mhint{display:none}}",
  "@media (max-width:700px){",
  ".mob2{padding:6px;gap:8px;justify-content:center}",
  ".rig,.fmrow{max-width:none}",
  ".fins{height:12px;margin:0 10px -2px}",
  ".face{aspect-ratio:auto;height:auto;border-radius:10px;padding:8px;gap:8px;grid-template-columns:9% minmax(0,1fr) 16%;grid-template-rows:auto auto;grid-template-areas:'side disp disp' 'side keys rs'}",
  ".side{grid-area:side}.disp{grid-area:disp;padding:6px}.keys{grid-area:keys;grid-template-rows:repeat(4,clamp(38px,6.6dvh,58px));gap:7px;padding:0}.rstrip{grid-area:rs;padding:0}",
  ".brand{height:24px;flex:none;gap:6px}.bemb{width:18px}.bword{font-size:14px}.bmodel,.vlab{display:none}",
  ".mlcd{flex:none;height:clamp(104px,17dvh,150px)}",
  ".abcd{height:34px;flex:none;margin-top:6px;gap:8px}.ov{font-size:15px;box-shadow:0 3px 0 #1f2f6b,inset 0 1px 0 rgba(255,255,255,.35)}",
  ".mk{font-size:19px;border-radius:14px;box-shadow:0 3px 0 rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.3)}",
  ".pwrb{width:100%;max-width:44px;box-shadow:0 3px 0 #1c2a60}.vknob{width:100%;max-width:48px}.warnb{width:100%;max-width:44px;box-shadow:0 3px 0 #050505}.warnb span{font-size:19px}.sled{width:70%;height:6px}",
  ".side .jack{left:14%;width:60%}",
  ".fmrow{justify-content:center;padding-left:0;gap:0}.fmcord{display:none}.fist{margin-top:0;height:60px}.fistptt{width:150px;height:44px;font-size:16px}",
  "}",
  "/* Handjagare enligt foto, upprätt */",
  ".hj{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:30px 18px 10px;gap:8px}",
  ".hjbody{position:relative;height:min(780px,calc(100vh - 290px));min-height:380px;aspect-ratio:0.52/1;max-width:calc(100% - 40px);margin-left:32px;display:flex;flex-direction:column;border-radius:34px 34px 42px 42px;background:linear-gradient(90deg,#141517 0%,#2b2d30 8%,#232528 50%,#2b2d30 92%,#121315 100%);border:1px solid #070808;box-shadow:inset 0 2px 0 #4a4d51,0 24px 46px rgba(0,0,0,.65);padding:0 5% 4%}",
  ".hjtop{position:relative;flex:0 0 auto;height:11%;min-height:46px;display:flex;align-items:flex-end;justify-content:space-between;gap:6px;padding:0 1% 8px}",
  ".hjknobwrap{display:flex;align-items:center;gap:5px;flex:0 0 auto}",
  ".hjknob{position:relative;width:34px;height:34px;border-radius:50% 50% 8px 8px;cursor:pointer;background:repeating-conic-gradient(#09090a 0 7deg,#3c3e42 7deg 10deg,#161719 10deg 15deg);box-shadow:0 3px 0 #050505,inset 0 0 0 3px #222427}",
  ".hjlled{width:9px;height:9px;border-radius:50%;background:#0c0d0e;box-shadow:inset 0 1px 2px #000;flex:0 0 auto}",
  ".hjlled.rx{background:#3be58a;box-shadow:0 0 8px #3be58a}.hjlled.tx{background:#ff4036;box-shadow:0 0 9px #ff4036}.hjlled.idle{background:#1f5a38}",
  ".hjtb{display:flex;gap:4px;align-items:flex-end;flex:0 1 auto;min-width:0}",
  ".hjtb button{height:32px;min-width:36px;border:0;border-radius:8px 8px 4px 4px;background:linear-gradient(180deg,#4d6bd0,#3c58b8 60%,#31499c);color:#fff;font-weight:700;font-size:12px;letter-spacing:.02em;box-shadow:0 3px 0 #1f2f6b,inset 0 1px 0 rgba(255,255,255,.3);padding:0 6px}",
  ".hjtb button.on{box-shadow:0 3px 0 #1f2f6b,0 0 0 2px #b4ee00}",
  ".hjtb button:active{transform:translateY(2px)}",
  ".ant{position:relative;align-self:stretch;width:28px;flex:0 0 28px}",
  ".ant .rod{position:absolute;left:50%;margin-left:-5px;bottom:14px;width:10px;height:calc(100% + 16px);border-radius:6px 6px 0 0;background:linear-gradient(90deg,#0a0a0b,#4a4d52 45%,#0c0c0d)}",
  ".ant .bnc{position:absolute;left:2px;right:2px;bottom:0;height:18px;border-radius:3px;background:linear-gradient(90deg,#6d7177,#e3e5e7 40%,#8b8f95 70%,#5c6066);box-shadow:0 1px 2px #000}",
  ".hjfront{flex:1;min-height:0;display:flex;flex-direction:column;border-radius:18px;background:linear-gradient(180deg,#1c1d20,#17181a);box-shadow:inset 0 3px 8px rgba(0,0,0,.7),inset 0 0 0 1px #0d0e0f;padding:3% 5% 3%}",
  ".hjbrand{display:flex;align-items:center;gap:6px;flex:0 0 auto;color:#fff}",
  ".hjbrand .bemb{width:20px;filter:grayscale(1) brightness(2.4)}",
  ".hjbrand .bword{font-weight:700;font-style:italic;font-size:17px;color:#f4f4f4}",
  ".hj .mlcd{flex:0 0 23%;min-height:92px;margin-top:6px}",
  ".hkeys{flex:1;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:7% 8%;margin-top:6px;padding:4% 3%;border-radius:14px;background:#1a1b1e;box-shadow:inset 0 3px 8px rgba(0,0,0,.75)}",
  ".hk2{border:0;border-radius:24%;color:#fff;font-weight:700;font-size:clamp(14px,2.7vh,22px);display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;box-shadow:0 4px 0 rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.28);min-width:0;min-height:0;padding:0}",
  ".hk2 small{font-size:10px;font-weight:700;opacity:.9;margin-top:2px}",
  ".hk2 svg{width:46%;height:46%}",
  ".hk2.tq{background:linear-gradient(180deg,#45c8b7,#34b8a8 60%,#2a9a8c)}",
  ".hk2.bl{background:linear-gradient(180deg,#4d6bd0,#3c58b8 55%,#31499c)}",
  ".hk2:active{transform:translateY(3px);box-shadow:inset 0 2px 4px rgba(0,0,0,.45)}",
  ".hk2.on{box-shadow:0 4px 0 rgba(0,0,0,.5),0 0 0 2px #b4ee00}",
  ".hjbot{flex:0 0 auto;height:8%;min-height:30px;display:flex;align-items:center;justify-content:center;gap:14px;position:relative;margin-top:4px}",
  ".micdot{position:absolute;left:6%;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle,#000 1.3px,transparent 1.8px) 0 0/5px 5px,#0d0e0f;box-shadow:inset 0 1px 3px #000}",
  ".slots{display:flex;flex-direction:column;gap:4px;width:46%}",
  ".slots i{display:block;height:5px;border-radius:3px;background:#0a0b0c;box-shadow:inset 0 1px 2px #000,0 1px 0 #3a3d41}",
  ".sideptt{position:absolute;left:-30px;top:28%;width:32px;height:22%;min-height:70px;border:0;border-radius:12px 0 0 12px;background:linear-gradient(90deg,#4a4d53,#232528);box-shadow:-3px 0 0 #070808,inset 1px 0 0 #6a6e74,0 4px 10px rgba(0,0,0,.5);color:#fff;padding:0;touch-action:none;user-select:none;-webkit-user-select:none}",
  ".sideptt span{writing-mode:vertical-rl;transform:rotate(180deg);font-size:10px;font-weight:800;letter-spacing:.12em}",
  ".sideptt.tx,.sideptt:active{background:linear-gradient(90deg,#ff5a4d,#c4170c);box-shadow:-2px 0 10px rgba(255,64,54,.8)}",
  ".hjhint{font-size:12px;line-height:1.3;color:#aeb4bc;text-align:center;max-width:560px}",
  "@media (max-width:700px){.hj{padding:22px 6px 6px;gap:0}.hjbody{height:100%;min-height:0;max-width:calc(100% - 22px);margin-left:20px;aspect-ratio:0.54/1}.hjhint{display:none}.sideptt{left:-20px;width:22px}.sideptt span{font-size:9px}.hj .mlcd{flex-basis:21%}}",
  "@media (min-width:701px) and (max-height:700px){.hjhint{display:none}.hjbody{height:calc(100vh - 235px)}.hj{padding-top:26px}}",
].join("\n");

/* ───────── App ───────── */
const VIEWS: { id: View; label: string }[] = [
  { id: "mobil", label: "MOBILSTATION" },
  { id: "hand", label: "HANDJAGARE" },
  { id: "rv", label: "RADIOVERKET" },
];

export default function App() {
  const theme = useGrokTheme();
  const [s, dispatch] = useReducer(reduce, undefined, init);
  const [view, setView] = useState<View>("mobil");
  const [q, setQ] = useState("");
  const [grp, setGrp] = useState<"alla" | Grp>("alla");
  const [pttMode, setPttMode] = useState<"hold" | "toggle">("hold");
  const [tonePanel, setTonePanel] = useState(true);
  const [audioReady, setAudioReady] = useState(false);
  const stRef = useRef(s); stRef.current = s;
  const viewRef = useRef(view); viewRef.current = view;
  const modeRef = useRef(pttMode); modeRef.current = pttMode;
  const prevRx = useRef(false);
  const kindRef = useRef<"ok" | null>(null);

  const act = useCallback((a: Action) => {
    const st = stRef.current;
    const E = ensureEng();
    if (E && !ENG_FLAG.ready) { ENG_FLAG.ready = true; setAudioReady(true); }
    const kind = kindRef.current; kindRef.current = null;
    const snd = st.snd && E !== null;
    if (a.type === "pttUp" && !st.ptt) return;
    if (!st.on && ALWAYS.indexOf(a.type) < 0) { if (snd && a.type === "pttDown") sfx.err(); return; }
    if (st.lock && LOCKED.indexOf(a.type) >= 0) { if (snd) sfx.err(); return; }
    let bad = false;
    if (a.type === "digit" && !digitOk(st.tone, st.dial, a.k)) bad = true;
    if (a.type === "pw" && a.w !== undefined && a.w > CHANNELS[st.ch].w) bad = true;
    if (a.type === "call" && (st.dial.length === 0 || st.callLeft > 0)) bad = true;
    if (a.type === "toneburst" && (st.ptt || st.callLeft > 0)) bad = true;
    if (a.type === "chNum" && findCh(a.n, st.ch) < 0) bad = true;
    if (bad) { if (snd) sfx.err(); if (a.type === "chNum") dispatch(a); else if (st.star !== 0) dispatch({ type: "starReset" }); return; }
    if (snd) {
      switch (a.type) {
        case "power": if (st.on) sfx.off(); else sfx.init(); break;
        case "digit": if (viewRef.current === "rv") { const f = toneFreqs(st.tone, a.k); if (f.length) beep(f, 110, 0.05, "sine", 0); } else sfx.key(); break;
        case "call": sfx.call(st.tone, st.dial); break;
        case "toneburst": sfx.t1750(); break;
        case "pttDown": { sfx.pttOn(); const c = CHANNELS[st.ch]; if (c.g === "RP" && c.note && c.note.indexOf("1750") >= 0) beep([1750], 400, 0.05, "sine", 0.12); break; }
        case "pttUp": sfx.pttOff(); break;
        case "menuChange": if (st.menu === 5) sfx.t1750(); else sfx.ok(); break;
        case "chNum": sfx.ok(); break;
        case "tick": case "incoming": case "mute": break;
        default: if (kind === "ok") sfx.ok(); else sfx.key();
      }
    }
    dispatch(a);
    if (a.type === "egg") {
      playEasterEggAudio(st.snd, (res) => {
        if (res === "fallback") dispatch({ type: "eggMsg", msg: "Easter egg: ljudfilen " + EASTER_EGG_AUDIO_URL + " saknas eller kunde inte spelas – placeholder-ljud spelat" });
        else if (res === "muted") dispatch({ type: "eggMsg", msg: "Easter egg: ljudet är avstängt (Ljud: Av)" });
        else dispatch({ type: "eggMsg", msg: "Easter egg: ljudfilen spelas upp" });
      });
    }
  }, []);

  const pttPress = useCallback((down: boolean) => {
    const mode = viewRef.current === "rv" ? modeRef.current : "hold";
    const ts = Date.now();
    if (mode === "hold") act({ type: down ? "pttDown" : "pttUp", ts });
    else if (down) act({ type: stRef.current.ptt ? "pttUp" : "pttDown", ts });
  }, [act]);

  const pressKey = useCallback((k: string) => {
    const st = stRef.current; const ts = Date.now();
    const digitKey = k.length === 1 && "0123456789".indexOf(k) >= 0;
    if (k === "HStar" && st.on && isTx(st)) k = "Ent";
    if (st.on && isTx(st) && (digitKey || DT_OF[k])) {
      const E = ensureEng();
      if (E && st.snd) { const f = toneFreqs("DTMF", digitKey ? k : DT_OF[k]); if (f.length) beep(f, 110, 0.06, "sine", 0); }
      if (st.star !== 0) dispatch({ type: "starReset" });
      return;
    }
    if (st.lock && k !== "X" && k !== "On") { act({ type: "chStep", d: 0, ts }); return; }
    if (k === "HStar") k = st.on && !isTx(st) && (st.menu !== null || st.dial !== "") ? "Ent" : "Star";
    if (k === "Star" && st.on && !isTx(st) && st.menu === null) {
      const E = ensureEng();
      if (E && st.snd) sfx.key();
      act({ type: "star", ts });
      return;
    }
    if (k === "Star") k = "E";
    switch (k) {
      case "On": act({ type: "power", ts }); break;
      case "X": act({ type: "lock", ts }); break;
      case "Pu": if (st.menu !== null) act({ type: "menuMove", d: -1 }); else act({ type: "chStep", d: 1, ts }); break;
      case "Pd": if (st.menu !== null) act({ type: "menuMove", d: 1 }); else act({ type: "chStep", d: -1, ts }); break;
      case "M": if (st.dial !== "" && st.menu === null) act({ type: "dialClear" }); else act({ type: "menuNext" }); break;
      case "T1": if (st.menu !== null) act({ type: "menuChange", ts }); else act({ type: "pw", ts }); break;
      case "T2": act({ type: "ctcss", ts }); break;
      case "S": act({ type: "scan", ts }); break;
      case "Sw": case "Sq": case "Hs": act({ type: "sq", ts }); break;
      case "Al": act({ type: "call", ts }); break;
      case "Ent":
        if (st.star === EASTER_EGG_STARS && st.menu === null && !isTx(st)) { act({ type: "egg", ts }); break; }
        if (st.menu !== null) act({ type: "menuChange", ts });
        else if (st.dial.length === 0) { kindRef.current = "ok"; act({ type: "menuNext" }); }
        else if (st.dial.length <= 2) act({ type: "chNum", n: st.dial, ts });
        else act({ type: "call", ts });
        break;
      default: act({ type: "digit", k: k === "E" ? "*" : k === "F" ? "#" : k });
    }
  }, [act]);

  const simulate = useCallback(() => {
    const st = stRef.current; if (!st.on) return;
    let ch = st.ch;
    if (st.scan) { const list = GROUP_IDX[CHANNELS[st.ch].g]; if (list.length > 1) ch = list[(list.indexOf(st.ch) + 2 + Math.floor(Math.random() * 4)) % list.length]; }
    act({ type: "incoming", ch, who: WHO[Math.floor(Math.random() * WHO.length)], ms: 4000 + Math.floor(Math.random() * 3000), ts: Date.now() });
  }, [act]);

  useEffect(() => {
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now(); const dt = Math.min(250, now - last); last = now;
      dispatch({ type: "tick", dt, ts: now, r1: Math.random(), r2: Math.random() });
    }, 80);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const typing = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      if (!el || !el.tagName) return false;
      if (el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
      if (el.tagName === "INPUT") { const ty = (el as HTMLInputElement).type; return ty === "text" || ty === "search" || ty === "number"; }
      return el.isContentEditable;
    };
    const down = (e: KeyboardEvent) => { if (e.code !== "Space" || typing(e.target)) return; e.preventDefault(); if (e.repeat) return; pttPress(true); };
    const up = (e: KeyboardEvent) => { if (e.code !== "Space" || typing(e.target)) return; e.preventDefault(); pttPress(false); };
    const blur = () => { if (stRef.current.ptt && !(viewRef.current === "rv" && modeRef.current === "toggle")) pttPress(false); };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true); window.removeEventListener("blur", blur); };
  }, [pttPress]);

  useEffect(() => {
    const wake = () => { if (ensureEng() && !ENG_FLAG.ready) { ENG_FLAG.ready = true; setAudioReady(true); } };
    const evs = ["pointerdown", "touchstart", "keydown", "click"];
    evs.forEach((e) => window.addEventListener(e, wake, { capture: true, passive: true }));
    return () => { evs.forEach((e) => window.removeEventListener(e, wake, true)); };
  }, []);

  const rx = isRx(s); const tx = isTx(s);
  useEffect(() => {
    const E = ENG; if (!E) return;
    E.master.gain.setTargetAtTime(s.snd ? 0.15 + 0.85 * (s.vol / 15) : 0, E.ctx.currentTime, 0.03);
  }, [s.snd, s.vol, audioReady]);
  useEffect(() => {
    const E = ENG; if (!E) return;
    const live = s.snd && s.on && !tx;
    E.hiss.gain.setTargetAtTime(live ? (rx ? 0.04 : s.sq ? 0.09 : 0) : 0, E.ctx.currentTime, 0.04);
    E.voice.gain.setTargetAtTime(live && rx ? 0.1 : 0, E.ctx.currentTime, 0.05);
    if (!(live && rx)) return;
    const id = setInterval(() => { E.osc.frequency.setTargetAtTime(100 + Math.random() * 70, E.ctx.currentTime, 0.04); }, 170);
    return () => clearInterval(id);
  }, [s.snd, s.on, s.sq, rx, tx, audioReady]);
  useEffect(() => {
    if (prevRx.current !== rx) {
      if (stRef.current.snd && ENG) { if (rx) { burst(90, 0.12); sfx.ring(); } else if (prevRx.current) burst(240, 0.16); }
      prevRx.current = rx;
    }
  }, [rx]);

  const ctx: Ctx = { s, act, pressKey, pttPress, simulate };
  const bodyFont: CSSProperties = { fontFamily: "'Barlow', " + theme.font.family };
  const idx = VIEWS.findIndex((v) => v.id === view);
  const next = VIEWS[(idx + 1) % VIEWS.length];
  return (
    <div className={"rv " + (view === "rv" ? "m" : "o")} style={bodyFont}>
      <style>{CSS}</style>
      <div className="head">
        <div className="lg"><Image src={LOGO} alt="Radioverket C52 Aurora – logotyp" width="100%" ratio="2400/748" /></div>
        <div className="badge"><span className="dot" />SIMULATORLÄGE</div>
        <div style={{ flex: 1 }} />
        <button className="toggle" role="switch" aria-checked={idx > 0} aria-label={"Byt visning. Nu: " + VIEWS[idx].label + ". Klicka för " + next.label} onClick={() => setView(next.id)}>
          <span className="thumb" style={{ transform: "translateX(" + idx * 100 + "%)" }} />
          {VIEWS.map((v) => (<span key={v.id} className={"opt" + (v.id === view ? " on" : "")}>{v.label}</span>))}
        </button>
      </div>
      <div className="tools">
        <button className="tbtn" disabled={!s.on} onClick={simulate}><span className="lo">Simulera inkommande anrop (RX)</span><span className="sm-only">Simulera RX</span></button>
        <button className="tbtn q" aria-pressed={s.snd} title="Slå ljudet (knappljud, 5-ton, ringsignal) på eller av" onClick={() => { ensureEng(); act({ type: "mute" }); }}>{s.snd ? "🔊 Ljud: På" : "🔇 Ljud: Av"}</button>
        <span className="hint">Håll <b>Mellanslag</b> för att sända · samma radio i alla tre vyer</span>
      </div>
      {view === "rv" ? (
        <RvView x={ctx} q={q} setQ={setQ} grp={grp} setGrp={setGrp} pttMode={pttMode} setPttMode={setPttMode} tonePanel={tonePanel} setTonePanel={setTonePanel} />
      ) : view === "hand" ? (
        <HandView x={ctx} />
      ) : (
        <MobilView x={ctx} />
      )}
      <div className="foot2">Simulatorläge – ingen riktig radio är ansluten. 69 MHz enligt PTSFS 2025:1, marina kanaler enligt svensk kanaltabell. Sänd aldrig utan giltigt tillstånd.</div>
    </div>
  );
}
