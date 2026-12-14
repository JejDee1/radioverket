# Radioverket Aurora m/26 — Kontrollpanel

Fristående webbgränssnitt (simulatorläge) för Radioverket Aurora m/26, i Radioverkets visuella identitet. Ingen riktig radio är ansluten – allt är simulerat.

Samma app-kod som på Canvas-sidan "Radioverket Aurora m/26 — Kontrollpanel" (`src/app.tsx`).

## Flikar: Aurora C52 · Aurora P500 · Hytera MD785 · Radioverket

Flikraden högst upp väljer radiomodell/vy: **Aurora C52** (mobilstationen), **Aurora P500** (handjagaren), **Hytera MD785** och **Radioverket** (översikt/kontrollvy för Auroran). Auroras tillstånd (kanal, volym, scan, effekt, CTCSS, tangentlås, anropsbuffert, logg) är gemensamt och följer med mellan lägena.

* **Mobilstation** – bred bilradiofront efter foto: kylflänsar, gulgrön punktmatris-LCD, blå ovala A–D, 4×4 knappsats och Radioverket där Ericsson-märket satt. Handmikrofon med PTT är kopplad till mikrofonuttaget till vänster.
* **Handjagare** – upprätt handradio efter foto: toppratt, PÅ/AV, M, S, antenn, Radioverket över den gulgröna LCD:n, 4×4 knappsats, högtalarspringor och PTT på vänster sidokant.
* **Radioverket** – Radioverkets egen moderna panel: kanalbank med sök och grupper, VU-mätare, stor PTT (håll eller lås på), snabbval, 5-ton/DTMF, statusrad och aktivitetslogg.

Alla tre lägen ryms på en mobilskärm (100dvh, ingen vertikal scroll).

Sändning: håll Mellanslag, tryck och håll PTT med mus/touch.

## Hytera MD785 (andra radiomodellen)

Fliken **Hytera MD785** är en interaktiv återskapning av DMR-mobilradion efter referensfotot. Radion har ribbad ovansida, U-fäste med sidoskruvar, volym-/kanalratt, orange nödknapp, mikrofonuttag med spiralsladd till handmikrofon (PTT på sidan, orange toppknapp), färg-LCD (DMO/DMR/ANALOG, zon, kanalalias, RX/TX-frekvens, rullningslist och vattenstämpeln DMR/FM), vippknappar upp/ned, röd knapp (tillbaka), fyrvägs navigering med OK, grön knapp, P1–P4, röd strömbrytare, Hytera-logotyp och högtalargaller.

* Strömbrytaren: **håll** för att slå på (som på riktiga radion), tryck för att stänga av.
* Ratten: klick vänster/höger = vrid, klick i mitten = växla volym/kanal (återgår till volym efter 5 s), mushjul = vrid.
* P1/P2 = zon ned/upp, P3 = effekt hög/låg, P4 = skanning. OK = meny, ↩ = tillbaka eller avbryt nödlarm. Mellanslag eller mikrofonens PTT = sänd.
* **Bandspärr per bandversion:** VHF 136–174, UHF1 400–470, UHF3 350–400 MHz. Kanaler utanför bandet visar *UTANFÖR BAND* och PTT ger felpip. D-Star-repeatrar visas, men MD785 kan inte sända D-Star.
* Kanalbanken återanvänder verkliga frekvenser ur Aurora-banken (2 m/70 cm-repeatrar, marin VHF i zoner om 16, samt en zon *UTANFÖR BAND*).
* Teknisk referens med stiftlista för DB26/MAP26 och MMP10 samt källor: [docs/HYTERA_MD785.md](docs/HYTERA_MD785.md).

## Kanalbank (82 simulerade kanaler)

| Grupp | Kanaler | Frekvens |
| --- | --- | --- |
| Kanal 1–8 | 8 | 69,0125–69,1875 MHz, 25 kHz, 25 W e.r.p. (PTSFS 2025:1). 69,0125 MHz endast mobila sändare i Västra Götalands och Hallands län |
| Kanal 11–20 | 10 | 69,60625–69,71875 MHz, 12,5 kHz, 5 W e.r.p. (PTSFS 2025:1) |
| Åkeririks 1–4 | 4 | 85,9375 / 85,9625 / 86,6625 / 87,2875 MHz (communityuppgift, ej verifierad mot PTS) |
| Amatör 4 m | 1 | 70,1375 MHz – kräver särskilt tillstånd från PTS (inget allmänt amatörband på 70 MHz i Sverige) |
| Marin VHF | 59 | Kanal 01–28, 60–69, 71–77, 78–88 samt fritidsbåtskanalerna L1–L3 |

