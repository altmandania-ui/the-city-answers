"""What the signs of a street say, for the walk in three dimensions: the city's own names of its streets in Hebrew and English,
which way each may be driven and how fast, the signs OpenStreetMap has at the junctions, the number of each bus stop, the taxi ranks,
the loading signs with their own words, and which container of a recycling point is which.

    cd server && uv run python -m app.signposts 30015 31401 --out ../public/streets-more      some schools
    cd server && uv run python -m app.signposts --all --out ../public/streets-more            every school

One file a school, signs-<school>.json, in the units of its plan. The city lists a person by the last name first and its Arabic
names are machine translations ("Ben Zvi" became a gazelle), so the words of a plate are OpenStreetMap's where it has the same street. Only the fields below are ever asked for; none holds anything about a person."""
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
from .geometry import Frame, Near, clipped_lines, lines_of, point_of
from .gis import BASE, TIMEOUT
from .hub import Hub
from .main import CACHE_DIR
from .osm import ENDPOINTS, HEADERS, elements_of, to_grid
from .schools import load_schools

AXES, LIMITS, TAXIS, LOADING, STOPS, RECYCLING = 507, 387, 691, 449, 956, 787
FIELDS: dict[int, tuple[str, ...]] = {
    AXES: ("t_rechov", "shem_angli", "t_sug", "k_kivun"), LIMITS: ("speed",), TAXIS: ("hanayot",), LOADING: ("traffic_sign_code", "traffic_sign_text", "status"),
    STOPS: ("stop_name", "makat_mot"), RECYCLING: ("t_sug",),
}
CITY = "32.02,34.73,32.15,34.86"  # south, west, north, east
QUERY = f"""[out:json][timeout:170];(node["highway"~"^(stop|give_way)$"]({CITY});node["traffic_sign"]({CITY});node["amenity"~"^(waste_basket|post_box)$"]({CITY});
way["highway"]["oneway"~"^(yes|-1)$"]["highway"!~"footway|cycleway|path"]({CITY});way["highway"]["name"]["highway"!~"cycleway|path"]({CITY}););out geom;"""
SAME_WAY = 0.85  # the cosine under which two lines do not run together
SORTS = (("סולל", "battery"), ("זכוכית", "glass"), ("קרטוניה", "carton"), ("נייר", "paper"), ("כחול", "paper"), ("אריזות", "packaging"), ("כתום", "packaging"), ("אלקטרוניקה", "electronics"), ("טקסטיל", "textile"), ("אשפה", "waste"))


async def layer(hub: Hub, n: int, frame: Frame) -> list[dict[str, Any]]:
    """a layer inside the frame, its listed fields only. It raises when the city does not answer."""
    key = f"signposts:{n}:{','.join(map(str, frame.envelope))}"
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


async def osm_city(hub: Hub) -> dict[str, Any]:
    """the signs and the one-way streets of the whole city, in one request"""
    key = "signposts:osm2"
    held = hub.cache.get(key)
    if held and held.fresh(4 * WEEK):
        return held.value
    fail: Exception | None = None
    for k in range(6):
        try:
            hub.asked += 1
            reply = await hub.client.post(ENDPOINTS[k % 2], data={"data": QUERY}, headers=HEADERS, timeout=httpx.Timeout(190, connect=10))
            reply.raise_for_status()
            return hub.cache.put(key, read_osm(elements_of(reply.json()))).value
        except (httpx.HTTPError, ValueError, RuntimeError) as error:
            fail = error
            await asyncio.sleep(6 * (k + 1))
    raise RuntimeError(f"OpenStreetMap did not answer: {fail}")


def read_osm(elements: list[dict[str, Any]]) -> dict[str, Any]:
    signs, ways, names = [], [], []
    for el in elements:
        tags = el.get("tags") or {}
        if el.get("type") == "node":
            kind = tags.get("highway") if tags.get("highway") in ("stop", "give_way") else tags.get("amenity") if tags.get("amenity") in ("waste_basket", "post_box") else None
            if kind:
                signs.append([kind, *to_grid(el["lon"], el["lat"])])
        elif el.get("geometry"):
            line = [to_grid(p["lon"], p["lat"]) for p in el["geometry"]]
            if tags.get("oneway") in ("yes", "-1") and tags["highway"] != "footway":
                ways.append(line[::-1] if tags["oneway"] == "-1" else line)
            if tags.get("name"):
                names.append([tags["name"], tags.get("name:en"), tags.get("name:ar"), line])
    return {"signs": signs, "ways": ways, "names": names}


def english(text: str | None) -> str | None:
    """as the plate has it, in capitals; the codes that stand for a street without a name are not names"""
    text = " ".join((text or "").split())
    return text.upper() if re.search(r"[A-Za-z]{2}", text) else None


def bearing(line: LineString, at: Point) -> tuple[float, float]:
    d = line.project(at)
    a, b = line.interpolate(max(0, d - 3)), line.interpolate(min(line.length, d + 3))
    n = math.hypot(b.x - a.x, b.y - a.y) or 1
    return (b.x - a.x) / n, (b.y - a.y) / n


TITLES = {"רחוב", "שדרות", "דרך", "סמטת", "כיכר", "הרב", "דוקטור", "פרופסור"}


def words(name: str) -> set[str]:
    """the words of a name, spelled roughly: the city writes "גורדון יהודה ליב" where the plate says "יהודה לייב גורדון", and "מוסנזון" for "מוסינזון" """
    return {(w.replace("י", "") or w).replace("וו", "ו") for w in re.sub(r"[^א-ת ]", "", name.replace("-", " ")).split()} - TITLES


