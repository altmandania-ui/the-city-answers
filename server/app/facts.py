"""The small true things along the streets of the walk, added to a street file that is already there: where one may park and what
the kerb says of it, the days the paper and the packaging bins of each house are emptied, the houses with a transformer room, the
building sites and how far each has come, the turns that are ordered, the lines of each bus stop, and the names of the shops.

    cd server && uv run python -m app.facts 30015 --out ../public/streets

From the city's GIS (only the fields below) and OpenStreetMap (zones, turns, lines, shop names as on their signs). The parking
hours are the city's booklet of February 2025; the stretches where nobody may stop are regulation 72 of the traffic regulations.
Run it again after a street file was made anew: app.snapshot does not write these."""
from __future__ import annotations

import argparse
import asyncio
import json
import math
import re
from pathlib import Path
from typing import Any

import httpx
from shapely.geometry import LineString, Point

from .cache import WEEK, Cache
from .geometry import SQUASH, UNITS_PER_METRE, Frame, point_of, polygon_of
from .gis import BASE, TIMEOUT
from .hub import Hub
from .main import CACHE_DIR
from .osm import ask_osm, bbox, to_grid
from .schools import load_schools

NUMBERS, SITES, BUSINESSES, STOPS, ZONES, POLES = 527, 499, 925, 956, 544, 543
FIELDS: dict[int, tuple[str, ...]] = {
    NUMBERS: ("t_rechov", "ms_bayit", "recycle_blue", "recycle_orange"), SITES: ("matzav_bniya", "ktovet"), BUSINESSES: ("shimush",), STOPS: ("makat_mot",), ZONES: ("ms_ezor",), POLES: ("t_sug",),
}
# "הסדרי החניה החדשים של תל־אביב-יפו 2025", the city's booklet, page 5
CENTRE, REST = ("6", "7", "9", "10"), ("1", "2", "4", "12", "13")
HOURS = {**{z: ["א'-ה' 08:00-21:00", "ו' וערבי חג 08:00-17:00"] for z in CENTRE}, **{z: ["א'-ה' 08:00-19:00", "ו' וערבי חג 08:00-17:00"] for z in REST}}
NO_STOPPING_M, BUS_M = 12.0, 20.0  # regulation 72(a)(3), (6), (12)
DUG = ("עבודות עפר וביסוס", "גמר יסודות")  # there is no house on the plot at these stages
XY = tuple[float, float]
SAME_SHOP_M = 20.0
FOOD, WEAR = ("קפה ואוכל", "מזנון", "מאפייה", "גלידה"), ("בגדים", "נעליים", "חנות")
# what a shop of OpenStreetMap may be called in the city's list
KINDS: dict[str, tuple[str, ...]] = {
    "supermarket": ("סופר", "מכולת", "מזון"), "convenience": ("מכולת", "קיוסק", "מזון"), "cafe": FOOD, "restaurant": FOOD, "fast_food": FOOD, "bar": FOOD, "ice_cream": ("גלידה", *FOOD), "bakery": ("מאפייה", *FOOD),
    "butcher": ("קצבייה ודגים",), "seafood": ("קצבייה ודגים",), "fishing": ("ספורט ופנאי", "חנות"), "bicycle": ("ספורט ופנאי", "כלי רכב", "חנות"), "pharmacy": ("בית מרקחת",), "bank": ("בנק",), "jewelry": ("תכשיטים",), "clothes": WEAR, "shoes": ("נעליים", *WEAR),
    "cosmetics": ("קוסמטיקה", "חנות"), "beauty": ("מכון יופי",), "hairdresser": ("מספרה",), "florist": ("פרחים",), "kiosk": ("קיוסק", "פיס"), "houseware": ("כלי בית", "חנות"), "chocolate": ("מזון",), "books": ("ספרים",), "optician": ("משקפיים",), "laundry": ("מכבסה",),
}


def query(area: str) -> str:
    return (f'[out:json][timeout:25];(way["highway"][~"^parking:(right|left|both):zone$"~"."]({area});nwr["shop"]["name"]({area});nwr["amenity"~"^(cafe|restaurant|fast_food|bar|ice_cream|pharmacy|bank)$"]["name"]({area});'
            f'node["highway"="bus_stop"]["ref"]["route_ref"]({area});node["amenity"="recycling"]["recycling:plastic_bottles"="yes"]({area});'
            f'relation["type"="restriction"]["restriction"~"^only_(right_turn|left_turn|straight_on)$"]({area}););out geom;')


