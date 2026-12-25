"""A school's plan: the base map around it, its places, and the catalog items suggested at them."""
from __future__ import annotations

import asyncio
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timezone

from shapely.geometry import LineString, Point

from . import gis, places as pl
from .hub import Hub
from .geometry import (REACH, RINGS, RADIUS, SQUASH, UNITS_PER_METRE, Frame, Near, clipped_lines, clipped_rings, label_rotation, longest_segment, merged,
                       point_of, polygon_of)
from .lots import mapped_ground
from .models import Base, Building, FrameOut, Green, Label, Note, Place, Plan, PlanSchool, SourceOut, StreetOut
from .osm import Osm, fetch_osm
from .think import Ground
from .walk import ENOUGH_HOMES, Network, around, assigned_to, fetch_ways, homes_of
from .parking import cars_at
from .proposals import propose
from .schools import ELEMENTARY, KNOWN_GATE, SchoolRecord

PLAN_LAYERS = (gis.BUILDINGS, gis.BLOCKS, gis.STREETS, gis.SITES, gis.BUSINESSES, gis.TREES, gis.GREEN, gis.PLAYGROUNDS, gis.KINDERGARTENS, gis.LAMPS,
               gis.CANOPIES)
QUIET_NEEDS = (gis.STREETS, gis.BUSINESSES, gis.KINDERGARTENS)  # a stretch is "with no business" only if all of these loaded
LAMPS_NEED = (gis.LAMPS, gis.STREETS)
SCHOOL_PLOT_M = 40  # where the school's grounds are not mapped, a building this near its point is drawn as its own
LABEL_MIN_M = 25
NOTES = {
    "no-route": "אין לבית הספר הזה מסלול הליכה מנותח. ההצעות הן לפי סוג המקום, עד 300 מ׳ מבית הספר.",
    "known-route": "לבית הספר הזה יש מסלול מנותח במפת הידע. ההצעות כאן הן לפי סוג המקום, עד 300 מ׳.",
    "fast-unknown": "המהירות המותרת ברחובות לא נטענה: לא ידוע אילו מעברי חצייה הם ברחוב של 50 קמ״ש ומעלה.",
    "shade-unknown": "חופות העצים לא נטענו: לא ידוע באילו מקומות יש עץ גדול.",
    "gate": "מיקום השער לא ידוע; מסומנת נקודת בית הספר ברשימת העירייה.",
    "gate-known": "השער מסומן לפי מפת הידע של בית הספר.",
    "osm": "מעברי חצייה, רמזורים, ספסלים, עמודונים וגדרות: OpenStreetMap. ייתכן שחסרים.",
    "osm-down": "OpenStreetMap לא ענה: אין בתוכנית הזו מעברי חצייה, ספסלים, עמודונים וגדרות.",
    "lamps": "אין בנתוני העירייה עמודי תאורה באזור הזה.",
    "lamps-osm": "אין בנתוני העירייה עמודי תאורה באזור הזה; העמודים שמסומנים הם מ־OpenStreetMap.",
    "known": "לבית הספר הזה יש מפת ידע מלאה.",
}
CITY = "עיריית תל אביב־יפו, מערכת ה־GIS העירונית (IView2)"
OSM = "OpenStreetMap (Overpass API)"


@dataclass(frozen=True)
class Pulled:
    """everything the sources gave for one frame"""

    layers: dict[int, gis.Layer]
    osm: Osm | None


async def pull(hub: Hub, frame: Frame) -> Pulled:
    """all the layers and OpenStreetMap, at once. A source that fails comes back empty; nothing raises."""
    *layers, osm = await asyncio.gather(*(gis.fetch_layer(hub, n, frame.envelope) for n in PLAN_LAYERS), fetch_osm(hub, frame.envelope))
    return Pulled(dict(zip(PLAN_LAYERS, layers)), osm)


# ---------- the base map ----------
def _buildings(features: list[gis.Feature], frame: Frame) -> list[Building]:
    out = []
    ground = mapped_ground(frame.school)
    for f in features:
        shape = polygon_of(f["g"])
        if shape is None:
            continue
        floors = f["a"].get("ms_komot")
        own = ground.contains(shape.centroid) if ground is not None else shape.distance(frame.school) <= SCHOOL_PLOT_M
        out += [Building(ring=ring, floors=int(floors) if floors is not None else None, school=own) for ring in clipped_rings(shape, frame, 0.3)]
    return out


def _blocks(features: list[gis.Feature], frame: Frame) -> list[list[list[float]]]:
    return [ring for f in features if (shape := polygon_of(f["g"])) is not None for ring in clipped_rings(shape, frame, 0.3)]


def _green(features: list[gis.Feature], frame: Frame) -> list[Green]:
    return [Green(ring=ring, name=pl.clean(f["a"].get("shem_gan"))) for f in features if (shape := polygon_of(f["g"])) is not None
            for ring in clipped_rings(shape, frame, 0.5)]


