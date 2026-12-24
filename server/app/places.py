"""The places around a school, each derived from the city's GIS, from OpenStreetMap, or computed from both.
The distances are the project's own rule (scripts/sheets/build_ours.py), repeated in the README."""
from __future__ import annotations

import math
import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from typing import Literal

from shapely.geometry import LineString, Point
from shapely.geometry.base import BaseGeometry
from shapely.ops import substring, unary_union

from .geometry import REACH, Frame, Near, clusters, lines_of, merged, middle_member, point_of, polygon_of, polygons_in, lines_in
from .gis import Feature
from .osm import Osm

DOOR_M = 25  # a business this near the street is beside it
GAP_M = 48  # a minute of a child's walk: a stretch with no business that long is a place of its own
STEP_M = 2
FAST = 50  # km/h
JUNCTION_M = 14  # crossings this near each other belong to one junction
SPEED_M = 15  # the street a crossing crosses lies this near it
SIGNAL_M = 20
PARALLEL_M = 20  # two carriageways of one street
SHADE_M = 220 / 7.4  # the site's own reach for a big tree: 220 map units, about 30 m (src/web/places.ts treesNear)
ROW_M = 6  # bollards this near each other stand in one row
ROW_MIN = 3
LAMPS_MIN = 3
FENCE_MIN_M = 20
STREET_M = 30  # a place belongs to the named street this near it
GARDEN_MIN_M2 = 200  # smaller green patches are traffic islands and verges
# Green-area types (sug_gan) that are not a garden to be in. The city publishes no legend for the codes; read from the data:
# 5 holds boulevards, strips and paved squares ("שדרה", "רחבות"; the playground layer calls them "פס ירק"), 14 holds small
# patches named by a street address (median 150 m²). Types 1, 3, 4, 10 and 13 hold the named gardens, squares, playgrounds and groves.
NOT_A_GARDEN = ("5", "14")
SAME_GARDEN_M = 50
KINDER_M = 15
SAME_SITE_M = 5

# a "business" in the city's list that is no place anyone is at, and the closed ones (build_ours.py)
NOT_A_PLACE = ("חדר טרנספורמציה", "מחסנים כלליים", "שטח קרקע שעיקר שימושו עם המבנה", "קרקע תפוסה", "שטחים טכניים", "לא בשימוש", "מגרש חניה", "חניונים")
CLOSED = ("חנות סגורה", "משרד סגור", "תעשיה ומלאכה - סגור", "יחידה סגורה")
SHOP = ("חנות מכולת", "קיוסקים", "סופר מרקט", "מסחר בפירות וירקות", "מסחר במזון")
# construction stages (matzav_bniya) in which work is going on at the site. Not counted: "פתיחת תיק" and "פיצול תיק לבניה בשלבים"
# (a file was opened, nothing is built yet), "גמר בניה", and an empty stage (those carry completion and occupancy certificates).
ACTIVE_SITE = ("תחילת עבודות", "עבודות עפר וביסוס", "גמר יסודות", "גמר שלד")
# kinds of playground site that are a public place to be in. Not counted: inside a school, dog corners, traffic islands, beaches.
PUBLIC_PLAYGROUND = ("גינה", "גן", "מגרש משחקים", "מגרש משחקים בחורשה", "חורשה")

Kind = Literal["gate", "crossing", "site", "shop", "garden", "bench", "bollards", "lamp", "fence", "quiet", "kinder"]
Source = Literal["city", "osm", "computed"]


@dataclass(frozen=True)
class Spot:
    """a place before it has an id: where it is in grid metres, and what it says"""

    kind: Kind
    title: str
    east: float
    north: float
    source: Source
    body: str | None = None
    fast: bool | None = False
    """None: not known, because the streets' speed limits did not load"""
    shape: BaseGeometry | None = None
    """the stretch itself (quiet) or the plot (site), in grid metres"""
    known: bool | None = None
    """the gate only: true when it is the gate of a hand-made map, false when it is the city's point for the school"""


@dataclass(frozen=True)
class Street:
    name: str | None
    kmh: int | None
    line: LineString


