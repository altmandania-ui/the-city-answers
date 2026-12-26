"""What the city knows about each house around a school, for the walk in three dimensions: the year it was built, whether it stands
on open columns, whether it is preserved, whether it was strengthened or built anew under TAMA 38. Facts only; what is not known is
left out of the file.

    uv run python -m app.houses 30015 30528 --out ../public/streets-more
    uv run python -m app.houses --all --out ../public/streets-more

The fields asked for are the ones listed here and no others: the permits layer also holds addresses and the texts of requests, and
they are never asked for. The schools' own positions are read from the server's cache only (run the server once to fill it).
"""
from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path
from typing import Any

import httpx
from shapely import STRtree
from shapely.geometry.base import BaseGeometry

from .cache import WEEK, Cache
from .geometry import Frame, polygon_of
from .gis import BASE, SCHOOLS, TIMEOUT
from .main import CACHE_DIR
from .schools import record_of

HOUSES, KEPT, FABRIC, WHITE_CITY, PERMITS, QUARTERS = 513, 682, 391, 671, 772, 511
FIELDS: dict[int, tuple[str, ...]] = {
    HOUSES: ("ms_komot", "t_amudim", "year", "t_sug_mivne"),
    KEPT: ("t_hatraa",),
    FABRIC: ("OBJECTID",),
    WHITE_CITY: ("shem_ezor",),
    PERMITS: ("sw_tama_38_chadash", "sw_tama_38_tosefet", "building_stage"),
    QUARTERS: ("shem_shchuna",),
}
WHERE = {PERMITS: "sw_tama_38='כן'"}
STILTS = {"כן": 2, "קיימת קומה מפולשת": 1, "לא": 0}  # 2: the whole ground floor is open, 1: there is an open floor
STAGE = {"קיים אכלוס": "done", "קיימת לפחות תעודת גמר אחת": "done", "בבניה": "work"}
SORT = {"מבנה ארעי": "shed", "מבנה ציבור": "public", "מבנה בבנייה": "work"}
OLDEST, NEWEST = 1901, 2030  # 0 and 1900 stand for "not known" in the city's layer
MOST = 0.5  # a house belongs to a shape that holds at least this much of it
PAUSE = 1.0


async def ask(client: httpx.AsyncClient, cache: Cache, layer: int, box: tuple[int, int, int, int]) -> list[tuple[dict[str, Any], BaseGeometry]]:
    key = f"houses:{layer}:{','.join(map(str, box))}"
    held = cache.get(key)
    rows = held.value if held and held.fresh(WEEK) else None
    if rows is None:
        rows = []
        while True:
            params = {
                "where": WHERE.get(layer, "1=1"), "outFields": ",".join(FIELDS[layer]), "returnGeometry": "true", "outSR": "2039", "inSR": "2039", "f": "json",
                "geometry": ",".join(map(str, box)), "geometryType": "esriGeometryEnvelope", "spatialRel": "esriSpatialRelIntersects", "resultOffset": str(len(rows)),
                "maxAllowableOffset": "0.2", "geometryPrecision": "2",
            }
            reply = await client.get(f"{BASE}/{layer}/query", params=params, timeout=TIMEOUT)
            reply.raise_for_status()
            data = reply.json()
            if "features" not in data:
                raise ValueError(f"layer {layer}: {str(data)[:120]}")
            rows += [{"a": {f: r["attributes"].get(f) for f in FIELDS[layer]}, "g": r.get("geometry")} for r in data["features"]]
            if not data.get("exceededTransferLimit") or not data["features"]:
                break
        cache.put(key, rows)
    return [(r["a"], shape) for r in rows if (shape := polygon_of(r["g"])) is not None and not shape.is_empty]


class Over:
    """shapes of one layer, asked which of them holds a house"""

    def __init__(self, rows: list[tuple[dict[str, Any], BaseGeometry]]) -> None:
        self.rows = rows
        self.tree = STRtree([s for _, s in rows])

    def of(self, house: BaseGeometry) -> list[dict[str, Any]]:
        return [self.rows[i][0] for i in self.tree.query(house) if self.rows[i][1].intersection(house).area > MOST * house.area]


def facts(layers: dict[int, list[tuple[dict[str, Any], BaseGeometry]]], frame: Frame) -> dict[str, Any]:
    kept, fabric, white, permits = (Over(layers[k]) for k in (KEPT, FABRIC, WHITE_CITY, PERMITS))
    out = []
    for a, shape in layers[HOUSES]:
        seen = shape.intersection(frame.box)
        if seen.is_empty or seen.area < 4:
            continue
        p = seen.representative_point()
        one: dict[str, Any] = {"at": frame.to_map(p.x, p.y)}
        year = a["year"]
        if isinstance(year, int) and OLDEST <= year <= NEWEST:
            one["year"] = year
        if a["t_amudim"] in STILTS:
            one["stilts"] = STILTS[a["t_amudim"]]
        if a["t_sug_mivne"] in SORT:
            one["sort"] = SORT[a["t_sug_mivne"]]
        if kept.of(shape):
            one["kept"] = True
        if fabric.of(shape):
            one["fabric"] = True
        zone = [z["shem_ezor"] for z in white.of(shape) if str(z["shem_ezor"]).startswith("ZONE")]
        if zone:
            one["white"] = True
        for permit in permits.of(shape):
            stage = STAGE.get(permit["building_stage"])
            if stage and (stage == "done" or "tama" not in one):
                one["tama"] = {"new": permit["sw_tama_38_chadash"] == "כן", "stage": stage}
        out.append(one)
    quarter = next((a["shem_shchuna"] for a, s in layers[QUARTERS] if s.contains(frame.school)), None)
    return {"quarter": quarter, "houses": out}


async def main(ids: list[str] | None, out: Path) -> int:
    cache = Cache(CACHE_DIR)
    held = cache.get(f"gis:{SCHOOLS}:all")
    if not held:
        print("the schools' positions are not in the server's cache yet: start the server and open one school, then run this again")
        return 1
    places = {r.school.id: Frame(r.east, r.north) for f in held.value if (r := record_of(f))}
    out.mkdir(parents=True, exist_ok=True)
    failed = 0
    async with httpx.AsyncClient(headers={"User-Agent": "school-walk-planner/0.1"}) as client:
        for n, sid in enumerate(ids or sorted(places), 1):
            path = out / f"houses-{sid}.json"
            if ids is None and path.exists():
                continue
            try:
                frame = places[sid]
                found = await asyncio.gather(*(ask(client, cache, k, frame.envelope) for k in FIELDS))
                text = json.dumps(facts(dict(zip(FIELDS, found, strict=True)), frame), ensure_ascii=False, separators=(",", ":"))
                path.write_text(text, encoding="utf-8")
                print(f"[{n}] {sid}: {len(text) / 1024:.0f} KB", flush=True)
            except (httpx.HTTPError, ValueError, KeyError) as error:
                failed += 1
                print(f"[{n}] {sid}: {type(error).__name__} {str(error)[:80]}", flush=True)
            await asyncio.sleep(PAUSE)
    return 1 if failed else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Writes what the city knows about the houses around each school.")
    parser.add_argument("ids", nargs="*")
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    if bool(args.ids) == args.all:
        parser.error("give school ids, or --all")
    raise SystemExit(asyncio.run(main(args.ids or None, args.out)))
