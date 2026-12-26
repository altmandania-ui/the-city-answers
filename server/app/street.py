"""What really stands in the streets around a school, for the walk in three dimensions: each thing where the city (or
OpenStreetMap) has it, and nothing that was made up. A layer that did not load is named in `missing`, never shown as empty."""
from __future__ import annotations

import asyncio
import json
import math
from pathlib import Path

from shapely.geometry import LineString, Point
from shapely.geometry.base import BaseGeometry

from . import gis
from .geometry import Frame, Near, clipped_lines, lines_of, point_of, polygon_of, polygons_in
from .hub import Hub
from .lots import ground_of
from .models import Barrier, Bikeway, Crossing, Crown, Height, Number, Shop, Street, Thing, Tree
from .osm import Osm, fetch_osm
from .places import clean

# layer -> (what it is, the field that counts, the field that names)
SIMPLE: dict[int, tuple[str, str | None, str | None]] = {
    gis.HYDRANTS: ("hydrant", None, None), gis.STOPS: ("stop", None, "stop_name"), gis.BIKES: ("bikes", None, None), gis.RECYCLING: ("recycling", "ms_mechalim", None),
    gis.BOARDS: ("board", None, None), gis.SIGNALS: ("signal", None, None), gis.TOILETS: ("toilet", None, None), gis.WATER: ("water", None, None),
    gis.SCULPTURES: ("sculpture", None, "shem_pesel"), gis.MONUMENTS: ("monument", None, "Name"), gis.MOTOS: ("moto", "ms_mekomot", None), gis.SCOOTERS: ("scooter", None, None),
    gis.FITNESS: ("fitness", None, None), gis.CATS: ("cats", None, None), gis.NESTS: ("nest", None, None), gis.SHELTERS: ("shelter", None, None), gis.PHONES: ("phone", None, None),
}
LAYERS = (gis.POLES, *SIMPLE, gis.TREES, gis.BUSINESSES, gis.BUILDINGS, gis.NUMBERS, gis.BIKEWAYS, gis.PLOTS, gis.STREETS)
PAINTED = [Point(p) for p in json.loads((Path(__file__).resolve().parents[1] / "data/crossings.json").read_text())["crossings"]]  # seen in the city's aerial photo
ONE_ZEBRA_M = 5.0  # a painted crossing this near a mapped one is that one
LIT_M = 20.0  # a crossing this near a junction with a light is part of it
SAME_M = 1.0  # two records of one thing this near each other are one thing
OWN_CROWN_M = 3.0  # a listed tree this near a crown is that crown's tree
ONE_TREE_M2 = 90  # a crown shape bigger than this is several trees that touch
STEP_M = 7.0
TALLEST_M = 260

# the city's tree names, by the shape they have in the street. First match wins.
TREES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("fan-palm", ("וושינגטוניה", "סבל", "לטניה")), ("palm", ("תמר", "קוקוס", "דקל", "צייקס")), ("cypress", ("ברוש",)), ("pine", ("אורן", "אראוקריה", "קזוארינה", "אשל")),
    ("ficus", ("פיקוס",)), ("jacaranda", ("סיגלון",)), ("flame", ("צאלון", "אלמוגן")), ("olive", ("זית",)),
)
# the kinds of business that have a window on the street, in the few words of a sign. First match wins; the rest have none.
SHOPS: tuple[tuple[str, str, str], ...] = (
    ("בתי קפה ומסעדות", "קפה ואוכל", "food"), ("מזנונים", "מזנון", "food"), ("גלידריה", "גלידה", "food"), ("הכנה וממכר מיצים", "מיצים", "food"), ("מסחר בדברי מאפה", "מאפייה", "food"),
    ("חנות מכולת", "מכולת", "grocery"), ("סופר מרקט", "סופר", "grocery"), ("מסחר בפירות וירקות", "ירקות ופירות", "grocery"), ("מסחר במזון", "מזון", "grocery"),
    ("קיוסקים", "קיוסק", "grocery"), ("חנויות דגים ואיטליזים", "קצבייה ודגים", "grocery"), ("מסחר במשקאות", "משקאות", "grocery"), ("דוכני מפעל הפיס", "פיס", "grocery"),
    ("מסחר בפרחים", "פרחים", "shop"), ("מסחר בספרים", "ספרים", "shop"), ("מסחר בצעצועים", "צעצועים ומתנות", "shop"), ("מסחר בביגוד", "בגדים", "shop"), ("מסחר בנעליים", "נעליים", "shop"),
    ("מסחר בתכשיטים", "תכשיטים", "shop"), ("מסחר באופטיקה", "משקפיים", "shop"), ("מסחר במחשבים", "מחשבים וטלפונים", "shop"), ("מסחר בצרכי בניין", "חומרי בניין", "shop"),
    ("מסחר בדברי אומנות", "אומנות", "shop"), ("מסחר וציוד לבעלי חיים", "חיות מחמד", "shop"), ("מסחר בצורכי משרד", "כלי כתיבה", "shop"), ("מסחר בצרכי פנאי", "ספורט ופנאי", "shop"),
    ("מסחר במוצרי קוסמטיקה", "קוסמטיקה", "shop"), ("מסחר במוצרי וצרכי חשמל", "חשמל", "shop"), ("מסחר בכלי תחבורה", "כלי רכב", "shop"), ("מסחר בתיקים", "תיקים", "shop"),
    ("מסחר ברהיטים", "רהיטים", "shop"), ("כל בו", "כלי בית", "shop"), ("מסחר קמעוני", "חנות", "shop"),
    ("מספרה", "מספרה", "care"), ("מכוני יופי", "מכון יופי", "care"), ("בית מרקחת", "בית מרקחת", "care"), ("מכבסה", "מכבסה", "care"), ("מרפאות לבעלי חיים", "וטרינר", "care"),
    ("סניף בנק", "בנק", "service"), ("סניף דואר", "דואר", "service"),
)


