#!/usr/bin/env python3
"""Lyssnar (BARA läser) på serieporten och skriver ut allt som hex med tidsstämpel.

Bra för att se vad Comline-boxen/radion skickar när du trycker på knappar på
manöverenheten. Skickar aldrig något till radion.

  .venv/bin/python tools/serial_monitor.py /dev/ttyUSB0 9600
"""
import sys
import time

import serial


def main() -> None:
    port = sys.argv[1] if len(sys.argv) > 1 else "/dev/ttyUSB0"
    baud = int(sys.argv[2]) if len(sys.argv) > 2 else 9600
    print("Lyssnar på %s @ %d baud – Ctrl+C avslutar" % (port, baud))
    with serial.Serial(port, baud, timeout=0.05) as s:
        t0 = time.monotonic()
        while True:
            data = s.read(256)
            if data:
                print("%9.3f  %s" % (time.monotonic() - t0, data.hex(" ")), flush=True)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
