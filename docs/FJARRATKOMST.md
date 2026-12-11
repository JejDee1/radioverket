# Fjärråtkomst till Radioverket med Tailscale

Så här når du Radioverket på Raspberry Pi:n **säkert från mobilen eller datorn när du inte är hemma** – utan att öppna några portar i routern.

## Vad är Tailscale?

Tailscale bygger ett privat, krypterat nätverk mellan *dina egna* enheter. Pi:n, mobilen och datorn får varsin fast adress (t.ex. `100.101.102.103`) som bara fungerar för enheter som är inloggade på **ditt** Tailscale-konto. För andra på internet syns Radioverket inte alls.

Det är gratis för privat bruk (upp till många enheter).

---

## Steg 1 – Skapa ett konto

1. Gå till **https://tailscale.com** och klicka **Get started**.
2. Logga in med t.ex. ditt Google-konto.

## Steg 2 – Installera på Raspberry Pi:n

Öppna terminalen på Pi:n och kör:

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
```

Det visas en länk. Öppna den i webbläsaren (på valfri enhet) och logga in med samma konto. Klart!

Se Pi:ns Tailscale-adress:

```bash
tailscale ip -4
```

Skriv upp adressen (börjar med `100.`).

**Tips:** I Tailscales webbpanel (https://login.tailscale.com/admin/machines), klicka på de tre prickarna vid Pi:n → **Disable key expiry**, så att Pi:n inte loggas ut efter några månader.

## Steg 3 – Installera på mobilen

1. Ladda ner appen **Tailscale** (App Store / Google Play).
2. Logga in med **samma konto**.
3. Slå på reglaget så att den är ansluten.

## Steg 4 – Installera på datorn (valfritt)

Ladda ner från **https://tailscale.com/download**, installera och logga in med samma konto.

## Steg 5 – Öppna Radioverket

Med Tailscale påslaget på mobilen, öppna i webbläsaren:

```
http://100.x.y.z:8080/
```

(byt `100.x.y.z` mot Pi:ns adress från steg 2). Logga in med din PIN-kod.

Fungerar det kan du lägga till sidan på hemskärmen (Safari: Dela → *Lägg till på hemskärmen*, Chrome: ⋮ → *Lägg till på startskärmen*).

---

## Extra: säker https-adress (behövs för mikrofonen)

Webbläsare släpper bara fram mikrofonen på **https**-sidor. Tailscale kan ge Pi:n en riktig https-adress som bara fungerar i ditt nätverk:

1. I Tailscales webbpanel: **DNS** → slå på **MagicDNS** och **HTTPS Certificates**.
2. På Pi:n:
   ```bash
   sudo tailscale serve --bg 8080
   ```
3. Kommandot visar en adress i stil med `https://raspberrypi.tail1234.ts.net/`. Använd den i stället – nu fungerar även "Skicka mikrofonljud vid sändning".

Stäng av igen med `sudo tailscale serve reset`.

> Använd **inte** `tailscale funnel` – det gör sidan öppen för hela internet.

---

## Säkerhetstips

1. **Byt PIN-kod.** Öppna `pi-server/.env` och ändra `RADIOVERKET_PIN` till något bara du vet (minst 4 tecken, gärna 6–8 siffror). Starta om: `sudo systemctl restart radioverket`.
2. **Håll sändspärrarna stränga.** Låt `"tx_allowed": false` stå kvar på alla kanaler du inte har rätt att sända på. Servern vägrar sända på dem, och kanaler utanför 68–88 MHz kan aldrig sända.
3. **Öppna aldrig port 8080 i routern.** Använd bara Tailscale.
4. **Låt vakthunden vara på.** `MAX_TX_SECONDS` (60) och `HEARTBEAT_TIMEOUT_SECONDS` (3) gör att sändningen släpps om mobilen tappar täckning.
5. **Rensa bort gamla enheter** i Tailscale-panelen om du tappar eller byter mobil – då kommer den inte åt Pi:n längre.
6. **Byt nyckel om något känns fel.** Ändra `RADIOVERKET_TOKEN_SECRET` i `.env` till ny slumpad text och starta om – då loggas alla ut direkt. Ny nyckel: `python3 -c "import secrets;print(secrets.token_hex(32))"`
7. **Uppdatera Pi:n** då och då: `sudo apt update && sudo apt full-upgrade`.

## Felsökning

| Problem | Lösning |
|---|---|
| Sidan laddar inte | Är Tailscale-appen påslagen? Kör `tailscale status` på Pi:n. |
| "Fel PIN-kod" | Kolla `RADIOVERKET_PIN` i `.env`. Efter 5 fel får du vänta 60 sekunder. |
| Servern svarar inte | `systemctl status radioverket` och `journalctl -u radioverket -f` på Pi:n. |
| Mikrofonen fungerar inte | Använd https-adressen från *tailscale serve* ovan. |