**Marin VHF**: varje kanal visar benämning enligt svensk kanaltabell, fartygets TX-frekvens, kustens TX-frekvens (RX i radion) och simplex/duplex. Kanal 70 (DSC), 87B/88B (AIS) och ASM 2027/2028 ingår inte med flit.
Obs: 156–162 MHz kräver **C54/TRX3001 C-hårdvara** (146–174 MHz). Aurora m/26 (TRX3001 B-hårdvara) täcker 68–88 MHz, så de marina kanalerna är bara simulerade.

Sänd aldrig utan giltigt tillstånd.

Källor: PTSFS 2025:1 (69 MHz), SSA distrikt 0 (70,1375 MHz), svensk Wikipedia "Marin VHF" (kanaltabell och kustradiostationer – kan vara inaktuella).

## Repeatrar GBG

18 verifierade amatörrrepeatrar i Göteborgsområdet, egen filtergrupp **Repeatrar GBG**. RX är repeaterns utfrekvens, TX är infrekvensen. Ingen ligger inom 68–88 MHz, så de är markerade som utanför Auroras band och bara simulerade.

Källor: RepeaterBook och https://sk6ag.org/repeaterinfo/. Göteborgs analoga 2 m-repeater RV52 (145,650 MHz) och 70 cm-repeater RU372 (434,650 MHz) är inte med eftersom källan inte anger infrekvensen.

### Repeatrar Blekinge (Karlskrona med omnejd)

Fyra repeatrar i Blekinge, R19–R22, i samma filtergrupp **Repeatrar** i Radioverket-vyn och i Aurora C52/P500:s kanalbank, samt i en egen MD785-zon **BLEKINGE**. Alla ligger utanför 68–88 MHz och är därför spärrade för sändning på Aurora (tx_allowed: false).

| Kanal | Signal | Plats | Band | RX (ut) | TX (in) | Mode | Ton | Källa |
|---|---|---|---|---|---|---|---|---|
| R19 | SK7RFJ | Karlskrona | 2 m | 145,750 | 145,150 | FM | CTCSS 156,7 Hz | RepeaterBook |
| R20 | SK7JL | Spjutsbygd | 2 m | 145,725 | 145,100 | FM | CTCSS 79,7 Hz | RepeaterBook, sk7rfl.se |
| R21 | SK7FK | Karlskrona | 70 cm | 434,750 | 432,750 | FM | ej angiven, KONTROLLERA (test/begränsad drift) | RepeaterBook |
| R22 | SK7JL-B | Spjutsbygd | 70 cm | 434,875 | 432,875 | D-Star | – | RepeaterBook |

Ingen DMR-repeater i Karlskrona/Blekinge hittades i RepeaterBook. SK7RGM Olofström är listad som länk och är inte med. För SK7JL anger RepeaterBook skift −0,6 MHz men infrekvens 145,100 (0,625 MHz under utfrekvensen) – KONTROLLERA.

## Ljud (Web Audio)

Allt ljud syntetiseras i webbläsaren (Web Audio API), på som standard, med knappen **Ljud: På/Av** i verktygsraden. Ljudet startar efter första klick/tryck.

* **Enligt standard/manual:** CCIR 5-ton vid anrop – 0 = 1981, 1 = 1124, 2 = 1197, 3 = 1275, 4 = 1358, 5 = 1446, 6 = 1540, 7 = 1640, 8 = 1747, 9 = 1860 Hz, upprepad siffra ersätts av repeteringston R = 2110 Hz, 70 ms per ton. DTMF-tabellen (697–941 / 1209–1633 Hz) under sändning. 1750 Hz tonstöt för repeateröppning.
* **Syntetiserat efter NIROS-signalkategorierna** (NIRPL-manualen har bara cue-namnen Key, Ill, Err, Ok, Att, Init, men inga frekvenser, så Hz-värdena är en realistisk efterbildning och inte uppmätta ur en riktig Aurora): kort knappipp, högre bekräftelsepip (↵/meny/kanalval), dubbelt lågt felpip (ogiltig tangent/kanal, låst, TX när radion är av eller låst), startsignal, avstängningssignal, mjukt PTT-knäpp, tvåtonig ringsignal vid inkommande anrop och kort FM-brusavslut efter mottagning.