class Streets:
    """the city's street lines with their names and speed limits"""

    def __init__(self, features: Iterable[Feature]) -> None:
        self.all = [Street(clean(f["a"].get("t_rechov")), f["a"].get("speed"), line) for f in features for line in lines_of(f["g"])]
        self._near = Near([s.line for s in self.all])
        named = [s for s in self.all if s.name]
        self._named = named
        self._near_named = Near([s.line for s in named])

    def at(self, point: Point, reach: float) -> Street | None:
        i = self._near.nearest(point, reach)
        return None if i is None else self.all[i]

    def name_at(self, point: Point) -> str | None:
        i = self._near_named.nearest(point, STREET_M)
        return None if i is None else self._named[i].name


def clean(text: object) -> str | None:
    """a text field of the city, trimmed and with single spaces; None when empty"""
    out = re.sub(r"\s+", " ", str(text)).strip() if text is not None else ""
    return out or None


def _spot(kind: Kind, title: str, at: Point | Sequence[float], source: Source, body: str | None = None, fast: bool | None = False,
          shape: BaseGeometry | None = None, known: bool | None = None) -> Spot:
    x, y = (at.x, at.y) if isinstance(at, Point) else (at[0], at[1])
    return Spot(kind, title, x, y, source, body, fast, shape, known)


# ---------- the school ----------
def gate(frame: Frame, known: tuple[float, float] | None = None) -> Spot:
    """The city's list gives one point a school (it falls inside the main building), not its gate. For the six schools with a
    hand-made map the gate marked on that map is used."""
    if known:
        return _spot("gate", "שער בית הספר", known, "computed", known=True)
    return _spot("gate", "שער בית הספר", frame.school, "city", known=False)


# ---------- crossings ----------
def is_fast(at: Point, signalled: bool, streets: Streets, signals: Near) -> bool:
    """A crossing is fast when the street it crosses (the nearest street line within 15 m) allows 50 km/h or more
    and no traffic signal stands at it or within 20 m."""
    street = streets.at(at, SPEED_M)
    return bool(street and (street.kmh or 0) >= FAST and not signalled and not signals.any_within(at, SIGNAL_M))


def crossings(osm: Osm, streets: Streets | None) -> list[Spot]:
    """One place a junction: crossings within 14 m of each other are merged, and the place stands on a fast one if there is one.
    With no streets (their layer did not load) nothing is known about speed: `fast` is None, never false."""
    signals = Near([Point(p) for p in osm.signals])
    points = [(c["at"][0], c["at"][1]) for c in osm.crossings]
    fast = [bool(streets) and is_fast(Point(p), bool(c["signals"]), streets, signals) for p, c in zip(points, osm.crossings)]
    out = []
    for group in clusters(points, JUNCTION_M):
        chosen = [i for i in group if fast[i]] or group
        at = points[chosen[middle_member([points[i] for i in chosen])]]
        is_fast_junction = any(fast[i] for i in group) if streets else None
        out.append(_spot("crossing", "מעבר חצייה", at, "osm", "רחוב של 50 קמ״ש ומעלה, בלי רמזור." if is_fast_junction else None, is_fast_junction))
    return out


# ---------- construction sites ----------
def sites(features: Iterable[Feature], frame: Frame) -> list[Spot]:
    """Sites where work is going on (ACTIVE_SITE). One place an address: the city draws some sites as several plots with the
    same address, or files two permits on one plot; the plot nearest the school stands for them."""
    found = []
    for f in features:
        shape = polygon_of(f["g"])
        if shape is not None and not shape.is_empty and clean(f["a"].get("matzav_bniya")) in ACTIVE_SITE:
            found.append((shape.representative_point(), clean(f["a"].get("ktovet")), shape))
    out: list[Spot] = []
    for at, address, shape in sorted(found, key=lambda s: frame.metres(s[0].x, s[0].y)):
        if not any((address and address == s.body) or math.hypot(s.east - at.x, s.north - at.y) <= SAME_SITE_M for s in out):
            out.append(_spot("site", "אתר בנייה", at, "city", address, shape=shape))
    return out


# ---------- businesses ----------
def is_door(use: str | None) -> bool:
    """a business or institution someone is at: not storage, parking or a transformer room, and not closed"""
    return bool(use) and not any(use.startswith(x) for x in NOT_A_PLACE) and use not in CLOSED


def doors(features: Iterable[Feature]) -> list[Point]:
    return [p for f in features if is_door(clean(f["a"].get("shimush"))) and (p := point_of(f["g"])) is not None]


