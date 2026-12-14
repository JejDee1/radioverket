# Hytera MD785 / MD785G / MD785i – teknisk referens för Radioverket

Sammanställt 2026-12-14 för Radioverket (simulator + Pi-server). Allt nedan har en källa. Det som inte är bekräftat är märkt **KONTROLLERA/mät** eller **inferens**. Inga stift eller värden är påhittade.

## Källor

| # | Källa | Typ |
|---|---|---|
| S1 | Hytera, *DMR Mobile MMP10 & MAP26 Interface Specification* v1.10 (2012/2013), delad via repeater-builder (groups.io): https://groups.io/g/repeater-builder/attachment/205285/1/Hytera%20DMR%20Mobile%20MMP10%20_%20MAP26%20Interface%20Specification.pdf | Tillverkarens gränssnittsspecifikation (MD78X/MD78XG) |
| S2 | Hytera MD-78x(G) gränssnittsdokument + tysk ritning "USB-Programmierkabel für RD985 + MD785" (2011): https://www.radiomanual.info/schemi/Surplus_Civil/Hytera_MD-78x_G_programming_cable.pdf | Tillverkarens dokument + kabelritning |
| S3 | Hytera MD785/MD785G-broschyr 20101027R2V1 (EN): https://twowayradiosuk.co.uk/pdf-docs/hytera/MD785%20DMR%20Mobile%20Radio.pdf | Tillverkarens datablad |
| S4 | RigPix: https://www.rigpix.com/protrx/hytera_md785.htm | Sammanställning |
| S5 | Hytera South Africa, MD785i: https://hytera.co.za/products/md785i | Återförsäljare / tillverkare |
| S6 | Hytera MD785 Owner's Manual (manualzilla): https://manualzilla.com/doc/5687974/hytera-md785-digital-mobile-licensed-radio-user-manual | Bruksanvisning |
| S7 | Linux-kernelpatch "rndis_host: support Hytera digital radios" (T. Toye, testad med MD785G): https://marc.info/?l=linux-kernel&m=164105768413254&q=raw | Utvecklare, testat |
| S8 | Hytera PC47 (Hytera US / EU): https://www.hytera.us/accessories/pc47-programming-cable/ | Tillverkare |
| S9 | Digirig-forum "Cable for Hytera HM785HG" (2025): https://forum.digirig.net/t/cable-for-hytera-hm785hg/9485 | Forum. Avser **HM785**, inte MD785, och är märkt "need to confirm". Används **inte** för MD785. |

## Varianter
- **MD785**: grundmodellen (S3, S4).
- **MD785G**: samma radio med GPS och separat GPS-antenn (S3, S4, S5).
- **MD785i**: förbättrad efterföljare (S5). Hytera anger "Discontinuation Date: March 31st, 2024" (S5). Hytera EU listar också MD785/MD785G/MD785i som kompatibla med programmeringskabeln PC47 (S8).

## Grunddata

| Parameter | Värde | Källa |
|---|---|---|
| Typ | Professionell DMR-mobilradio (ETSI TS 102 361-1, -2, -3), DMR + analog FM | S3, S5 |
| Bandversioner | VHF 136–174 MHz · UHF1 400–470 MHz · UHF3 350–400 MHz (RigPix nämner även 450–520 MHz) | S3, S5, S4 |
| Uteffekt | VHF high power 50 W / low power 25 W, UHF1 45 W / 25 W, UHF3 25 W | S3 |
| Om uteffekten | Broschyren anger "High/Low Power" som modellvarianter. RigPix anger låg effekt 5 W. **KONTROLLERA** hur många effektsteg som går att välja i CPS. | S3, S4 |
| Kanaler / zoner | MD785: 1024 kanaler, 64 zoner med högst 16 kanaler per zon. MD785i: 1024 kanaler, 64 zoner med 256 kanaler per zon. | S3, S6, S5 |
| Kanalavstånd | 12,5 / 20 / 25 kHz | S3 |
| Display | 2,0", 220×176 px, 262 000 färger, 4 rader, transflektiv | S3, S5 |
| Knappar | 7 programmerbara knappar (P1–P4 och tre till), OK/Meny, Tillbaka, Upp, Ned, strömbrytare, kombinerad volym-/kanalratt | S3, S6 |
| Vocoder | AMBE++ eller SELP | S3 |
| Signalering (analog) | HDC1200, DTMF, 2-ton, 5-ton | S3, S5 |
| Matning | 13,6 V ±15 %. Standby <0,6 A, RX <2 A, TX <12 A (45/50 W) | S3 |
| Mått / vikt | 60 × 174 × 200 mm, 1,7 kg | S3 |
| Inbyggd högtalare | 3 W enligt specifikationen (broschyrtexten säger "5W speaker"). Extern högtalare via DB26: max 10 W i 8 Ω. | S3, S1 |
| Kapsling | IP54, MIL-STD-810 C/D/E/F | S3 |
| Antennkontakt | Broschyren anger 50 Ω. RigPix anger BNC. **KONTROLLERA** kontakttypen på din radio. | S3, S4 |

