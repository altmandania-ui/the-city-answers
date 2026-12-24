"""The city's list of schools, the search over it, and the six schools that already have a hand-made map."""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

from .hub import Hub
from .gis import SCHOOLS, Feature, fetch_layer
from .models import School
from .places import clean

# k_mosad in the city's list -> (the slug of the hand-made map, the name the site uses). Checked against the list by name and
# address; the city spells the last one "דיזינגוף (מאוחד עם שורשים)", so the site's spelling is searched as well.
KNOWN: dict[str, tuple[str, str]] = {
    "30015": ("school-arnon", "ארנון"),
    "30031": ("school-kochav-hatzafon", "כוכב הצפון"),
    "31401": ("school-bialik", "ביאליק"),
    "30262": ("school-shapira", "השכונתי שפירא"),
    "31468": ("school-nofim", "נופים"),
    "32250": ("school-dizengoff", "דיזנגוף"),
}
# The gate of each of the six, in grid metres (EPSG:2039): the gate marked on its hand-made map (src/sheets/worlds/<slug>.ts),
# taken back to the grid through that map's fit (scripts/sheets/georef.py; every fit is under half a metre). The city's own
# point for a school falls inside its building, 14 to 88 m from these gates.
KNOWN_GATE: dict[str, tuple[float, float]] = {
    "30015": (179838.5, 666199.2),
    "30031": (179934.5, 667647.1),
    "31401": (178640.7, 662660.4),
    "30262": (179325.1, 662264.3),
    "31468": (179065.3, 661172.9),
    "32250": (179263.4, 661272.1),
}
ELEMENTARY = "יסודי"

_FINALS = str.maketrans("ךםןףץ", "כמנפצ")
_QUOTES = re.compile("[\"'`׳״’‘“”]")
_SEPARATORS = re.compile(r"[\-־–—.,()/\s]+")
# words people put before a school's name; quotes are gone by the time this is read (בי"ס -> ביס, ביה"ס -> ביהס)
_PREFIX = re.compile(r"^(בית ה?ספר|ביה?ס)( ה?יסודי)? ")


@dataclass(frozen=True)
class SchoolRecord:
    school: School
    east: float
    north: float


def normalise(text: str) -> str:
    """Lower case, no diacritics or quotes, hyphens and punctuation as single spaces, final letters as regular ones."""
    plain = "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c))
    plain = _QUOTES.sub("", plain.lower())
    return _SEPARATORS.sub(" ", plain).strip().translate(_FINALS)


def query_words(text: str) -> list[str]:
    """what was typed, as words to look for: normalised, without a leading "בית ספר" or "בי״ס" """
    return _PREFIX.sub("", normalise(text) + " ").split()


def _slips(word: str) -> int:
    """how many typing slips a word may have and still match: none under 4 letters, 1 from 4, 2 from 7"""
    return 0 if len(word) < 4 or word.isdigit() else 1 if len(word) < 7 else 2


def distance(a: str, b: str, limit: int) -> int:
    """the edit distance between two words (letters added, dropped or swapped for another), or limit + 1 when it is more"""
    if abs(len(a) - len(b)) > limit:
        return limit + 1
    row = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        new = [i]
        for j, cb in enumerate(b, 1):
            new.append(min(row[j] + 1, new[j - 1] + 1, row[j - 1] + (ca != cb)))
        if min(new) > limit:
            return limit + 1
        row = new
    return min(row[-1], limit + 1)


def _near_word(word: str, hay: list[str]) -> int | None:
    """The fewest slips with which the typed word is the start of one of the school's words, or None when it is too many.
    The start, because the exact tier matches inside words too: "נורדאו" is one slip from the start of "נורדוי"."""
    limit = _slips(word)
    if not limit:
        return None
    best = limit + 1
    for h in hay:
        for size in range(max(1, len(word) - limit), min(len(h), len(word) + limit) + 1):
            best = min(best, distance(word, h[:size], limit))
    return best if best <= limit else None


def _texts(record: SchoolRecord) -> tuple[list[str], str]:
    """the school's names (the city's, and the site's for the six), and everything searched: names, street, house"""
    s = record.school
    names = [n for n in (normalise(s.name), normalise(KNOWN.get(s.id, ("", ""))[1])) if n]
    return names, " ".join([*names, normalise(s.street or ""), s.house or ""])


def _has(word: str, hay: str) -> bool:
    """a number must be a whole word (the house number 1 is not in 19); letters may be part of a word"""
    return word in hay.split() if word.isdigit() else word in hay


def search(records: list[SchoolRecord], q: str | None) -> list[SchoolRecord]:
    """Schools that hold every typed word, in any order, in the name, the street or the house number. Those whose name starts
    with what was typed come first, then those with every word in the name, then the rest.
    When no school holds every word, the schools that hold them with small misspellings are given instead, each marked `approx`.
    An empty query gives every school, by name."""
    by_name = sorted(records, key=lambda r: (normalise(r.school.name), r.school.id))
    words = query_words(q or "")
    if not words:
        return by_name
    query = " ".join(words)
    exact = []
    for r in by_name:
        names, hay = _texts(r)
        if all(_has(w, hay) for w in words):
            rank = 0 if any(n.startswith(query) for n in names) else 1 if any(all(_has(w, n) for w in words) for n in names) else 2
            exact.append((rank, r))
    if exact:
        return [r for _, r in sorted(exact, key=lambda t: t[0])]
    close = []
    for r in by_name:
        _, hay = _texts(r)
        slips = [0 if _has(w, hay) else _near_word(w, hay.split()) for w in words]
        if all(s is not None for s in slips):
            close.append((sum(slips), SchoolRecord(r.school.model_copy(update={"approx": True}), r.east, r.north)))
    return [r for _, r in sorted(close, key=lambda t: t[0])]


def record_of(feature: Feature) -> SchoolRecord | None:
    a, g = feature["a"], feature["g"] or {}
    if a.get("k_mosad") is None or not isinstance(g.get("x"), (int, float)) or not isinstance(g.get("y"), (int, float)):
        return None
    sid = str(a["k_mosad"])
    house = a.get("ms_bait")
    school = School(id=sid, name=clean(a.get("shem_mosad")) or sid, street=clean(a.get("shem_rechov")), house=str(house) if house not in (None, 0, "") else None,
                    stage=clean(a.get("t_shlav_chinuch")), kind=clean(a.get("t_sug_chinuch")), known=KNOWN.get(sid, (None, ""))[0])
    return SchoolRecord(school, float(g["x"]), float(g["y"]))


async def load_schools(hub: Hub) -> list[SchoolRecord] | None:
    """every school of the city's list; None when the list could not be had at all"""
    layer = await fetch_layer(hub, SCHOOLS)
    return [r for f in layer.features if (r := record_of(f))] if layer.ok else None