def shops(features: Iterable[Feature]) -> list[Spot]:
    """one place an address: its uses that are a shop by the SHOP list, joined"""
    by_address: dict[tuple[str | None, str | None], tuple[Point, list[str]]] = {}
    for f in features:
        use, at = clean(f["a"].get("shimush")), point_of(f["g"])
        if use not in SHOP or at is None:
            continue
        uses = by_address.setdefault((clean(f["a"].get("shem_rechov")), clean(f["a"].get("ms_bayit"))), (at, []))[1]
        if use not in uses:
            uses.append(use)
    out = []
    for (street, house), (at, uses) in by_address.items():
        address = " ".join(x for x in (street, house) if x)
        out.append(_spot("shop", "חנות", at, "city", ", ".join(x for x in (" · ".join(uses), address) if x)))
    return out


# ---------- gardens, playgrounds, kindergartens ----------
def gardens(green: Iterable[Feature], playgrounds: Iterable[Feature], frame: Frame) -> list[Spot]:
    """Public gardens (patches of one name within 50 m of each other are one garden; not boulevards and verges, NOT_A_GARDEN)
    and public playgrounds; a playground
    inside a garden is said in the garden's body and is not a place of its own. A garden's place stands inside the part of it
    that is within reach of the school."""
    by_name: dict[str | None, list[BaseGeometry]] = {}
    for f in green:
        shape = polygon_of(f["g"])
        if shape is not None and shape.area >= GARDEN_MIN_M2 and clean(f["a"].get("sug_gan")) not in NOT_A_GARDEN:
            by_name.setdefault(clean(f["a"].get("shem_gan")), []).append(shape)
    grounds: list[tuple[str | None, BaseGeometry]] = []
    for name, shapes in by_name.items():
        grounds += [(name, part) for part in polygons_in(unary_union([s.buffer(SAME_GARDEN_M / 2) for s in shapes]))]
    reach = frame.school.buffer(REACH)
    play = [(clean(f["a"].get("shem_atar")), f["a"].get("num_mitkanim"), p) for f in playgrounds
            if clean(f["a"].get("shem_sug_atar")) in PUBLIC_PLAYGROUND and (p := point_of(f["g"])) is not None]
    out, taken = [], set()
    for name, ground in grounds:
        real = unary_union([s for s in by_name[name] if s.intersects(ground)])
        inside = [i for i, (_, _, p) in enumerate(play) if real.distance(p) <= 10]
        taken.update(inside)
        near = real.intersection(reach)
        at = (near if not near.is_empty else real).representative_point()
        body = _equipment(sum(play[i][1] or 0 for i in inside)) if inside else None
        out.append(_spot("garden", name or "גינה ציבורית", at, "city", body))
    for i, (name, count, p) in enumerate(play):
        if i not in taken:
            out.append(_spot("garden", name or "גינה ציבורית", p, "city", _equipment(count or 0)))
    return out


def _equipment(count: int) -> str:
    return "מגרש משחקים" if not count else "מגרש משחקים, מתקן אחד" if count == 1 else f"מגרש משחקים, {count} מתקנים"


def kindergartens(features: Iterable[Feature]) -> list[Spot]:
    """one place a building: kindergartens within 15 m of each other share it. The institution's name only."""
    found = [(p, clean(f["a"].get("shem_mosad"))) for f in features if (p := point_of(f["g"])) is not None]
    points = [(p.x, p.y) for p, _ in found]
    out = []
    for group in clusters(points, KINDER_M):
        names = list(dict.fromkeys(n for i in group if (n := found[i][1])))
        title = "גן ילדים" if len(group) == 1 else f"גני ילדים ({len(group)})"
        out.append(_spot("kinder", title, points[group[middle_member([points[i] for i in group])]], "city", " · ".join(names) or None))
    return out


# ---------- street furniture ----------
def benches(osm: Osm) -> list[Spot]:
    return [_spot("bench", "ספסל", p, "osm") for p in osm.benches]


def bollard_rows(osm: Osm) -> list[Spot]:
    """bollards chained by steps of 6 m or less, three or more: one place at the row's middle bollard"""
    points = [(p[0], p[1]) for p in osm.bollards]
    out = []
    for group in clusters(points, ROW_M):
        if len(group) >= ROW_MIN:
            row = [points[i] for i in group]
            out.append(_spot("bollards", "שורת עמודונים", row[middle_member(row)], "osm", f"{len(row)} עמודונים"))
    return out


