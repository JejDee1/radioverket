# Radioverket – Pi-servern

Det här är "motorn" som ska ligga på en **Raspberry Pi** bredvid radion (Radioverket Aurora m/26, Niros TRX3001 B) och låta dig styra den från mobilen eller datorn: byta kanal, lyssna och sända.

Webbsimulatorn på [jejdee1.github.io/radioverket](https://jejdee1.github.io/radioverket/) påverkas **inte** av den här mappen.

> **Läget just nu:** Servern körs i **testläge (mock)** som standard. Då låtsas den att radion finns, så att du kan prova allt redan nu. Den riktiga radion kopplas på senare (se längst ner).

---

## Innehåll

| Fil | Vad den gör |
|---|---|
| `app.py` | Själva servern (webbsida + API) |
| `channels.json` | **Din kanalbank** – här bestämmer du vilka kanaler som får sända |
| `.env.example` | Mall för inställningar (PIN-kod m.m.). Kopieras till `.env` |
| `install.sh` | Installerar allt på Pi:n med ett kommando |
| `watchdog.py` | Säkerhetsvakt som släpper sändningen automatiskt |
| `auth.py` | Inloggning med PIN-kod |
| `nirpl.py` | Drivrutin för riktiga radion via serieporten |
| `mock_radio.py` | Simulerad radio för testläget |
| `audio.py` | Ljud till/från radion via USB-ljudkort |
| `wire_map.example.json` | Mall för radions serieprotokoll (fylls i senare) |
| `tools/serial_monitor.py` | Lyssnar på serieporten och visar vad radion skickar |
| `tests/` | Automatiska tester |

---

## Säkerhet – så skyddas sändningen

1. **PIN-kod.** Ingen kan styra radion utan att logga in.
2. **Sändspärr per kanal.** I `channels.json` har varje kanal `"tx_allowed": true` eller `false`. På `false` vägrar servern sända – alltid.
3. **Bandspärr.** Aurora m/26 klarar bara 68–88 MHz. Kanaler utanför det (marin VHF, 2 m, 70 cm) kan aldrig sända, även om någon råkar skriva `true`.
4. **Vakthund (watchdog).** Sändningen släpps automatiskt om:
   - den pågått längre än `MAX_TX_SECONDS` (standard 60 sekunder)
   - webbläsaren slutar svara i `HEARTBEAT_TIMEOUT_SECONDS` (standard 3 sekunder)
   - mobilen/datorn tappar uppkopplingen
   - servern stängs av eller startas om
5. **En sändare åt gången.** Sänder någon redan får ingen annan trycka in PTT.
6. **Inget kanalbyte under sändning.**

Standardinställningen är att bara **kanal 1–8 och 11–20 (69 MHz)** får sända. Åkeri, 4 m, marin VHF och repeatrarna är spärrade (endast lyssning).

---

## Del 1: Testa direkt (utan radio)

### På Raspberry Pi:n (rekommenderat)

1. Öppna terminalen på Pi:n (eller logga in med SSH).
2. Hämta koden och installera:
   ```bash
   git clone https://github.com/JejDee1/radioverket.git
   cd radioverket/pi-server
   bash install.sh
   ```
3. Vänta några minuter. När det är klart visas något i stil med:
   ```
   ✅ Radioverket är igång!
      Hemma:         http://192.168.1.50:8080/
      Din PIN-kod är:  483920
   ```
4. **Skriv upp PIN-koden.**
5. Öppna adressen i mobilen eller datorn (samma wifi), skriv PIN-koden och testa:
   - välj kanal i listan (📡 = får sända, 🔒 = spärrad)
   - håll in den stora knappen för att "sända" (eller mellanslag på datorn)
   - släpp inte på 60 sekunder → se att vakthunden släpper automatiskt
   - välj en marin kanal → se att sändning är spärrad

### På en vanlig dator (Windows/Mac/Linux med Python 3.9+)

```bash
cd radioverket/pi-server
python -m venv .venv
.venv/bin/pip install -r requirements.txt        # Windows: .venv\Scripts\pip install -r requirements.txt
.venv/bin/python app.py                          # Windows: .venv\Scripts\python app.py
```
Öppna **http://localhost:8080/** och logga in med PIN **1234** (gäller bara testläget när ingen `.env` finns).

---

## Del 2: Ändra inställningar

Alla inställningar finns i filen `.env` i mappen `pi-server`:

```bash
nano .env                         # ändra, spara med Ctrl+O, Enter, avsluta med Ctrl+X
sudo systemctl restart radioverket
```

Viktigast:

| Inställning | Betyder |
|---|---|
| `RADIOVERKET_PIN` | Din PIN-kod. Byt gärna till något eget (minst 4 tecken, inte 1234). |
| `RADIOVERKET_MODE` | `mock` = testläge, `serial` = riktiga radion |
| `MAX_TX_SECONDS` | Längsta tillåtna sändning (sekunder) |
| `HEARTBEAT_TIMEOUT_SECONDS` | Hur snabbt sändningen släpps om uppkopplingen bryts |
| `RADIOVERKET_START_CHANNEL` | Vilken kanal som väljs när servern startar (t.ex. `K01`) |

## Del 3: Ändra kanalbanken (`channels.json`)

Varje kanal är en rad, till exempel:

```json
{"id": "K01", "namn": "Kanal 1", "grupp": "69 MHz · 25 W", "tx_mhz": 69.0125, "rx_mhz": 69.0125, "max_w": 25, "tx_allowed": true, "radio_kanal": null, "kommentar": "..."}
```

- `tx_allowed`: `true` = får sända, `false` = bara lyssna.
- `radio_kanal`: kanalens nummer i radions egen programmering. Lämna `null` tills radion är inkopplad.
- Skriv `true`, `false` och `null` **utan** citattecken. Glöm inte kommatecknet mellan raderna.
- Starta om efteråt: `sudo systemctl restart radioverket`. Blir det fel i filen står det exakt vilken rad i loggen.

## Bra kommandon

| Vad | Kommando |
|---|---|
| Se om servern går | `systemctl status radioverket` |
| Se loggen live | `journalctl -u radioverket -f` |
| Starta om | `sudo systemctl restart radioverket` |
| Stoppa | `sudo systemctl stop radioverket` |
| Uppdatera till senaste versionen | `cd ~/radioverket && git pull && sudo systemctl restart radioverket` |
| Köra testerna | `.venv/bin/pip install -r requirements-dev.txt && .venv/bin/python -m pytest -q` |

Utifrån (mobilen på 4G, jobbet osv.): se [docs/FJARRATKOMST.md](../docs/FJARRATKOMST.md) – Tailscale, inga portar öppnas i routern.

---

## Del 4: Koppla in riktiga radion (senare)

**Ärligt läge:** NIRPL-manualen beskriver radions funktioner och knappar (t.ex. `Tx_Ls` = PTT, `ChStep` = kanal upp, tangenterna 0–9, M, S ...), men **inte** vilka bytes som går på sladden mellan Comline-boxen och radion, och inte baudrate. Därför:

- `nirpl.py` tillåter bara funktions- och tangentnamn som står i NIRPL-manualen (Appendix B och C).
- De riktiga bytes:en måste **spelas in** en gång, från Comline-servern på din Windows-dator (Wireshark + USBPcap), och läggas i `wire_map.json` (mall: `wire_map.example.json`).
- Utan `wire_map.json` skickar servern **ingenting** till radion i serieläge – den visar bara ett tydligt felmeddelande.

Steg för steg när radion står på bordet:

1. Koppla Comline-boxens USB till Pi:n och kontrollera att den syns: `ls /dev/ttyUSB*`
2. Spela in protokollet (det gör vi tillsammans – se `TECHNICAL_REFERENCE` avsnitt 5 i forskningsmappen).
3. Spara inspelningen som `pi-server/wire_map.json`, fyll i rätt `RADIOVERKET_BAUD` och `radio_kanal` för dina kanaler.
4. Sätt `RADIOVERKET_MODE=serial` i `.env` och starta om.
5. Testa först på en kanal med låg effekt och en konstlast/dummy load.

Att kontrollera med riktig hårdvara (står markerat i koden): baudrate/paritet, alla bytes i `wire_map.json`, sekvensen för kanalval och hur radions svar ska tolkas.

> Sänd bara på frekvenser och med effekt som du har rätt att använda.