def read(elements: list[dict[str, Any]]) -> dict[str, Any]:
    """the few tags that are used, in grid metres; everything else is dropped here"""
    out: dict[str, Any] = {"zones": [], "shops": [], "lines": [], "bottles": [], "turns": []}
    for el in elements:
        t = el.get("tags") or {}
        if el.get("type") == "relation" and t.get("type") == "restriction":
            by = {m.get("role"): m for m in el.get("members", [])}
            if by.get("from", {}).get("geometry") and "lat" in by.get("via", {}):
                out["turns"].append({"only": t["restriction"][5:].split("_")[0], "via": to_grid(by["via"]["lon"], by["via"]["lat"]), "from": [to_grid(p["lon"], p["lat"]) for p in by["from"]["geometry"]]})
            continue
        if el.get("type") == "way" and t.get("highway") and el.get("geometry"):
            both = t.get("parking:both:zone")
            out["zones"].append({"line": [to_grid(p["lon"], p["lat"]) for p in el["geometry"]], "right": t.get("parking:right:zone") or both, "left": t.get("parking:left:zone") or both, "oneway": t.get("oneway") == "yes"})
            continue
        b = el.get("bounds") or {}
        lon, lat = (el["lon"], el["lat"]) if "lon" in el else ((b["minlon"] + b["maxlon"]) / 2, (b["minlat"] + b["maxlat"]) / 2) if b else (None, None)
        if lon is None:
            continue
        at = to_grid(lon, lat)
        if t.get("highway") == "bus_stop":
            out["lines"].append({"n": t["ref"], "lines": t["route_ref"].split(";")})
        elif t.get("amenity") == "recycling":
            out["bottles"].append(at)
        elif t.get("name"):
            out["shops"].append({"at": at, "kind": t.get("shop") or t.get("amenity"), "name": t.get("name:he") or t["name"]})
    return out


async def layer(hub: Hub, n: int, frame: Frame) -> list[dict[str, Any]]:
    """a layer inside the frame, its listed fields only. It raises when the city does not answer."""
    key = f"facts:{n}:{','.join(map(str, frame.envelope))}"
    held = hub.cache.get(key)
    if held and held.fresh(WEEK):
        return held.value
    out: list[dict[str, Any]] = []
    while True:
        params = {"where": "1=1", "outFields": ",".join(FIELDS[n]), "returnGeometry": "true", "outSR": "2039", "resultOffset": str(len(out)), "f": "json",
                  "geometry": ",".join(map(str, frame.envelope)), "geometryType": "esriGeometryEnvelope", "inSR": "2039", "spatialRel": "esriSpatialRelIntersects"}
        async with hub.city:
            hub.asked += 1
            reply = await hub.client.get(f"{BASE}/{n}/query", params=params, timeout=TIMEOUT)
        reply.raise_for_status()
        data = reply.json()
        if not isinstance(data.get("features"), list):
            raise ValueError(f"layer {n}: {str(data)[:100]}")
        out += [{"a": {f: x["attributes"].get(f) for f in FIELDS[n]}, "g": x.get("geometry")} for x in data["features"]]
        if not data.get("exceededTransferLimit") or not data["features"]:
            return hub.cache.put(key, out).value


def back(frame: Frame, p: list[float]) -> XY:
    """a point of the map in grid metres"""
    return p[0] / UNITS_PER_METRE + frame.east - frame.width / UNITS_PER_METRE / 2, frame.north + frame.height / UNITS_PER_METRE / SQUASH / 2 - p[1] / UNITS_PER_METRE / SQUASH


def heading(line: LineString, d: float) -> XY:
    a, b = line.interpolate(max(0, d - 1)), line.interpolate(min(line.length, d + 1))
    n = math.hypot(b.x - a.x, b.y - a.y) or 1
    return (b.x - a.x) / n, (b.y - a.y) / n


def junctions(ways: list[tuple[str | None, LineString, float]]) -> list[tuple[Point, int, int]]:
    """where streets of two names meet"""
    out = []
    for i, (name, line, _) in enumerate(ways):
        for j, (other, across, _) in enumerate(ways[:i]):
            if name != other and line.distance(across) < 1.5:
                p = line.interpolate(line.project(across.interpolate(0))) if line.distance(Point(across.coords[0])) < 1.5 else line.interpolate(line.project(across.interpolate(across.length))) if line.distance(Point(across.coords[-1])) < 1.5 else line.intersection(across)
                if p.geom_type == "Point" and not p.is_empty:
                    out.append((p, i, j))
    return out


