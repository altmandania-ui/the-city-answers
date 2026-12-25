"""The ground of the walk in three dimensions: the road, the pavements, where the plots meet the street, and the school's own
grounds with its gate. The city has no layer of kerbs. It has every plot of land and what it is for, so the land of the
streets is known to the decimetre; the road is laid in the middle of it, with a pavement on each side.

The outlines of schools and some of their gates are OpenStreetMap's (data/school-grounds.json)."""
from __future__ import annotations

import json
import math
import statistics
from functools import lru_cache
from pathlib import Path

import shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

from . import gis
from .geometry import Frame, clipped_lines, lines_in, lines_of, merged, polygon_of, polygons_in
from .models import Front, Ground, SchoolGround, Way
from .places import clean
from .schools import KNOWN_GATE

FILE = Path(__file__).resolve().parents[1] / "data" / "school-grounds.json"
NOT_STREET = ("חניה", "תחנת", "רכבת", "מסוף", "נתיב")  # land of transport that is not a street
STEP_M = 6.0
FAR_M = 26.0  # no street here is wider than twice this
NARROW_M = 5.0  # a lane narrower than this has no pavement of its own
CORNER_M = 3.5
NEAR_SCHOOL_M = 15.0
GATE_M = 40.0  # a known gate this near the grounds is on them


@lru_cache(maxsize=1)
def _held() -> tuple[list[Polygon], list[Point]]:
    try:
        held = json.loads(FILE.read_text(encoding="utf-8"))
        return [p if (p := Polygon(r)).is_valid else p.buffer(0) for r in held["grounds"]], [Point(g) for g in held["gates"]]
    except (OSError, ValueError, KeyError, TypeError):
        return [], []


def mapped_ground(here: Point) -> Polygon | None:
    """the outline of the school at this point, where OpenStreetMap has one"""
    near = [g for g in _held()[0] if g.distance(here) < NEAR_SCHOOL_M]
    return min(near, key=lambda g: (g.distance(here), g.area)) if near else None


def _rings(shape: BaseGeometry, frame: Frame, tolerance: float) -> list[list[list[list[float]]]]:
    out = []
    for poly in polygons_in(shape.simplify(tolerance)):
        if poly.area < 3:
            continue
        rings = [r for ring in (poly.exterior, *poly.interiors) if len(r := frame.path(ring.coords)) >= 4]
        if rings:
            out.append(rings)
    return out


def _use(f: gis.Feature) -> str:
    return f"{clean(f['a'].get('t_yeud_rashi')) or ''} / {clean(f['a'].get('t_yeud_karka')) or ''}"


def pave_of(width: float) -> float:
    """the pavement on each side of a street, by the width of its land"""
    return 0.35 if width < NARROW_M else min(4.6, max(1.5, width * 0.21))


def _road_in(line: LineString, land: BaseGeometry) -> tuple[LineString, float] | None:
    """the road of one street: its own middle (the city's line is often off to a side), and half its width"""
    shapely.prepare(land)
    n = max(1, round(line.length / STEP_M))
    rows = []
    for i in range(n + 1):
        s = line.length * i / n
        p, a, b = line.interpolate(s), line.interpolate(max(0, s - 2)), line.interpolate(min(line.length, s + 2))
        d = math.hypot(b.x - a.x, b.y - a.y) or 1
        across = (-(b.y - a.y) / d, (b.x - a.x) / d)
        reach = [0.0, 0.0]
        if land.contains(p):
            for k, side in enumerate((1, -1)):
                ray = LineString([p, (p.x + across[0] * side * FAR_M, p.y + across[1] * side * FAR_M)]).intersection(land)
                own = min(lines_in(ray), key=lambda g: g.distance(p), default=None)
                reach[k] = own.length if own is not None and own.distance(p) < 0.1 else 0.0
        rows.append((p, across, *reach))
    held = [r for r in rows if r[2] + r[3] > 2]
    if len(held) < len(rows) * 0.5:
        return None  # a street with no land of its own: a lane inside a plot
    left, right = statistics.median(r[2] for r in held), statistics.median(r[3] for r in held)
    # at a junction the ray runs on into the other street; the street's usual width holds there
    shift = [(min(r[2], left * 1.35) - min(r[3], right * 1.35)) / 2 if min(r[2], r[3]) > 0 and r[2] < left * 1.6 and r[3] < right * 1.6 else (left - right) / 2 for r in rows]
    eased = [statistics.fmean(shift[max(0, i - 2) : i + 3]) for i in range(len(shift))]
    middle = LineString([(p.x + across[0] * o, p.y + across[1] * o) for (p, across, *_), o in zip(rows, eased)]) if len(rows) > 1 else line
    width = left + right
    return middle.simplify(0.15), max(1.3, width / 2 - pave_of(width))


