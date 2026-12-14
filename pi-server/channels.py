"""Läser och kontrollerar kanalbanken i channels.json."""
from __future__ import annotations

import json
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import List, Optional, Tuple

from radio_models import RadioModel, get_model

# Radioverket Aurora m/26 (Niros TRX3001 B) täcker 68–88 MHz (Technical data C50).
AURORA_BAND_MHZ = (68.0, 88.0)


class ChannelFileError(ValueError):
    pass


@dataclass
class Channel:
    id: str
    namn: str
    grupp: str
    tx_mhz: float
    rx_mhz: float
    max_w: float
    tx_allowed: bool
    radio_kanal: Optional[int] = None
    kommentar: str = ""

    def in_band(self, model: Optional[RadioModel] = None) -> bool:
        if model is None:
            lo, hi = AURORA_BAND_MHZ
            return lo <= self.tx_mhz <= hi
        return model.in_band(self.tx_mhz)

    def tx_permitted(self, model: Optional[RadioModel] = None) -> Tuple[bool, str]:
        """Sista spärren före sändning. Båda villkoren måste vara uppfyllda.
        model = radiomodellen som styrs (standard: Aurora) – bandspärren gäller per modell."""
        if self.tx_allowed is not True:
            return False, "Sändning är spärrad på %s (tx_allowed: false i channels.json)." % self.namn
        if not self.in_band(model):
            if model is None or model.id == "aurora":
                return False, "%s (%.4f MHz) ligger utanför Auroras band 68–88 MHz – sändning spärrad." % (self.namn, self.tx_mhz)
            return False, "%s (%.4f MHz) ligger utanför %s band %s – sändning spärrad." % (self.namn, self.tx_mhz, model.namn, model.band_text())
        return True, ""

    def to_dict(self, model: Optional[RadioModel] = None) -> dict:
        d = asdict(self)
        ok, reason = self.tx_permitted(model)
        d["tx_mojlig"] = ok
        d["tx_sparrorsak"] = reason
        return d


def load_channels(path: Path) -> List[Channel]:
    path = Path(path)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise ChannelFileError("Hittar inte kanalfilen %s" % path)
    except json.JSONDecodeError as e:
        raise ChannelFileError("Fel i %s rad %d kolumn %d: %s (kolla kommatecken och citattecken)" % (path.name, e.lineno, e.colno, e.msg))
    rows = data.get("kanaler") if isinstance(data, dict) else None
    if not isinstance(rows, list) or not rows:
        raise ChannelFileError("%s måste innehålla en lista \"kanaler\"." % path.name)
    out: List[Channel] = []
    seen = set()
    for i, r in enumerate(rows, 1):
        if not isinstance(r, dict):
            raise ChannelFileError("Kanal nr %d är inte ett objekt { ... }" % i)
        try:
            cid = str(r["id"]).strip()
            ch = Channel(
                id=cid,
                namn=str(r.get("namn", cid)),
                grupp=str(r.get("grupp", "")),
                tx_mhz=float(r["tx_mhz"]),
                rx_mhz=float(r.get("rx_mhz", r["tx_mhz"])),
                max_w=float(r.get("max_w", 25)),
                # Allt annat än exakt true räknas som spärrat.
                tx_allowed=(r.get("tx_allowed") is True),
                radio_kanal=(int(r["radio_kanal"]) if r.get("radio_kanal") not in (None, "") else None),
                kommentar=str(r.get("kommentar", "")),
            )
        except (KeyError, TypeError, ValueError) as e:
            raise ChannelFileError("Kanal nr %d i %s har fel/saknat fält: %s" % (i, path.name, e))
        if not cid:
            raise ChannelFileError("Kanal nr %d saknar id" % i)
        if cid in seen:
            raise ChannelFileError("Kanal-id %r finns två gånger i %s" % (cid, path.name))
        seen.add(cid)
        out.append(ch)
    return out
