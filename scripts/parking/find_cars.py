"""Finds where cars park around a school, from the city's own aerial photos of five years. Runs on this computer.

    cd server && uv run python ../scripts/parking/schools.py 30551 31468 > .cache/parking.txt
    ~/.cache/haeir-ona-parking/env/.venv/bin/python ../scripts/parking/find_cars.py .cache/parking.txt --out data/parking

A car of the newest photo is parked when at least three of the four older photos have a car at the same stretch of kerb, pointing
the same way: up to half a car forward or back (sideways, where cars stand side by side), but not a lane away. A lane of moving
cars is seldom full in the same place in four photos out of five; a kerb where people park nearly always is. A car lined up
nose to tail with a parked one is parked too.
Cars within 30 m of a traffic light are left out: a queue at a red light stands in the same spot every year too. Cars farther
than 12 m from any street are left out (yards and car parks). Cars under trees are not seen, so the count is always too low.

Writes <id>.json: {"id", "photo": year, "years", "seen": cars in the newest photo, "parked": [[x, y, length, width, angle, years], ...]}
in metres of the Israel grid (EPSG:2039). A car is a box and nothing more: no plate, colour or make is kept.
The model is Ultralytics yolo11s-obb (AGPL-3.0), trained on the DOTA aerial set."""
import argparse, io, json, math, os, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HOME = Path.home() / ".cache/haeir-ona-parking"
os.environ.setdefault("YOLO_CONFIG_DIR", str(HOME / "env"))
os.environ.setdefault("YOLO_AUTOINSTALL", "false")
import httpx
from PIL import Image
from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from ultralytics import YOLO

CITY = "https://gisn.tel-aviv.gov.il/arcgis/rest/services"
PHOTO = CITY + "/WM/IView2Ortho{year}WM/MapServer/tile/20/{row}/{col}"  # ready-made tiles: light on the city's server
YEARS = (2026, 2025, 2024, 2023, 2022)  # the newest first
AGAIN = 3  # older photos that must show a car in the same spot
ALONG_M, ACROSS_M = 4, 1.2  # how far the older car may stand: along the row, and across it
TURN = math.radians(15)
NEXT_M = 7.5  # from the middle of a parked car to the middle of the next one in its row
LIGHT_M, STREET_M = 30, 12
SURE = 0.3  # and about 0.127 m a pixel, which is level 20 of the tiles; chosen by eye on a junction near school 30551: nearly every car, nothing on the roofs
REACH = 330  # metres to each side: the frame of the site's map
WORLD, PX = 20037508.342787, 2 * 20037508.342787 / 2**28  # the web map's edge, and a pixel of level 20
TILE, STEP = 1024, 768  # what the model sees, and how far the next look is
VEHICLES = (9, 10)  # DOTA: large vehicle, small vehicle


to_web, to_grid = Transformer.from_crs(2039, 3857, always_xy=True), Transformer.from_crs(3857, 2039, always_xy=True)


def tile(client, year, row, col):
    for wait in (0, 2, 8, 20):
        time.sleep(wait)
        try:
            r = client.get(PHOTO.format(year=year, row=row, col=col))
            if r.status_code == 200 and r.headers.get("content-type", "").startswith("image"):
                return Image.open(io.BytesIO(r.content)).convert("RGB")
        except httpx.HTTPError:
            continue
    raise SystemExit(f"the city's photo of {year} did not load")


def mosaic(client, year, east, north, reach=REACH):
    """the photo around a point, and the pixel of the web map its corner stands on"""
    ends = [to_web.transform(east + i * reach, north + j * reach) for i in (-1, 1) for j in (-1, 1)]
    cols = [int((x + WORLD) / PX) // 256 for x, _ in ends]
    rows = [int((WORLD - y) / PX) // 256 for _, y in ends]
    spots = [(r, c) for r in range(min(rows), max(rows) + 1) for c in range(min(cols), max(cols) + 1)]
    whole = Image.new("RGB", ((max(cols) - min(cols) + 1) * 256, (max(rows) - min(rows) + 1) * 256))
    with ThreadPoolExecutor(6) as pool:
        for (r, c), image in zip(spots, pool.map(lambda q: tile(client, year, *q), spots)):
            whole.paste(image, ((c - min(cols)) * 256, (r - min(rows)) * 256))
    return whole, (min(cols) * 256, min(rows) * 256)


def cars_in(model, photo, sure=SURE):
    image, (left, top) = photo
    grid = lambda px, py: to_grid.transform((px + left) * PX - WORLD, WORLD - (py + top) * PX)
    found = []
    looks = [sorted({*range(0, max(1, n - TILE), STEP), max(0, n - TILE)}) for n in image.size]
    for y0 in looks[1]:
        for x0 in looks[0]:
            r = model.predict(image.crop((x0, y0, x0 + TILE, y0 + TILE)), imgsz=TILE, conf=sure, classes=list(VEHICLES), device="mps", verbose=False, max_det=1000)[0]
            for (x, y, w, h, a), c in zip(r.obb.xywhr.tolist(), r.obb.conf.tolist()):
                if w < h:
                    w, h, a = h, w, a + math.pi / 2
                x, y = x + x0, y + y0
                at, nose = grid(x, y), grid(x + math.cos(a) * w / 2, y + math.sin(a) * w / 2)
                side = grid(x - math.sin(a) * h / 2, y + math.cos(a) * h / 2)
                found.append((c, *at, 2 * math.dist(at, nose), 2 * math.dist(at, side), math.atan2(nose[1] - at[1], nose[0] - at[0])))
    # the same car seen in two looks is kept once, the surer one
    found.sort(reverse=True)
    boxes = [corners(*f[1:]) for f in found]
    tree, out, kept = STRtree(boxes), [], set()
    for i, box in enumerate(boxes):
        if all(j == i or j not in kept or box.intersection(boxes[j]).area < 0.35 * min(box.area, boxes[j].area) for j in tree.query(box)):
            kept.add(i)
            c, x, y, w, h, a = found[i]
            if 2.8 <= w <= 14 and 1.2 <= h <= 3.6:
                out.append([round(x, 1), round(y, 1), round(w, 1), round(h, 1), round(a % math.pi, 2), round(c, 2)])
    return out


def corners(x, y, w, h, a):
    c, s = math.cos(a), math.sin(a)
    return Polygon([(x + c * i * w / 2 - s * j * h / 2, y + s * i * w / 2 + c * j * h / 2) for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1))])