def school_ground(plots: list[tuple[Polygon, str]], houses: list[BaseGeometry], streets: BaseGeometry, frame: Frame, school: str) -> tuple[Polygon, Point, bool]:
    """the school's grounds, its gate on their edge, and whether that gate is known"""
    gates = _held()[1]
    here = frame.school
    drawn = mapped_ground(here)
    own = [p for p, use in plots if "ציבור" in use and p.contains(here)]
    ground = drawn if drawn is not None else min(own, key=lambda p: p.area) if own else None
    if ground is None:
        at = min(houses, key=lambda h: h.distance(here), default=None)
        ground = (at if at is not None and at.distance(here) < 20 else here.buffer(12)).buffer(7, join_style="mitre")
    ground = max(polygons_in(ground), key=lambda g: g.area)
    ground = Polygon(ground.exterior)
    edge = ground.exterior
    built = unary_union([h for h in houses if h.distance(ground) < 12])
    private = unary_union([p for p, use in plots if p.distance(ground) < 12 and not any(w in use for w in ("ציבור", "תחבורה", "פתוח"))])
    spots = []
    for i in range(int(edge.length / 2)):
        s = i * 2.0
        p, a, b = edge.interpolate(s), edge.interpolate(s - 1 if s >= 1 else 0), edge.interpolate(s + 1)
        d = math.hypot(b.x - a.x, b.y - a.y) or 1
        n = (-(b.y - a.y) / d, (b.x - a.x) / d)
        if not ground.contains(Point(p.x + n[0] * 0.5, p.y + n[1] * 0.5)):
            n = (-n[0], -n[1])
        inward = LineString([(p.x + n[0] * 0.6, p.y + n[1] * 0.6), (p.x + n[0] * 11, p.y + n[1] * 11)]).buffer(2.4, cap_style="flat")
        outward = LineString([p, (p.x - n[0] * 2.5, p.y - n[1] * 2.5)]).buffer(1)
        # a gate has a yard behind it, and a public way in front of it
        spots.append((p, inward.intersection(built).area * 1.5 + (inward.area - inward.intersection(ground).area) * 0.8 + outward.intersection(built).area * 6 + outward.intersection(private).area * 5 + min(30.0, streets.distance(p)) * 0.6))
    known = Point(KNOWN_GATE[school]) if school in KNOWN_GATE else None
    mapped = [g for g in gates if edge.distance(g) < 4]
    if known is not None and edge.distance(known) < GATE_M:
        aim, sure = known, True
    elif mapped:
        aim, sure = min(mapped, key=lambda g: g.distance(known or here)), True
    else:
        aim, sure = known or here, False
    best = min(spots, key=lambda q: q[1] + q[0].distance(aim) * (1.0 if sure else 0.25))[0] if spots else edge.interpolate(0)
    return ground, best, sure


def ground_of(plots: list[gis.Feature], streets: list[gis.Feature], buildings: list[gis.Feature], frame: Frame, school: str) -> Ground:
    lots = [(p, _use(f)) for f in plots if (shape := polygon_of(f["g"])) is not None for p in polygons_in(shape) if p.area > 1]
    houses = [s for f in buildings if (s := polygon_of(f["g"])) is not None]
    land = unary_union([p.buffer(0.08, join_style="mitre") for p, use in lots if use.startswith("תחבורה") and not any(w in use for w in NOT_STREET)])
    by_name: dict[str | None, list[LineString]] = {}
    for f in streets:
        by_name.setdefault(clean(f["a"].get("t_rechov")), []).extend(lines_of(f["g"]))
    ways, roads, lanes = [], [], []
    for name, lines in by_name.items():
        for line in clipped_lines(merged(lines), frame, 0.2, 8):
            made = _road_in(line, land)
            middle, half = made or (line, 2.2)
            if made is None:
                lanes.append(line.buffer(half + 1.2, cap_style="flat"))
            ways.append((name, middle, half))
            roads.append(middle.buffer(half, cap_style="flat" if made else "round"))
    ground, gate, sure = school_ground(lots, houses, land, frame, school)
    whole = unary_union([land, *lanes]).intersection(frame.box)
    solid = unary_union([h.buffer(0.3) for h in houses]) if houses else Polygon()
    road = unary_union(roads)
    # the corners of a junction are round
    road = road.buffer(CORNER_M, join_style="mitre").buffer(-CORNER_M, quad_segs=5).buffer(-0.4).buffer(0.4, quad_segs=3).intersection(whole.buffer(-0.3)).difference(solid)
    road = road.difference(ground.buffer(0.6))
    paved = whole.difference(solid)
    fronts = []
    edge = whole.boundary
    shapely.prepare(edge)
    tree = STRtree([h for h in houses]) if houses else None
    for p, use in lots:
        if use.startswith("תחבורה") or "פתוח" in use or p.distance(whole) > 0.3 or p.intersection(ground).area > p.area * 0.5:
            continue
        kind = "shop" if any(w in use for w in ("מסחר", "תעסוקה", "מלאכה")) else "public" if "ציבור" in use else "home"
        for line in merged(lines_in(p.exterior.intersection(whole.buffer(0.35)))):
            line = line.simplify(0.2)
            if line.length < 2.5 or not frame.box.contains(line):
                continue
            # no wall where the house itself stands on the line
            if tree is not None and (at := [houses[int(i)] for i in tree.query(line.buffer(1))]):
                parts = lines_in(line.difference(unary_union(at).buffer(0.9)))
            else:
                parts = [line]
            fronts += [Front(line=frame.path(q.coords), kind=kind) for q in parts if q.length > 2 and len(frame.path(q.coords)) > 1]
    return Ground(
        road=_rings(road, frame, 0.12), paved=_rings(paved, frame, 0.12),
        ways=[Way(name=n, line=line, half=round(half, 2)) for n, m, half in ways if len(line := frame.path(m.coords)) > 1],
        fronts=fronts, school=SchoolGround(ring=frame.path(ground.exterior.coords), gate=frame.to_map(gate.x, gate.y), sure=sure))