def kerbs_of(street: dict[str, Any], zones: list[dict[str, Any]], stops: list[Point], frame: Frame) -> list[dict[str, Any]]:
    """The edge of the road, cut where the rule changes. blue-white: OpenStreetMap has a paid zone on this side of the road.
    red-white, red-yellow: nobody may stop there by the regulations. An edge that is not listed: nobody told us."""
    ways = [(w["name"], LineString([back(frame, p) for p in w["line"]]), w["half"]) for w in street["ground"]["ways"] if len(w["line"]) > 1]
    meet = junctions(ways)
    paid = [(LineString(z["line"]), z) for z in zones if len(z["line"]) > 1]
    zebras = [Point(back(frame, c["at"])) for c in street["crossings"]]

    def rule(c: Point) -> tuple[str, str, str | None] | None:
        best = min(((w[1].distance(c) - w[2], i) for i, w in enumerate(ways)), default=(99, -1))
        if best[0] > 4:
            return None
        _, line, half = ways[best[1]]
        d = line.project(c)
        x, y = heading(line, d)
        on = line.interpolate(d)
        right = x * (c.y - on.y) - y * (c.x - on.x) < 0
        zone, z = None, min(((w.distance(c), k) for k, (w, _) in enumerate(paid)), default=(99, -1))
        way = (x, y) if right else (-x, -y)  # two ways: one drives on the right
        if z[0] < half + 5:
            w, tags = paid[z[1]]
            dw = w.project(c)
            u, v = heading(w, dw)
            if abs(u * x + v * y) > 0.85 and w.length > 3:
                o = w.interpolate(dw)
                zone = tags["right" if u * (c.y - o.y) - v * (c.x - o.x) < 0 else "left"]
                if tags["oneway"]:
                    way = (u, v)
        along = lambda p: ((p.x - c.x) * way[0] + (p.y - c.y) * way[1], abs((p.x - c.x) * way[1] - (p.y - c.y) * way[0]))
        if any(abs(a) < BUS_M and b < 4 for a, b in map(along, stops)):
            return "red-yellow", "bus stop", None
        if any(-2 < a < NO_STOPPING_M + 2 and b < half + 3 for a, b in map(along, zebras)):
            return "red-white", "crossing", None
        if any(best[1] in (i, j) and abs(along(p)[0]) < ways[j if best[1] == i else i][2] + NO_STOPPING_M and along(p)[1] < half + 3 for p, i, j in meet):
            return "red-white", "junction", None
        return ("blue-white", "paid", zone) if zone else None

    out: list[dict[str, Any]] = []
    for rings in street["ground"]["road"]:
        for ring in rings:
            line = LineString([back(frame, p) for p in ring])
            n = max(1, round(line.length))
            marks = [line.interpolate(i / n, normalized=True) for i in range(n + 1)]
            said = [rule(line.interpolate((i + 0.5) / n, normalized=True)) for i in range(n)]
            i = 0
            while i < n:
                j = i
                while j < n and said[j] == said[i]:
                    j += 1
                if said[i] and j - i > 1:
                    piece = LineString(marks[i:j + 1]).simplify(0.08)
                    out.append({"line": frame.path(piece.coords), "paint": said[i][0], "why": said[i][1], "zone": said[i][2]})
                i = j
    return out


def named(shops: list[dict[str, Any]], osm: list[dict[str, Any]], frame: Frame) -> list[dict[str, Any]]:
    """gives a shop of the city's list the name OpenStreetMap has at the same place for the same kind of shop, each name once"""
    out = [{k: v for k, v in s.items() if k != "name"} for s in shops]
    pairs = sorted((math.dist(back(frame, s["at"]), o["at"]), KINDS[o["kind"]].index(s["says"]), i, k) for i, s in enumerate(out) for k, o in enumerate(osm) if s["says"] in KINDS.get(o["kind"], ()))
    used: set[int] = set()
    for d, _, i, k in pairs:
        if d < SAME_SHOP_M and "name" not in out[i] and k not in used:
            used.add(k)
            out[i]["name"] = osm[k]["name"]
    return out


def address(text: str | None) -> str | None:
    """"רחוב ז'בוטינסקי מס' 94,  רחוב בן סרוק מס' 19" -> "ז'בוטינסקי 94" """
    first = " ".join((text or "").split(",")[0].split())
    m = re.match(r"^(?:רחוב )?(.+?) מס' (\d+)", first)
    return f"{m[1]} {m[2]}" if m else None