* **Uppringningston i easter egget:** vid 16 × * + Enter spelas först Aurora-uppringningstonen assets/aurora-ringback.mp3 (ca 1,4 s, två CCIR-toner 1124 Hz och 1358 Hz med paus, komradiofiltrerad). När den är slut (onended) startar den filtrerade ljudfilen assets/easter-egg.mp3 direkt efter, utan överlappning. Båda spelas via Web Audio och finns även inbäddade som base64 (AURORA_RINGBACK_AUDIO_DATA och EASTER_EGG_AUDIO_DATA) som reserv. Om ljudet stängs av eller radion stängs av medan uppringningstonen spelar, stoppas allt och ljudfilen startar inte efteråt. Vanlig uppringning påverkas inte.

## Tangenter (Handjagare och Mobilstation)

* Siffror 0–9: kanalnummer (1–2 siffror + ↵ väljer kanal i aktuell grupp) eller anropsnummer (3+ siffror + ↵ skickar anrop). **M** rensar inmatningen, annars öppnar/stegar den menyn.
* Meny: UTEFFEKT, CTCSS, BRUSSPÄRR, ANROPSTYP, GRUPP (byter kanalgrupp), 1750 HZ (tonstöt). ↑/↓ väljer, ↵ ändrar.
* Under sändning (PTT/Mellanslag) skickar siffror, ↑A ↓B ←C →D, * och # live-DTMF i stället för att skrivas in.
* ←C = brusspärr, →D = tangentlås (Mobilstation: ovalerna A–D = uteffekt, CTCSS, brusspärr, lås). Tangentlås och avstängd radio spärrar även PTT (felpip).

## Easter egg

Tryck på **\*** exakt **16 gånger i följd** och sedan på **Enter (↵)**. Då visas "EASTER EGG ♪" på displayen och ljudfilen spelas upp (om ljudet är på).

* **Mobilstation:** \* är en egen tangent och ↵ är en egen tangent. Tryck \* 16 gånger, sedan ↵.
* **Handjagare:** ↵ och \* sitter på samma tangent (↵\*). **Kort tryck = \***, **håll ned minst 0,6 s = Enter**. Tryck alltså kort 16 gånger på ↵\*, och håll sedan ned samma tangent i minst 0,6 s. (Med tangentbordet: fokusera tangenten, Enter/Mellanslag = \*, Shift+Enter = Enter.)
* Räknaren nollställs av varje annan knapp (siffra, #, A–D, M, S, kanalbyte, PTT, PÅ/AV m.m.). 15 eller 17+ stjärnor följt av Enter triggar inte. Displayen visar "\*n" medan du trycker.
* **Ljudfil:** assets/easter-egg.mp3 i repot (bredvid index.html). Byt fil genom att ersätta den eller ändra konstanten EASTER_EGG_AUDIO_URL överst i src/app.tsx och kör npm run build. Funktionen playEasterEggAudio() spelar upp filen. Saknas filen spelas ett kort placeholder-ljud och en loggrad säger att filen saknas.
* Ljudfilen är bearbetad med ett komradiofilter (300–3000 Hz, mellanregisterlyft, kompression, svagt bakgrundsbrus, squelch-knäpp i början och brussvans i slutet).

## Köra

```bash
npm install
npm run build   # bygger app.js
# öppna index.html, eller:
npm run dev     # http://localhost:8080
```

`app.js` är redan byggd och incheckad, så `index.html` fungerar direkt (t.ex. via GitHub Pages).

## Logotyper

`logos/` innehåller Radioverkets v2-logotyper (PNG) och SVG-källor i `logos/svg/`.


## Raspberry Pi-servern (pi-server/)

Mappen [`pi-server/`](pi-server/README.md) innehåller servern som ska styra den riktiga radion från en Raspberry Pi: PIN-inloggning, kanalbank med sändspärrar (`channels.json`), PTT-vakthund, testläge utan radio och ett installationsskript. Fjärråtkomst via Tailscale: [docs/FJARRATKOMST.md](docs/FJARRATKOMST.md). Simulatorn ovan påverkas inte.

### Radiomodell (RADIOVERKET_MODEL)

`aurora` (standard), `md785-vhf`, `md785-uhf1` eller `md785-uhf3`. Sändspärren kontrollerar kanalens TX-frekvens mot den valda modellens band. Hytera MD785 finns bara i mock-läge (`md785_mock.py`). Någon riktig drivrutin finns inte än, se docs/HYTERA_MD785.md.
