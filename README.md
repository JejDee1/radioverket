# Radioverket — C52 Aurora Kontrollpanel

Fristående webbgränssnitt (simulatorläge) för Ericsson C52 Aurora, i Radioverkets visuella identitet. Ingen riktig radio är ansluten – allt är simulerat.

Samma app-kod som på Canvas-sidan "Radioverket — C52 Aurora Kontrollpanel" (`src/app.tsx`).

## Tre visningslägen

Knappen högst upp växlar med ett klick: **Mobilstation → Handjagare → Radioverket**. Radions tillstånd (kanal, volym, scan, effekt, CTCSS, tangentlås, anropsbuffert, logg) är gemensamt och följer med mellan lägena.

* **Mobilstation** – fordonsmonterad manöverenhet med fäste, vinklat hölje, högtalargaller, bakgrundsbelysta gummiknappar (natt: grön/orange), LCD och stavmick med spiralsladd och PTT.
* **Handjagare** – manöverpanelen med LCD, softkeys, navigeringstangenter, sifferknappar och PTT.
* **Radioverket** – Radioverkets egen moderna panel: kanalbank med sök och grupper, VU-mätare, stor PTT (håll eller lås på), snabbval, 5-ton/DTMF, statusrad och aktivitetslogg.

Alla tre lägen ryms på en mobilskärm (100dvh, ingen vertikal scroll).

Sändning: håll Mellanslag, tryck och håll PTT med mus/touch.

## Kanalbank (82 simulerade kanaler)

| Grupp | Kanaler | Frekvens |
| --- | --- | --- |
| Kanal 1–8 | 8 | 69,0125–69,1875 MHz, 25 kHz, 25 W e.r.p. (PTSFS 2025:1). 69,0125 MHz endast mobila sändare i Västra Götalands och Hallands län |
| Kanal 11–20 | 10 | 69,60625–69,71875 MHz, 12,5 kHz, 5 W e.r.p. (PTSFS 2025:1) |
| Åkeririks 1–4 | 4 | 85,9375 / 85,9625 / 86,6625 / 87,2875 MHz (communityuppgift, ej verifierad mot PTS) |
| Amatör 4 m | 1 | 70,1375 MHz – kräver särskilt tillstånd från PTS (inget allmänt amatörband på 70 MHz i Sverige) |
| Marin VHF | 59 | Kanal 01–28, 60–69, 71–77, 78–88 samt fritidsbåtskanalerna L1–L3 |

**Marin VHF**: varje kanal visar benämning enligt svensk kanaltabell, fartygets TX-frekvens, kustens TX-frekvens (RX i radion) och simplex/duplex. Kanal 70 (DSC), 87B/88B (AIS) och ASM 2027/2028 ingår inte med flit.
Obs: 156–162 MHz kräver **C54/TRX3001 C-hårdvara** (146–174 MHz). C52 med TRX3001 B täcker 68–88 MHz, så de marina kanalerna är bara simulerade.

Operatören i simulatorn är en **licensierad radioamatör**. Sänd aldrig utan giltigt tillstånd.

Källor: PTSFS 2025:1 (69 MHz), SSA distrikt 0 (70,1375 MHz), svensk Wikipedia "Marin VHF" (kanaltabell och kustradiostationer – kan vara inaktuella).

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