def facts_of(street: dict[str, Any], layers: dict[int, list[dict[str, Any]]], osm: dict[str, Any], frame: Frame) -> dict[str, Any]:
    """no network here"""
    at = lambda p: frame.to_map(p[0], p[1])
    inside = lambda p: frame.box.contains(Point(p))
    zone = next((str(f["a"]["ms_ezor"]) for f in layers[ZONES] if f["a"].get("ms_ezor") and (s := polygon_of(f["g"])) is not None and s.contains(frame.school)), None)
    bins, seen = [], set()
    for f in layers[NUMBERS]:
        p, a = point_of(f["g"]), f["a"]
        if p is None or not inside((p.x, p.y)) or (a["t_rechov"], a["ms_bayit"]) in seen or not isinstance(a.get("ms_bayit"), int):
            continue
        seen.add((a["t_rechov"], a["ms_bayit"]))
        paper, packaging = ((a.get(k) or "").strip() or None for k in ("recycle_blue", "recycle_orange"))
        if paper or packaging:
            bins.append({"at": at((p.x, p.y)), "paper": paper, "packaging": packaging})
    sites = []
    for f in layers[SITES]:
        s, stage = polygon_of(f["g"]), " ".join((f["a"].get("matzav_bniya") or "").split())
        if s is not None and stage and inside((q := s.representative_point()).coords[0]):
            sites.append({"at": at((q.x, q.y)), "address": address(f["a"].get("ktovet")), "stage": stage, "dug": stage in DUG})
    power = sorted({tuple(at((p.x, p.y))) for f in layers[BUSINESSES] if "טרנספורמציה" in (f["a"].get("shimush") or "") and (p := point_of(f["g"])) is not None and inside((p.x, p.y))})
    turns = []
    for t in osm["turns"]:
        line = t["from"] if math.dist(t["from"][-1], t["via"]) < math.dist(t["from"][0], t["via"]) else t["from"][::-1]
        if len(line) > 1 and inside(t["via"]):
            turns.append({"at": at(t["via"]), "from": at(line[-2]), "only": t["only"]})
    poles = [{"at": at((p.x, p.y)), "made": "iron" if "ברזל" in sort else "wood"} for f in layers[POLES] if (sort := f["a"].get("t_sug") or "") and ("ברזל" in sort or "עץ" in sort) and (p := point_of(f["g"])) is not None and inside((p.x, p.y))]
    stops = [p for f in layers[STOPS] if (p := point_of(f["g"])) is not None]
    return {
        "parking": {"zone": zone, "hours": HOURS[zone]} if zone in HOURS else None,
        "kerbs": kerbs_of(street, osm["zones"], stops, frame), "bins": bins, "sites": sites, "power": [list(p) for p in power], "turns": turns, "poles": poles,
        "lines": osm["lines"], "bottles": [at(p) for p in osm["bottles"] if inside(p)],
    }


async def main(ids: list[str], out: Path) -> int:
    failed = 0
    async with httpx.AsyncClient(headers={"User-Agent": "school-walk-planner/0.1"}) as client:
        hub = Hub(client, Cache(CACHE_DIR))
        records = {r.school.id: r for r in await load_schools(hub) or []}
        for sid in ids:
            path = out / f"{sid}.json"
            try:
                frame = Frame(records[sid].east, records[sid].north)
                street = json.loads(path.read_text(encoding="utf-8"))
                osm = await ask_osm(hub, f"facts:osm:{','.join(map(str, frame.envelope))}", query(",".join(map(str, bbox(frame.envelope)))), read, WEEK)
                if osm is None:
                    raise ValueError("OpenStreetMap did not answer")
                layers = dict(zip(FIELDS, await asyncio.gather(*(layer(hub, n, frame) for n in FIELDS))))
                street["facts"] = facts_of(street, layers, osm, frame)
                street["shops"] = named(street["shops"], osm["shops"], frame)
                path.write_text(json.dumps(street, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
                print(sid, {k: len(v) if isinstance(v, list) else v for k, v in street["facts"].items()}, "named shops:", sum("name" in s for s in street["shops"]))
            except (KeyError, ValueError, OSError, httpx.HTTPError) as error:
                failed += 1
                print(f"{sid}: {type(error).__name__} {str(error)[:160]}")
    return 1 if failed else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Adds the small facts of the street to street files.")
    parser.add_argument("ids", nargs="+")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    raise SystemExit(asyncio.run(main(args.ids, args.out)))
