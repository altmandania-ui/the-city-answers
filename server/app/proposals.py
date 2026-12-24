"""The proposal rule: which catalog items to suggest at a school, and at which of its places.
An item is suggested where the kind of place it needs was found within 300 m. Nothing is scored.
Every need knows the sources it is read from, and "not found" is said only when all of them loaded."""
from __future__ import annotations

from collections.abc import Sequence

from .catalog import CATALOG, Item
from .gis import LAYER_NAMES
from .models import Place, ProposedLayer, Suggestion, Unplaced

SHOWN = 3  # the page shows this many places of an item, and opens the rest
# need -> the kinds of place that meet it
NEED_KINDS: dict[str, tuple[str, ...]] = {
    "crossing": ("crossing",), "site": ("site",), "shop": ("shop",), "garden": ("garden",), "gather": ("garden", "kinder"), "gate": ("gate",),
    "lamp": ("lamp",), "bollards": ("bollards",), "bench": ("bench",), "fence": ("fence",), "quiet": ("quiet",),
}
# need -> the sources it is read from, as the keys of `missing`. (Lamps fall back to OpenStreetMap where the city has none:
# that case is the key "lamps", handled in why_unplaced.)
NEED_SOURCES: dict[str, tuple[str, ...]] = {
    "crossing": ("osm",), "bench": ("osm",), "bollards": ("osm",), "fence": ("osm",), "lamp": ("city:997", "city:387"), "site": ("city:499",),
    "shop": ("city:925",), "garden": ("city:551", "city:696"), "gather": ("city:551", "city:696", "city:460"),
    "quiet": ("city:387", "city:925", "city:460"), "shade": ("city:574",), "gate": (),
}
# needs that say nothing about the kind of place (every street has a front and a sidewalk), as in the site's own rule
ANYWHERE = ("front", "sidewalk")
NO_DATA = {"turn": "אין בנתונים פניות של מסלול הליכה", "dropoff": "אין בנתונים מקום הורדה מרכב"}
NEEDS_ROUTE = "צריך מסלול הליכה"
NEED_NAME = {
    "crossing": "מעבר חצייה", "site": "אתר בנייה פעיל", "shop": "חנות", "garden": "גינה", "gather": "מקום שהייה (גינה או גן ילדים)",
    "lamp": "רחוב עם עמודי תאורה", "bollards": "שורת עמודונים", "bench": "ספסל", "fence": "גדר",
}
NOT_FOUND = {
    "crossing": "לא נמצא מעבר חצייה", "site": "לא נמצא אתר בנייה פעיל", "shop": "לא נמצאה חנות", "garden": "לא נמצאה גינה",
    "gather": "לא נמצא מקום שהייה (גינה או גן ילדים)", "lamp": "לא נמצא רחוב עם עמודי תאורה", "bollards": "לא נמצאה שורת עמודונים",
    "bench": "לא נמצא ספסל", "fence": "לא נמצאה גדר", "quiet": "לא נמצא קטע של 48 מ׳ בלי עסק", "gate": "לא נמצא שער",
}
WITH_SHADE = " עם עץ גדול עד 30 מ׳"
OSM_THINGS = {"crossing": "מעברי החצייה", "bench": "הספסלים", "bollards": "העמודונים", "fence": "הגדרות", "lamp": "עמודי התאורה"}
NO_CITY_LAMPS = "אין בנתוני העירייה עמודי תאורה באזור הזה"
QUIET_WHY = "כלל של המעצבות: קטע ארוך בלי עסק הוא סוג המקום של חלון הדייר ונישת הדייר"
FLOWERS = 214
FLOWERS_AT_GATE = "המונה עומד בשער; גדרות לא מופיעות בנתונים"
FLOWERS_NO_OSM = "המונה עומד בשער; הגדרות מ־OpenStreetMap לא נטענו"
# (need, kind of place) -> why a place of that kind fits: the matching rule and the data, nothing more
FIT: dict[tuple[str, str], str] = {
    ("crossing", "crossing"): "תוכנן למעבר חצייה.",
    ("site", "site"): "תוכנן לגדר של אתר בנייה.",
    ("shop", "shop"): "תוכנן לחנות בדרך.",
    ("garden", "garden"): "תוכנן לגינה.",
    ("gather", "garden"): "תוכנן למקום ששוהים בו, כמו גינה.",
    ("gather", "kinder"): "תוכנן למקום ששוהים בו, כמו הכניסה לגן ילדים.",
    ("gate", "gate"): "תוכנן לשער בית הספר.",
    ("lamp", "lamp"): "תוכנן לעמודי תאורה, ויש כאן כמה ברצף.",
    ("bollards", "bollards"): "תוכנן לשורת עמודונים נגד חניה.",
    ("bench", "bench"): "אפשר לצבוע את הספסל שכבר עומד כאן.",
    ("fence", "fence"): "תוכנן לגדרות לאורך הדרך.",
    ("quiet", "quiet"): "הוצע לכאן כי זה קטע ארוך בלי עסק.",
}
FIT_SHADE = " יש עץ גדול עד 30 מ׳."
FIT_FLOWERS_GATE = "המונה של ההליכות עומד בשער."


