"""Records the small fixtures the tests replay (tests/fixtures/). Everything goes through app.gis and app.osm, so a fixture can
hold nothing but whitelisted fields. Buildings, blocks and trees are thinned to those near the school, to keep the file small.
    uv run python tools/record_fixtures.py            everything
    uv run python tools/record_fixtures.py 574        one layer again, into the file that is there
"""
import asyncio
import json
import math
import sys
import tempfile
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import gis, osm  # noqa: E402
from app.cache import Cache  # noqa: E402
from app.geometry import Frame  # noqa: E402
from app.hub import Hub  # noqa: E402
from app.plan import PLAN_LAYERS  # noqa: E402

OUT = Path(__file__).resolve().parents[1] / "tests" / "fixtures"
SCHOOL = "31468"  # נופים
THIN = {gis.BUILDINGS: 150, gis.BLOCKS: 150, gis.TREES: 150}
TAGS = ("highway", "amenity", "barrier", "crossing", "crossing:signals")


def _first_point(geometry: dict) -> tuple[float, float]:
    if "x" in geometry:
        return geometry["x"], geometry["y"]
    return tuple((geometry.get("rings") or geometry.get("paths"))[0][0][:2])


def _only(argv: list[str]) -> set[int]:
    """layers named on the command line are recorded again into the file that is there; with none, everything is"""
    return {int(a) for a in argv}


def _raw(feature: gis.Feature) -> dict:
    """a feature as ArcGIS sends it"""
    return {"attributes": feature["a"], "geometry": feature["g"]}


async def main() -> None:
    async with httpx.AsyncClient() as client:
        hub = Hub(client, Cache(Path(tempfile.mkdtemp())))
        schools = (await gis.fetch_layer(hub, gis.SCHOOLS)).features
        point = next(f["g"] for f in schools if str(f["a"]["k_mosad"]) == SCHOOL)
        frame = Frame(point["x"], point["y"])
        only = _only(sys.argv[1:])
        layers = json.loads((OUT / "nofim.json").read_text(encoding="utf-8"))["layers"] if only else {}
        for n in only or PLAN_LAYERS:
            features = (await gis.fetch_layer(hub, n, frame.envelope)).features
            if n in THIN:
                features = [f for f in features if math.dist(_first_point(f["g"]), (frame.east, frame.north)) <= THIN[n]]
            layers[str(n)] = [_raw(f) for f in features]
        elements = None if only else await osm._first(hub, osm.query(frame.envelope))
        if elements is None and not only:
            raise SystemExit("Overpass did not answer; nothing written")
    if only:
        recorded = json.loads((OUT / "nofim.json").read_text(encoding="utf-8"))
        (OUT / "nofim.json").write_text(json.dumps(recorded | {"layers": layers}, ensure_ascii=False), encoding="utf-8")
        print({k: len(v) for k, v in layers.items()})
        return
    slim = [{k: v for k, v in e.items() if k in ("type", "lat", "lon", "geometry")} | {"tags": {t: v for t, v in e.get("tags", {}).items() if t in TAGS}} for e in elements]
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "schools.json").write_text(json.dumps([_raw(f) for f in schools], ensure_ascii=False), encoding="utf-8")
    (OUT / "nofim.json").write_text(json.dumps({"school": SCHOOL, "layers": layers, "osm": slim}, ensure_ascii=False), encoding="utf-8")
    print({k: len(v) for k, v in layers.items()}, len(slim), "osm elements")


asyncio.run(main())