def plate(name: str, line: LineString, named: list[tuple[str, str | None, str | None, LineString]], near: Near) -> tuple[str, str | None, str | None] | None:
    """the same street as OpenStreetMap's mappers read it off its plate, in three languages where they wrote them"""
    at, mine = line.interpolate(0.5, normalized=True), words(name)
    best: tuple[float, tuple[str, str | None, str | None]] | None = None
    for i in near.tree.query(at.buffer(25)) if near.tree is not None else ():
        says, en, ar, way = named[int(i)]
        theirs = words(says)
        # a longer name than the city's is another thing on the same street
        same = len(mine & theirs) - 0.3 * len(theirs - mine) if mine & theirs and not says.startswith(("מנהרת", "גשר", "מחלף")) else 0
        if same > 0 and (best is None or (same, bool(ar)) > (best[0], bool(best[1][2]))) and way.distance(at) < 25:
            best = (same, (says, en, ar if ar and re.fullmatch(r"[ء-غف-ي ]+", ar) else None))  # some are sounded out in letters no plate has
    return best[1] if best else None


def agrees(line: LineString, ways: list[LineString], near: Near) -> int:
    """what OpenStreetMap says of the way this line runs: 1 with it, -1 against it, 0 when it has no one-way street here"""
    at = line.interpolate(0.5, normalized=True)
    i = near.nearest(at, 9)
    if i is None:
        return 0
    (x, y), (u, v) = bearing(line, at), bearing(ways[i], at)
    dot = x * u + y * v
    return 0 if abs(dot) < SAME_WAY else 1 if dot > 0 else -1


def signs_of(layers: dict[int, list[dict[str, Any]]], osm: dict[str, Any], frame: Frame, tally: dict[str, int] | None = None) -> dict[str, Any]:
    """no network here"""
    inside = lambda p: p is not None and frame.box.contains(p)
    ways = [LineString(w) for w in osm["ways"] if len(w) > 1 and LineString(w).intersects(frame.box)]
    near = Near(ways)
    named = [(n, en, ar, LineString(l)) for n, en, ar, l in osm["names"] if len(l) > 1 and LineString(l).intersects(frame.box)]
    called = Near([l for *_, l in named])
    limits = [(l, f["a"]["speed"]) for f in layers[LIMITS] if f["a"].get("speed") for l in lines_of(f["g"])]
    fast = Near([l for l, _ in limits])
    streets = []
    for f in layers[AXES]:
        name = " ".join(str(f["a"].get("t_rechov") or "").split())
        if not name or name.isdigit():
            continue
        for line in clipped_lines(lines_of(f["g"]), frame, 0.3):
            way = {1: 1, 2: -1}.get(f["a"].get("k_kivun"), 0)
            says = agrees(line, ways, near)
            if tally is not None:
                tally[f"city {way} osm {says}"] = tally.get(f"city {way} osm {says}", 0) + 1
            # one way only where both say so, and the same way: a wrong arrow on a child's street is worse than none
            one = way != 0 and way == says
            coords = list(line.coords)[::-1] if one and way < 0 else list(line.coords)
            i = fast.nearest(line.interpolate(0.5, normalized=True), 8)
            seen = plate(name, line, named, called)
            streets.append({"name": name, "says": seen[0] if seen else None, "en": english(seen[1] if seen and seen[1] else f["a"].get("shem_angli")), "ar": seen[2] if seen else None, "sort": (f["a"].get("t_sug") or "").strip() or None, "oneway": one, "speed": limits[i][1] if i is not None else None, "line": frame.path(coords)})
    at = lambda p: frame.to_map(p.x, p.y)
    points = lambda n: [(p, f["a"]) for f in layers[n] if inside(p := point_of(f["g"]))]
    return {
        "streets": [s for s in streets if len(s["line"]) > 1],
        "signs": [{"kind": k, "at": frame.to_map(x, y)} for k, x, y in osm["signs"] if inside(Point(x, y))],
        "stops": [{"at": at(p), "name": a["stop_name"], "n": a["makat_mot"]} for p, a in points(STOPS)],
        "taxis": [at(p) for p, _ in points(TAXIS)],
        "loading": [{"at": at(p), "says": [s for l in a["traffic_sign_text"].splitlines() if (s := " ".join(l.split())) and re.search(r"\w", s)]} for p, a in points(LOADING) if a.get("traffic_sign_text")],
        "recycling": [{"at": at(p), "sort": next((s for w, s in SORTS if w in (a.get("t_sug") or "")), None)} for p, a in points(RECYCLING)],
    }


async def main(ids: list[str] | None, out: Path) -> int:
    out.mkdir(parents=True, exist_ok=True)
    failed, tally = 0, {}
    async with httpx.AsyncClient(headers=HEADERS) as client:
        hub = Hub(client, Cache(CACHE_DIR))
        records = {r.school.id: r for r in await load_schools(hub) or []}
        osm = await osm_city(hub)
        for sid in ids or list(records):
            try:
                frame = Frame(records[sid].east, records[sid].north)
                layers = dict(zip(FIELDS, await asyncio.gather(*(layer(hub, n, frame) for n in FIELDS))))
                text = json.dumps(signs_of(layers, osm, frame, tally), ensure_ascii=False, separators=(",", ":"))
                (out / f"signs-{sid}.json").write_text(text, encoding="utf-8")
                print(f"{sid}: {len(text.encode()) / 1024:.0f} KB", flush=True)
            except (KeyError, ValueError, httpx.HTTPError) as error:
                failed += 1
                print(f"{sid}: {type(error).__name__} {str(error)[:120]}", flush=True)
    print(tally)
    return 1 if failed else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="What the signs of the streets say, a file a school.")
    parser.add_argument("ids", nargs="*")
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    if bool(args.ids) == args.all:
        parser.error("give school ids, or --all")
    raise SystemExit(asyncio.run(main(None if args.all else args.ids, args.out)))