def lines(client, layer, east, north):
    r = client.get(f"{CITY}/IView2/MapServer/{layer}/query", params={"where": "1=1", "outFields": "", "outSR": 2039, "inSR": 2039, "geometryType": "esriGeometryEnvelope", "f": "json",
                   "geometry": f"{east - REACH - 50},{north - REACH - 50},{east + REACH + 50},{north + REACH + 50}"}).json()
    return [f["geometry"] for f in r["features"]]


def same_row(x, y, a, other):
    if abs(math.remainder(a - other[4], math.pi)) > TURN:
        return False
    dx, dy = other[0] - x, other[1] - y
    ahead, aside = abs(dx * math.cos(a) + dy * math.sin(a)), abs(dy * math.cos(a) - dx * math.sin(a))
    return (ahead <= ALONG_M and aside <= ACROSS_M) or (ahead <= ACROSS_M and aside <= 1.6)


def lined_up(p, q):
    """two cars of one photo, nose to tail in one row"""
    dx, dy, a = q[0] - p[0], q[1] - p[1], p[4]
    return abs(math.remainder(a - q[4], math.pi)) <= TURN and abs(dx * math.cos(a) + dy * math.sin(a)) <= NEXT_M and abs(dy * math.cos(a) - dx * math.sin(a)) <= 1


def parked(cars, older, streets, lights):
    out, maybe = [], []
    for x, y, w, h, a, _ in cars:
        at = Point(x, y)
        if any(at.distance(p) < LIGHT_M for p in lights) or not any(at.distance(s) <= STREET_M for s in streets):
            continue
        again = sum(any(same_row(x, y, a, c) for c in year) for year in older)
        if again >= AGAIN:
            out.append([x, y, w, h, a, again + 1])
        else:
            maybe.append([x, y, w, h, a, again + 1])
    for car in out:  # grows while it is read: a row is followed to its end
        for other in [m for m in maybe if lined_up(car, m)]:
            maybe.remove(other)
            out.append(other)
    return out


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("schools", type=Path, help="lines of: id east north")
    p.add_argument("--out", type=Path, required=True)
    a = p.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    model = YOLO(HOME / "model/yolo11s-obb.pt")
    with httpx.Client(timeout=60, headers={"User-Agent": "school-walk-planner/0.1"}) as client:
        for line in a.schools.read_text().split("\n"):
            if not line.strip():
                continue
            sid, east, north = line.split()
            east, north, start = float(east), float(north), time.time()
            if (a.out / f"{sid}.json").exists():
                continue
            streets = [LineString(q) for g in lines(client, 387, east, north) for q in g["paths"] if len(q) > 1]
            lights = [Point(g["x"], g["y"]) for g in lines(client, 547, east, north)]
            raw = HOME / "raw" / f"{sid}.json"  # every car of every year, kept so that the rule can be changed without the photos
            if raw.exists():
                by_year = json.loads(raw.read_text())
            else:
                by_year = [cars_in(model, mosaic(client, y, east, north)) for y in YEARS]
                raw.parent.mkdir(exist_ok=True)
                raw.write_text(json.dumps(by_year))
            found = parked(by_year[0], by_year[1:], streets, lights)
            (a.out / f"{sid}.json").write_text(json.dumps({"id": sid, "photo": YEARS[0], "years": list(YEARS), "seen": len(by_year[0]), "parked": found}))
            print(sid, [len(c) for c in by_year], "parked", len(found), f"{time.time() - start:.0f} s", flush=True)