## Frontpanel (bruksanvisning S6)
1. Volym-/kanalratt. Tryck växlar till kanalläge, och radion går tillbaka till volymläge efter 5 s.
2. LED-indikator.
3. Display.
4. OK/Meny.
5. Tillbaka.
6. Strömbrytare. **Håll** för att slå på, tryck för att stänga av.
7. Upp.
8. Ned.
9. Högtalare.
10. Programmerbara knappar P1–P4.
11. Mikrofonuttag (MMP10).
12. Mikrofonfäste.

Nödknappen är som standard programmerad som Emergency (S6). P-knapparna programmeras i CPS, till exempel för Zone Up/Down, effekt, Monitor, Squelch Off, Scan och Emergency. Korta och långa tryck kan få olika funktioner (S6).

Simulatorns knapplayout följer användarens referensfoto. Det fotot visar en röd och en grön knapp och en fyrvägs navigeringsknapp med OK i mitten. Hur dessa knappar motsvarar bruksanvisningens Tillbaka, OK, Upp och Ned är **inferens**.

## Bakre tillbehörskontakt – DB26 / "MAP26" (S1 och S2 stämmer överens)
Kontakten är en högdensitets-DB26 enligt kabelritningen i S2.

| Stift | Namn | Typ / nivå | Funktion |
|---|---|---|---|
| 1 | EXT_5V / VBUS | +5 V ut, max 500 mA | Spänning till tillbehöret när tillbehörskoden är 00, 01 eller 10 |
| 2 | GND | jord | |
| 3 | GP5_3 (**Chan_Act**) | GPIO, 5 V TTL | Funktionen väljs i CPS. Namnet "Chan_Act" (kanalaktivitet) talar för att stiftet kan användas som bärvågs-/squelchutgång (COR). Det är **inferens**, så programmera stiftet i CPS och **mät** |
| 4 | SW B+ | 13,2 V ut | Max ≤1 A enligt S1 och ≤1,5 A enligt S2. **KONTROLLERA** |
| 5 | External Alarm | 13 V switchutgång, ≤200 mA | Programmerbar (extern larmutgång eller PA-relä) |
| 6 | Power Ground | jord | |
| 7 | TX Audio (extern MIC) | analog in, ca 80 mV rms vid 60 % deviation | Används när extern PTT är nedtryckt. Förstärkningen ställs i CPS ("External MIC Gain") |
| 8 | RX Audio | analog ut, last >1 kΩ, ca 300 mV rms | RX-ljud. Förstärkningen ställs i CPS ("RX Gain") |
| 9 | SPK− | högtalare (differentiell) | Max 10 W i 8 Ω tillsammans med stift 18 |
| 10 | USB D+ | USB | Programmering och data |
| 11 | USB GND | jord | |
| 12 | GP5_2 (Monitor) | GPIO, 5 V TTL | Monitor som standard, kan ändras i CPS |
| 13 | ACC_IO2 | digital in, 5 V TTL | Tillbehörsidentifiering tillsammans med stift 15 |
| 14 | Emerg SW | digital in | Nödlarm, aktiv låg |
| 15 | ACC_IO3 | digital in, 5 V TTL | Tillbehörsidentifiering tillsammans med stift 13 |
| 16 | PRGM_IN_PTT | GPIO, 5 V TTL, aktiv låg | **PTT** som standard, kan ändras i CPS |
| 17 | Audio GND | ljudjord | |
| 18 | SPK+ | högtalare (differentiell) | |
| 19 | USB D− | USB | |
| 20 | GP5_8 | GPIO, 5 V TTL | Funktionen väljs i CPS |
| 21 | GND | jord | |
| 22 | GP5_7 | GPIO, 5 V TTL | Funktionen väljs i CPS |
| 23 | GP5_6 | GPIO, 5 V TTL | Funktionen väljs i CPS |
| 24 | AUX Audio Out 1 | analog ut, >1 kΩ, ca 300 mV rms | Extra ljudutgång (PA) |
| 25 | AUX Audio Out 2 | analog ut, >1 kΩ, ca 300 mV rms | Extra ljudutgång (PA) |
| 26 | Ign Sense | analog in, >7 V | Tändningsingång |