def lamp_streets(lamps: Sequence[Sequence[float]], source: Source, streets: Streets, frame: Frame) -> list[Spot]:
    """Lamp posts are many: one place a street, at the middle post of each street with three posts or more within reach."""
    by_street: dict[str, list[tuple[float, float]]] = {}
    for p in lamps:
        name = streets.name_at(Point(p[0], p[1]))
        if name and frame.metres(p[0], p[1]) <= REACH:
            by_street.setdefault(name, []).append((p[0], p[1]))
    return [_spot("lamp", "עמודי תאורה", posts[middle_member(posts)], source, f"{len(posts)} עמודי תאורה ברחוב {name}")
            for name, posts in by_street.items() if len(posts) >= LAMPS_MIN]


def fences(osm: Osm) -> list[Spot]:
    out = []
    for b in osm.barriers:
        line = LineString(b["line"])
        if line.length >= FENCE_MIN_M:
            out.append(_spot("fence", "חומה" if b["kind"] == "wall" else "גדר", line.interpolate(0.5, normalized=True), "osm", f"{round(line.length)} מ׳"))
    return out


# ---------- stretches with no business ----------
def runs(flags: Sequence[bool]) -> list[tuple[int, int]]:
    """[from, to) of each run of true"""
    out, start = [], None
    for i, flag in enumerate([*flags, False]):
        if flag and start is None:
            start = i
        if not flag and start is not None:
            out.append((start, i))
            start = None
    return out


def quiet_runs(line: LineString, door_index: Near) -> list[LineString]:
    """the parts of a line, sampled every 2 m, that run 48 m or more with no business within 25 m"""
    count = int(line.length // STEP_M) + 1
    flags = [not door_index.any_within(line.interpolate(i * STEP_M), DOOR_M) for i in range(count)]
    return [substring(line, a * STEP_M, (b - 1) * STEP_M) for a, b in runs(flags) if (b - 1 - a) * STEP_M >= GAP_M]


def stretch_metres(run: LineString) -> int:
    """The length to print. A stretch is a whole number of 2 m steps, but its measured length can come out a hair under
    (47.9999 m): it is rounded to the nearest step, never cut down to the step below."""
    return int(round(run.length / STEP_M) * STEP_M)


def drop_parallel(stretches: Iterable[LineString]) -> list[LineString]:
    """of stretches of one street that run side by side (two carriageways, within 20 m), the longest stays"""
    kept: list[LineString] = []
    for s in sorted(stretches, key=lambda x: -x.length):
        if not any(s.intersection(k.buffer(PARALLEL_M)).length > s.length / 2 for k in kept):
            kept.append(s)
    return kept


def quiet_stretches(streets: Streets, door_points: Sequence[Point], frame: Frame) -> list[Spot]:
    """Along every street within reach of the school: a stretch of 48 m or more with no business or institution within 25 m
    is a place at its middle. `door_points` are the businesses that are a place to be at, and every school and kindergarten. The street's segments are joined first, so a stretch is not cut where the city cut the line.
    A named street gives one place, its longest stretch: without a walking route every quiet street qualifies, and a street
    cut in five by its junctions would otherwise be five places."""
    by_name: dict[str | None, list[LineString]] = {}
    for s in streets.all:
        by_name.setdefault(s.name, []).append(s.line)
    reach, door_index = frame.school.buffer(REACH), Near(door_points)
    out = []
    for name, lines in by_name.items():
        found = [run for line in merged(lines) for part in lines_in(line.intersection(reach)) for run in quiet_runs(part, door_index)]
        for run in drop_parallel(found)[: 1 if name else None]:
            out.append(_spot("quiet", f"{stretch_metres(run)} מ׳ בלי עסק", run.interpolate(0.5, normalized=True), "computed",
                             f"אין עסק או מוסד עד {DOOR_M} מ׳ מהרחוב.", shape=run))
    return out


# ---------- shade ----------
def big_canopies(features: Iterable[Feature]) -> list[Point]:
    """the centre of every tree canopy of 200 m² and more: a big, old tree or a group of them (the site's own rule)"""
    return [shape.centroid for f in features if (shape := polygon_of(f["g"])) is not None and not shape.is_empty]


def has_shade(at: Point, canopies: Near) -> bool:
    """a big canopy's centre within about 30 m, as the site's treesNear"""
    return canopies.any_within(at, SHADE_M)