def _streets(streets: pl.Streets, frame: Frame) -> tuple[list[StreetOut], list[Label]]:
    """streets joined by name and speed, clipped to the frame; and one label a name, on its longest straight segment"""
    groups: dict[tuple[str | None, int | None], list[LineString]] = {}
    for s in streets.all:
        groups.setdefault((s.name, s.kmh), []).append(s.line)
    out: list[StreetOut] = []
    by_name: dict[str, list[LineString]] = {}
    for (name, kmh), lines in groups.items():
        inside = clipped_lines(merged(lines), frame, 0.5)
        out += [StreetOut(name=name, kmh=kmh, line=frame.path(line.coords)) for line in inside]
        if name:
            by_name.setdefault(name, []).extend(inside)
    labels = []
    for name, lines in by_name.items():
        segment = longest_segment(lines)
        if segment and Point(segment[0]).distance(Point(segment[1])) >= LABEL_MIN_M:
            a, b = frame.to_map(*segment[0]), frame.to_map(*segment[1])
            labels.append(Label(name=name, at=[round((a[0] + b[0]) / 2, 1), round((a[1] + b[1]) / 2, 1)], rot=label_rotation(a, b)))
    return [s for s in out if len(s.line) > 1], labels


def _trees(features: list[gis.Feature], frame: Frame) -> list[Point]:
    return [p for f in features if (p := point_of(f["g"])) is not None and frame.box.contains(p)]


# ---------- the places ----------
def _spots(pulled: Pulled, streets: pl.Streets, frame: Frame, known_gate: tuple[float, float] | None, schools: Sequence[Point]) -> list[pl.Spot]:
    """Every place the sources give. A kind of place is worked out only when all the layers it is read from loaded: a failed
    business layer must not turn every street into "a stretch with no business"."""
    layer = lambda n: pulled.layers[n].features
    ok = lambda *layers: all(pulled.layers[n].ok for n in layers)
    osm = pulled.osm
    spots = [
        pl.gate(frame, known_gate),
        *pl.sites(layer(gis.SITES), frame),
        *pl.shops(layer(gis.BUSINESSES)),
        *pl.gardens(layer(gis.GREEN), layer(gis.PLAYGROUNDS), frame),
        *pl.kindergartens(layer(gis.KINDERGARTENS)),
    ]
    if ok(*QUIET_NEEDS):
        kindergartens = [p for f in layer(gis.KINDERGARTENS) if (p := point_of(f["g"])) is not None]
        spots += pl.quiet_stretches(streets, [*pl.doors(layer(gis.BUSINESSES)), *kindergartens, *schools], frame)
    if ok(*LAMPS_NEED):
        lamps = [[p.x, p.y] for f in layer(gis.LAMPS) if (p := point_of(f["g"])) is not None]
        spots += pl.lamp_streets(lamps, "city", streets, frame) if lamps else pl.lamp_streets(osm.lamps, "osm", streets, frame) if osm else []
    if osm:
        spots += [*pl.crossings(osm, streets if ok(gis.STREETS) else None), *pl.benches(osm), *pl.bollard_rows(osm), *pl.fences(osm)]
    return spots


def _outline(spot: pl.Spot, frame: Frame) -> tuple[list[list[float]] | None, list[list[float]] | None]:
    """a quiet stretch's line and a site's plot, in map units"""
    if spot.shape is None:
        return None, None
    if spot.kind == "quiet":
        return frame.path(spot.shape.simplify(0.5).coords), None
    rings = clipped_rings(spot.shape, frame, 0.3)
    return None, max(rings, key=len) if rings else None


def _label(spot: pl.Spot, street: str | None) -> str:
    """something short to print on a button"""
    named = spot.kind in ("garden", "kinder") and (spot.title if spot.kind == "garden" else spot.body)
    return named or street or spot.title


def _places(spots: list[pl.Spot], streets: pl.Streets, canopies: Near | None, frame: Frame) -> list[Place]:
    """the places within reach, the nearest first; ids are the kind and its order by distance (crossing1 is the nearest crossing)"""
    near = sorted((s for s in spots if frame.metres(s.east, s.north) <= REACH), key=lambda s: (frame.metres(s.east, s.north), s.kind, s.title))
    counts: dict[str, int] = {}
    out = []
    for s in near:
        counts[s.kind] = counts.get(s.kind, 0) + 1
        at = Point(s.east, s.north)
        street = streets.name_at(at)
        line, ring = _outline(s, frame)
        out.append(Place(id="gate" if s.kind == "gate" else f"{s.kind}{counts[s.kind]}", kind=s.kind, title=s.title, body=s.body, at=frame.to_map(s.east, s.north),
                         metres=round(frame.metres(s.east, s.north)), source=s.source, fast=s.fast, shade=pl.has_shade(at, canopies) if canopies else None,
                         street=street, label=_label(s, street), line=line, ring=ring, known=s.known))
    return out


# ---------- what is missing, and what to say about it ----------
def _missing(pulled: Pulled) -> list[str]:
    """the sources that failed ("city:<layer>", "osm"), and "lamps" when the city's lamp layer loaded and has none here"""
    out = [f"city:{n}" for n in PLAN_LAYERS if not pulled.layers[n].ok]
    if pulled.osm is None:
        out.append("osm")
    if pulled.layers[gis.LAMPS].ok and not pulled.layers[gis.LAMPS].features:
        out.append("lamps")
    return out