**GPIO-nivåer:** 5 V TTL med intern pull-up 4,7 kΩ till 5 V. Ingången räknas som låg under 0,7 V enligt S1. S2 anger "Input L <1,2 V, H >2,0 V" (S1, S2).

**Tillbehörskod (stift 15 och 13):**
- 00 = programmeringskabel enligt S2. S1 anger "Reserved".
- 01 = USB-host, radion talar med ett smart tillbehör.
- 10 = extern högtalare.
- 11 = inget tillbehör anslutet, radion är USB-slav. Det är standardläget.

**Fram och bak:** Främre och bakre PTT respektive MIC kan slås på och av fritt i CPS. Standard är främre PTT och främre MIC (S2). **Bakre PTT och TX-ljud måste alltså aktiveras i CPS** för ett interfacekort på DB26.

**Varning:** Forumtabellen för HM785 (S9) har en helt annan stiftordning, till exempel PTT på stift 2 och GND på stift 5. Den gäller inte MD785.

## Främre mikrofonkontakt – MMP10 (S1, S2)

| Stift | Funktion |
|---|---|
| 1 | Tillbehörsidentifiering 1 (3,3 V CMOS) |
| 2 | PTT in, aktiv låg |
| 3 | Lurljud ut (ca 600 mV rms, last >1 kΩ) |
| 4 | USB D− / seriell RX |
| 5 | GND |
| 6 | +5 V (EXT_5V/VBUS), max 500 mA |
| 7 | MIC in (ca 80 mV rms) |
| 8 | USB D+ / seriell TX |
| 9 | HOOK/Monitor in, aktiv låg |
| 10 | Tillbehörsidentifiering 2 |

## Programmering
- **Programvara:** Hytera CPS, Customer Programming Software (S6, S7).
- **Kablar:**
  - PC47 är en USB-kabel till 10-poligt mikrofonuttag (MMP10) med omkopplaren CPS/DL för programmering respektive firmware (S8).
  - PC40 är en programmeringskabel för DB26/USB (S5).
  - PC37 är en programmeringskabel med USB (S3).
- **Egen kabel enligt S2:**
  - DB26 bak: stift 10 = USB D+, stift 19 = USB D−, stift 11 = signaljord. USB +5 V ansluts inte.
  - MMP10 fram: stift 8 = D+, stift 4 = D−, stift 5 = jord.

## Styrprotokoll
- **"Radio to PC Network":** radion kan programmeras i CPS så att den blir ett nätverkskort över USB (RNDIS eller NCM). I CPS kryssar man i "Forward to PC" under Conventional > General Setting > Network och väljer "USB Network Communication Protocol" = RNDIS. USB-vendor-id är 0x238b. Linux stöder detta från patchen i S7, som är testad med MD785G.
- **Hytera ADK:** utvecklingskit och "DMR Application Protocol Specification" (HRNP, RCP med flera) från Hytera. Det kräver normalt ett utvecklaravtal med Hytera. Vilka RCP-kommandon som MD785 stöder, till exempel kanalbyte och PTT, är **KONTROLLERA**. Öppna projekt som philpem/hylink (för repeatrar) och OK-DMR/ok-dmrlib (HRNP/RCP-paket) finns, men de är **inte verifierade mot MD785**.
- **Enkel hobbyväg (rekommenderas att börja med):** använd DB26 bak.
  - PTT på stift 16, aktiv låg, via open-collector eller optokopplare.
  - RX-ljud från stift 8.
  - TX-ljud till stift 7.
  - Kanalaktivitet eller squelch från stift 3 (GP5_3/Chan_Act, **programmera och mät**).
  - Jord på stift 17 för ljud och stift 2/21 för logik.
  - Kanalbyte är inte möjligt via DB26 utan CPS-programmerade GPIO. Det som gäller för det i CPS är **KONTROLLERA**.

## Öppna frågor (mät/kontrollera på din radio)
1. Kan GP5_3 "Chan_Act" programmeras som squelch-/bärvågsutgång i din CPS-version, och vilken polaritet har den?
2. Vilken firmware och CPS-version har radion? Det avgör vilka GPIO-funktioner som finns.
3. Är det en VHF- eller UHF-version? Det står på typskylten.
4. Hur hög ström klarar SW B+ (stift 4): 1 A eller 1,5 A?
5. Vilken antennkontakt har radion?
6. Vilka RCP-funktioner kan nås via RNDIS utan ADK-licens?
