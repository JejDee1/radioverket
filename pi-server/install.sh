#!/usr/bin/env bash
# =====================================================================
#  Radioverket – installation på Raspberry Pi (Raspberry Pi OS)
#  Kör från mappen pi-server:   bash install.sh
# =====================================================================
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_USER="${SUDO_USER:-$USER}"
cd "$DIR"

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }

if [ "$(id -u)" -eq 0 ] && [ -z "${SUDO_USER:-}" ]; then
  echo "Kör som vanlig användare (t.ex. pi), inte som root: bash install.sh"; exit 1
fi

say "1/6 Installerar systempaket (python, ljud, serieport)"
sudo apt-get update -y
sudo apt-get install -y python3 python3-venv python3-pip libportaudio2 alsa-utils curl

say "2/6 Skapar Python-miljö (.venv)"
python3 -m venv "$DIR/.venv"
"$DIR/.venv/bin/pip" install --upgrade pip
"$DIR/.venv/bin/pip" install -r "$DIR/requirements.txt"

say "3/6 Skapar inställningsfilen .env"
NEW_PIN=""
if [ ! -f "$DIR/.env" ]; then
  cp "$DIR/.env.example" "$DIR/.env"
  NEW_PIN="$("$DIR/.venv/bin/python" -c 'import secrets;print("".join(secrets.choice("0123456789") for _ in range(6)))')"
  SECRET="$("$DIR/.venv/bin/python" -c 'import secrets;print(secrets.token_hex(32))')"
  sed -i "s/^RADIOVERKET_PIN=.*/RADIOVERKET_PIN=$NEW_PIN/" "$DIR/.env"
  sed -i "s/^RADIOVERKET_TOKEN_SECRET=.*/RADIOVERKET_TOKEN_SECRET=$SECRET/" "$DIR/.env"
  chmod 600 "$DIR/.env"
else
  echo ".env finns redan – rör den inte."
fi

say "4/6 Ger $RUN_USER behörighet till serieport och ljud"
sudo usermod -aG dialout,audio "$RUN_USER"

say "5/6 Installerar systemd-tjänsten radioverket"
sed -e "s#__USER__#$RUN_USER#g" -e "s#__DIR__#$DIR#g" "$DIR/radioverket.service" | sudo tee /etc/systemd/system/radioverket.service >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable radioverket
sudo systemctl restart radioverket

say "6/6 Kontrollerar att servern svarar"
PORT="$(grep -E '^RADIOVERKET_PORT=' "$DIR/.env" | cut -d= -f2 || true)"; PORT="${PORT:-8080}"
ok=""
for _ in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 1
done

IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
TS_IP="$(tailscale ip -4 2>/dev/null | head -n1 || true)"
echo
if [ -n "$ok" ]; then echo "✅ Radioverket är igång!"; else echo "⚠️  Servern svarar inte än. Se loggen: journalctl -u radioverket -f"; fi
echo "   Hemma:         http://$IP:$PORT/"
if [ -n "$TS_IP" ]; then echo "   Via Tailscale: http://$TS_IP:$PORT/"; fi
if [ -n "$NEW_PIN" ]; then
  echo
  echo "   Din PIN-kod är:  $NEW_PIN   (skriv upp den! Ändras i $DIR/.env)"
fi
echo
echo "   Läget är 'mock' (simulator) tills du ändrar RADIOVERKET_MODE=serial i .env."