def _notes(record: SchoolRecord, pulled: Pulled, missing: list[str]) -> list[Note]:
    known = bool(record.school.known)
    keys = ["known", "known-route"] if known else ["no-route"]
    keys += ["gate-known" if record.school.id in KNOWN_GATE else "gate", "osm-down" if "osm" in missing else "osm"]
    if "lamps" in missing:
        keys.append("lamps-osm" if pulled.osm and pulled.osm.lamps else "lamps")
    if f"city:{gis.STREETS}" in missing and pulled.osm and pulled.osm.crossings:
        keys.append("fast-unknown")
    if f"city:{gis.CANOPIES}" in missing:
        keys.append("shade-unknown")
    notes = [Note(key=k.split("-")[0] if k in ("lamps-osm", "gate-known") else k, text=NOTES[k]) for k in keys]
    notes += [Note(key=k, text=f"נתוני העירייה ({gis.LAYER_NAMES[int(k.split(':')[1])]}) לא נטענו.") for k in missing if k.startswith("city:")]
    return notes


def _day(at: float) -> str:
    return datetime.fromtimestamp(at, timezone.utc).date().isoformat()


def _sources(pulled: Pulled) -> list[SourceOut]:
    city = [layer.at for layer in pulled.layers.values() if layer.at is not None]
    out = [SourceOut(name=CITY, pulled=_day(min(city)))] if city else []
    return out + ([SourceOut(name=OSM, pulled=_day(pulled.osm.at))] if pulled.osm else [])


def build_plan(record: SchoolRecord, pulled: Pulled, schools: Sequence[SchoolRecord] = ()) -> Plan:
    """The plan of one school from what the sources gave; no network here. `schools` is the city's whole list: every school
    is a door on its street, like a business."""
    frame = Frame(record.east, record.north)
    layer = lambda n: pulled.layers[n].features
    streets = pl.Streets(layer(gis.STREETS))
    canopies = Near(pl.big_canopies(layer(gis.CANOPIES))) if pulled.layers[gis.CANOPIES].ok else None
    street_lines, labels = _streets(streets, frame)
    school_points = [Point(r.east, r.north) for r in (schools or [record])]
    places = _places(_spots(pulled, streets, frame, KNOWN_GATE.get(record.school.id), school_points), streets, canopies, frame)
    missing = _missing(pulled)
    suggestions, unplaced = propose(places, missing)
    school = record.school
    return Plan(
        school=PlanSchool(**school.model_dump(), at=frame.to_map(record.east, record.north), elementary=school.stage == ELEMENTARY),
        frame=FrameOut(width=frame.width, height=frame.height, unitsPerMetre=UNITS_PER_METRE, squash=SQUASH, radius=RADIUS, rings=list(RINGS)),
        base=Base(blocks=_blocks(layer(gis.BLOCKS), frame), buildings=_buildings(layer(gis.BUILDINGS), frame), green=_green(layer(gis.GREEN), frame),
                  streets=street_lines, labels=labels, trees=[frame.to_map(p.x, p.y) for p in _trees(layer(gis.TREES), frame)]),
        places=places, suggestions=suggestions, unplaced=unplaced, notes=_notes(record, pulled, missing), missing=missing, sources=_sources(pulled),
    )


async def plan_for(record: SchoolRecord, schools: Sequence[SchoolRecord], hub: Hub) -> Plan:
    pulled = await pull(hub, Frame(record.east, record.north))
    return await asyncio.to_thread(build_plan, record, pulled, schools)


async def ground_for(record: SchoolRecord, schools: Sequence[SchoolRecord], hub: Hub) -> Ground | None:
    """what the thinking stands on: the plan's places, the walking network and the homes. None when one of them did not load."""
    frame = Frame(record.east, record.north)
    area = around(frame)
    pulled, ways, buildings, addresses, loading = await asyncio.gather(
        pull(hub, frame), fetch_ways(hub, frame), gis.fetch_layer(hub, gis.BUILDINGS, area),
        gis.fetch_layer(hub, gis.ASSIGNED, area, record.school.id), gis.fetch_layer(hub, gis.LOADING, frame.envelope))
    if ways is None or not buildings.ok:
        return None

    def build() -> Ground:
        points = assigned_to(addresses.features, record.school.id)
        homes = homes_of(buildings.features, frame.school, points) if points else []
        assigned = len(homes) >= ENOUGH_HOMES
        if not assigned:
            homes = homes_of(buildings.features, frame.school)
        bays = [LineString(p) for f in loading.features for p in f["g"].get("paths") or [] if len(p) > 1]
        return Ground(frame, build_plan(record, pulled, schools).places, Network(ways), homes, pl.Streets(pulled.layers[gis.STREETS].features), assigned, bays, (cars_at(record.school.id) or (0, []))[1])

    return await asyncio.to_thread(build)
