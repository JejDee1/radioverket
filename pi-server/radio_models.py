"""Radiomodeller som Pi-servern kan styra, med bandspärr per modell.

Bandgränserna kommer ur tillverkarens data (se docs/HYTERA_MD785.md och
c52-research för Aurora). Sändning tillåts bara om kanalens TX-frekvens ligger
inom något av modellens band – oavsett vad channels.json säger.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Tuple


@dataclass(frozen=True)
class RadioModel:
    id: str
    namn: str
    band_mhz: Tuple[Tuple[float, float], ...]
    seriell_drivrutin: bool  # finns en riktig drivrutin (inte bara mock)?
    kalla: str

    def in_band(self, mhz: float) -> bool:
        return any(lo <= mhz <= hi for lo, hi in self.band_mhz)

    def band_text(self) -> str:
        return " / ".join("%g–%g MHz" % (lo, hi) for lo, hi in self.band_mhz)

    def to_dict(self) -> dict:
        return {"id": self.id, "namn": self.namn, "band": self.band_text(), "seriell_drivrutin": self.seriell_drivrutin}


MODELS: Dict[str, RadioModel] = {
    "aurora": RadioModel("aurora", "Radioverket Aurora m/26 (Niros TRX3001 B)", ((68.0, 88.0),), True,
                         "Technical data C50 (c52-research)"),
    # Hytera MD785 / MD785G / MD785i – bandversioner enligt Hyteras broschyr och rigpix.com.
    # Bara mock-läge: ingen styrdrivrutin finns ännu (se docs/HYTERA_MD785.md).
    "md785-vhf": RadioModel("md785-vhf", "Hytera MD785 VHF", ((136.0, 174.0),), False, "Hytera MD785-broschyr"),
    "md785-uhf1": RadioModel("md785-uhf1", "Hytera MD785 UHF1", ((400.0, 470.0),), False, "Hytera MD785-broschyr"),
    "md785-uhf3": RadioModel("md785-uhf3", "Hytera MD785 UHF3", ((350.0, 400.0),), False, "Hytera MD785-broschyr"),
}
DEFAULT_MODEL = "aurora"


def get_model(model_id: str) -> RadioModel:
    m = MODELS.get((model_id or DEFAULT_MODEL).strip().lower())
    if m is None:
        raise ValueError("Okänd radiomodell %r. Välj en av: %s" % (model_id, ", ".join(MODELS)))
    return m