def tree_kind(name: str | None) -> str:
    return next((kind for kind, words in TREES if name and any(w in name for w in words)), "round")


def shop_of(use: str | None) -> tuple[str, str] | None:
    return next(((says, group) for starts, says, group in SHOPS if use and use.startswith(starts)), None)


def pole_kind(sort: str | None) -> str:
    """the electric company's poles carry wires; the lamps in a wall have no pole"""
    return "wall-lamp" if sort and "קיר" in sort else "wire" if sort and "חח" in sort else "lamp"


def _count(value: object) -> int | None:
    try:
        n = int(float(str(value)))
    except ValueError:
        return None
    return n if 0 < n < 100 else None


def things_of(layers: dict[int, gis.Layer], osm: Osm | None, frame: Frame) -> list[Thing]:
    out: list[Thing] = []
    taken: dict[str, list[tuple[float, float]]] = {}

    def add(kind: str, p: Point | None, n: int | None = None, name: str | None = None) -> None:
        if p is None or not frame.box.contains(p) or any(math.hypot(p.x - x, p.y - y) < SAME_M for x, y in taken.get(kind, ())):
            return
        taken.setdefault(kind, []).append((p.x, p.y))
        out.append(Thing(kind=kind, at=frame.to_map(p.x, p.y), n=n, name=name))

    for f in layers[gis.POLES].features:
        add(pole_kind(clean(f["a"].get("t_sug"))), point_of(f["g"]), _count(f["a"].get("ms_panasim")))
    for layer, (kind, count, name) in SIMPLE.items():
        for f in layers[layer].features:
            if layer == gis.HYDRANTS and clean(f["a"].get("t_status")) == "לא תקין":
                continue
            add(kind, point_of(f["g"]), _count(f["a"].get(count)) if count else None, clean(f["a"].get(name)) if name else None)
    for kind, points in (("bench", osm.benches), ("bollard", osm.bollards)) if osm else ():
        for p in points:
            add(kind, Point(p))
    return out


def crowns_of(features: list[gis.Feature], listed: list[Point], frame: Frame) -> list[Crown]:
    """The crowns seen from the air. A long shape, where trees touch, is filled with trees a few metres apart; a crown that
    has a tree of the city's list under it is left to that tree."""
    near = Near(listed)
    out = []
    for f in features:
        for shape in polygons_in(polygon_of(f["g"]) or Point()):
            for p, r in _trees_in(shape):
                if frame.box.contains(p) and not near.any_within(p, max(OWN_CROWN_M, r)):
                    out.append(Crown(at=frame.to_map(p.x, p.y), r=round(r, 1)))
    return out


def _trees_in(shape: BaseGeometry) -> list[tuple[Point, float]]:
    if shape.area <= ONE_TREE_M2:
        return [(shape.representative_point(), min(5.5, math.sqrt(shape.area / math.pi)))]
    w, s, e, n = shape.bounds
    core = shape.buffer(-1.2)
    rows, cols = int((n - s) / STEP_M) + 1, int((e - w) / STEP_M) + 1
    spots = [Point(w + (c + 0.5 + (r % 2) * 0.5) * STEP_M, s + (r + 0.5) * STEP_M) for r in range(rows) for c in range(cols)]
    held = [p for p in spots if core.contains(p)]
    return [(p, 3.9) for p in held] or [(shape.representative_point(), 4.0)]