def pick(places: Sequence[Place]) -> list[Place]:
    """The places of an item, in the order to show them. The page shows the first three and opens the rest.

    The whole prioritisation is here, for a product manager to change:
      1. fast crossings first, then the nearest to the school;
      2. one place a kind a street (by the nearest street's name) comes before a second place of the same street, so three
         benches of one street do not fill the first three;
      3. then every other place, in the order of 1.
    """
    ordered = sorted(places, key=lambda p: (not p.fast, p.metres, p.id))
    seen: set[tuple[str, str]] = set()
    first: list[Place] = []
    rest: list[Place] = []
    for p in ordered:
        key = (p.kind, p.street or p.id)
        (rest if key in seen else first).append(p)
        seen.add(key)
    return first + rest


def fitting(item: Item, places: Sequence[Place]) -> list[Place]:
    """the places that are the kind this item needs; an item that also needs shade takes only places known to have a big tree"""
    kinds = {k for need in item.need for k in NEED_KINDS.get(need, ())}
    return [p for p in places if p.kind in kinds and (p.shade is True or "shade" not in item.need)]


def _kind_need(item: Item) -> str | None:
    """the need that says what kind of place the item stands at"""
    return next((n for n in item.need if n not in ANYWHERE and n != "shade"), None)


def why_placed(item: Item, count: int) -> str:
    need = _kind_need(item)
    if need == "gate":
        return "עומד בשער בית הספר"
    if need == "quiet":
        return f"{QUIET_WHY}; יש {count} עד 300 מ׳"
    name = NEED_NAME[need or ""] + (WITH_SHADE if "shade" in item.need else "")
    tail = "; המונה עומד בשער" if item.item == FLOWERS else ""
    return f"צריך {name}, ויש {count} עד 300 מ׳{tail}"


def not_loaded(item: Item, missing: Sequence[str]) -> str | None:
    """the reason to give when a source this item is read from did not load; None when all of them did"""
    need = _kind_need(item)
    if need is None or need not in NEED_SOURCES:
        return None
    sources = [*NEED_SOURCES[need], *(NEED_SOURCES["shade"] if "shade" in item.need else ())]
    if need == "lamp" and "lamps" in missing:  # the city has no lamp posts here, so they were looked for in OpenStreetMap
        sources.append("osm")
    down = [s for s in sources if s in missing]
    if not down:
        return None
    if down[0] == "osm":
        prefix = f"{NO_CITY_LAMPS}, ו" if need == "lamp" else ""
        return f"{prefix}{OSM_THINGS[need]} מ־OpenStreetMap לא נטענו"
    return f"נתוני העירייה ({LAYER_NAMES[int(down[0].split(':')[1])]}) לא נטענו"


def why_unplaced(item: Item, missing: Sequence[str]) -> str:
    need = _kind_need(item)
    if need is None:
        return NEEDS_ROUTE
    if need in NO_DATA:
        return NO_DATA[need]
    failed = not_loaded(item, missing)
    if failed:
        return failed
    if need == "lamp" and "lamps" in missing:
        return NO_CITY_LAMPS
    return f"{NOT_FOUND[need]}{WITH_SHADE if 'shade' in item.need else ''} עד 300 מ׳"


def fit_of(item: Item, places: Sequence[Place]) -> dict[str, str]:
    need = _kind_need(item) or ""
    tail = FIT_SHADE if "shade" in item.need else ""
    return {kind: FIT[need, kind] + tail for kind in dict.fromkeys(p.kind for p in places) if (need, kind) in FIT}


def _card(item: Item, why: str) -> dict[str, object]:
    return dict(item=item.item, name=item.name, img=item.img, layers=[*item.layers, *(layer for layer, _ in item.proposed)],
                proposedLayers=[ProposedLayer(layer=layer, why=reason) for layer, reason in item.proposed], need=list(item.need), why=why,
                code=item.code, today=item.today, sentence=item.sentence)


def propose(places: Sequence[Place], missing: Sequence[str], catalog: Sequence[Item] = CATALOG) -> tuple[list[Suggestion], list[Unplaced]]:
    """Every catalog item, either suggested at places or listed as unplaced with the reason.
    Suggestions are ordered: the gate's items first, then by the distance of each one's nearest place (of all the places
    that fit it: a far fast crossing is shown first, and does not push the item down the list)."""
    nearest: dict[int, int] = {}
    gates = [p for p in places if p.kind == "gate"]
    suggestions: list[Suggestion] = []
    unplaced: list[Unplaced] = []
    for item in catalog:
        found = pick(fitting(item, places))
        if found:
            suggestions.append(Suggestion(**_card(item, why_placed(item, len(found))), places=[p.id for p in found], more=max(0, len(found) - SHOWN),
                                          fit=fit_of(item, found)))
            nearest[item.item] = min(p.metres for p in found)
        elif item.item == FLOWERS and gates:
            why = FLOWERS_NO_OSM if "osm" in missing else FLOWERS_AT_GATE
            suggestions.append(Suggestion(**_card(item, why), places=[gates[0].id], more=0, fit={"gate": FIT_FLOWERS_GATE}))
            nearest[item.item] = gates[0].metres
        else:
            unplaced.append(Unplaced(**_card(item, why_unplaced(item, missing))))
    suggestions.sort(key=lambda s: ("gate" not in s.need, nearest[s.item], s.item))
    return suggestions, unplaced