def crossings_of(osm: Osm | None, signals: list[Point], frame: Frame) -> list[Crossing]:
    """every crossing OpenStreetMap has, and the ones it lacks that are seen in the aerial photo. A light is one its mapper wrote down, or that of the city's junction it belongs to"""
    near = Near(signals)
    mapped = [(Point(c["at"]), bool(c["signals"])) for c in (osm.crossings if osm else [])]
    known = Near([p for p, _ in mapped])
    return [Crossing(at=frame.to_map(p.x, p.y), lit=lit or near.any_within(p, LIT_M))
            for p, lit in [*mapped, *((p, False) for p in PAINTED if not known.any_within(p, ONE_ZEBRA_M))] if frame.box.contains(p)]


def street_of(layers: dict[int, gis.Layer], crowns: gis.Layer, osm: Osm | None, frame: Frame, school: str = "") -> Street:
    """no network here"""
    inside = lambda p: p is not None and frame.box.contains(p)
    trees = [(p, clean(f["a"].get("tree_name"))) for f in layers[gis.TREES].features if inside(p := point_of(f["g"]))]
    shops, seen = [], set()
    for f in layers[gis.BUSINESSES].features:
        p, sign = point_of(f["g"]), shop_of(clean(f["a"].get("shimush")))
        if sign and inside(p) and (key := (round(p.x), round(p.y), sign[0])) not in seen:
            seen.add(key)
            shops.append(Shop(at=frame.to_map(p.x, p.y), says=sign[0], group=sign[1]))
    heights = []
    for f in layers[gis.BUILDINGS].features:
        h, shape = f["a"].get("gova_simplex_2019"), polygon_of(f["g"])
        if isinstance(h, (int, float)) and 2 < h < TALLEST_M and shape is not None and inside(p := shape.representative_point()):
            heights.append(Height(at=frame.to_map(p.x, p.y), metres=round(h, 1)))
    numbers = {(n, *frame.to_map(p.x, p.y), clean(f["a"].get("t_rechov")) or "") for f in layers[gis.NUMBERS].features if inside(p := point_of(f["g"])) and (n := f["a"].get("ms_bayit")) and isinstance(n, int)}
    ways = [Bikeway(line=frame.path(line.coords), width=f["a"].get("width") if isinstance(f["a"].get("width"), (int, float)) else None,
                    both=clean(f["a"].get("direction")) == "דו סטרי", road=clean(f["a"].get("miflas")) == "כביש")
            for f in layers[gis.BIKEWAYS].features for line in clipped_lines(lines_of(f["g"]), frame, 0.4)]
    barriers = [Barrier(line=frame.path(line.coords), wall=b["kind"] == "wall") for b in (osm.barriers if osm else []) for line in clipped_lines([LineString(b["line"])], frame, 0.3)]
    missing = [f"city:{n}" for n in LAYERS if not layers[n].ok] + ([] if crowns.ok else [f"city:{gis.CANOPIES}"]) + ([] if osm else ["osm"])
    return Street(
        things=things_of(layers, osm, frame), trees=[Tree(at=frame.to_map(p.x, p.y), kind=tree_kind(name), name=name) for p, name in trees],
        crowns=crowns_of(crowns.features, [p for p, _ in trees], frame), shops=shops, numbers=[Number(at=[x, y], n=n, street=name or None) for n, x, y, name in sorted(numbers)],
        heights=heights, bikeways=[w for w in ways if len(w.line) > 1], barriers=[b for b in barriers if len(b.line) > 1],
        crossings=crossings_of(osm, [p for f in layers[gis.SIGNALS].features if (p := point_of(f["g"]))], frame), ground=ground_of(layers[gis.PLOTS].features, layers[gis.STREETS].features, layers[gis.BUILDINGS].features, frame, school), missing=missing)


async def street_for(frame: Frame, hub: Hub, school: str = "") -> Street:
    crowns, osm, *layers = await asyncio.gather(gis.fetch_layer(hub, gis.CANOPIES, frame.envelope, variant="crowns"), fetch_osm(hub, frame.envelope),
                                                *(gis.fetch_layer(hub, n, frame.envelope) for n in LAYERS))
    return await asyncio.to_thread(street_of, dict(zip(LAYERS, layers)), crowns, osm, frame, school)
