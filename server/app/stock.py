"""Stores what OpenStreetMap has around every school next to the server's code, for a host whose disk starts empty.

    uv run python -m app.stock --out data/osm

Overpass is asked tile by tile, for the things on the street and for the ways that are walked, and the answers are cut for
each school. Run it again to renew them. The data is OpenStreetMap's, under the ODbL.
"""
from __future__ import annotations

import argparse
import asyncio
import gzip
import json
import time
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any

import httpx

from . import walk
from .cache import WEEK, Cache
from .geometry import Frame
from .gis import Envelope
from .hub import Hub
from .main import CACHE_DIR
from .osm import ENDPOINTS, HEADERS, OsmError, cut, elements_of, key_of, parse, query, shelf
from .schools import load_schools


def cut_ways(ways: Sequence[dict[str, Any]], envelope: Envelope) -> list[dict[str, Any]]:
    """the ways with a point inside the envelope, whole, as Overpass itself gives them (one that only passes through is rare)"""
    w, s, e, n = envelope
    return [way for way in ways if any(p and w <= p[0] <= e and s <= p[1] <= n for p in way["p"])]


TILE = 2500  # metres: the public server refuses the whole city at once
TRIES = 6
PAUSE = 8  # seconds between tiles, and more after each refusal


async def ask(client: httpx.AsyncClient, cache: Cache, key: str, text: str, read: Callable[[list[dict[str, Any]]], Any]) -> Any | None:
    held = cache.get(key)
    if held and held.fresh(WEEK):
        return held.value
    for n in range(TRIES):
        url = ENDPOINTS[n % len(ENDPOINTS)]
        try:
            reply = await client.post(url, data={"data": text}, headers=HEADERS, timeout=httpx.Timeout(70, connect=10))
            reply.raise_for_status()
            value = cache.put(key, read(elements_of(reply.json()))).value
            print(f"{key}: stored", flush=True)
            await asyncio.sleep(PAUSE)
            return value
        except (httpx.HTTPError, ValueError, KeyError, OsmError) as error:
            print(f"{key}: {url.split('/')[2]} {type(error).__name__} {str(error)[:60]}", flush=True)
            await asyncio.sleep(PAUSE * (n + 1))
    return None


def meets(a: Envelope, b: Envelope) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def tiles(boxes: Sequence[Envelope]) -> list[Envelope]:
    """squares of one grid that together hold every box; squares no school needs are left out"""
    wanted = {(x, y) for w, s, e, n in boxes for x in range(int(w // TILE), int(e // TILE) + 1) for y in range(int(s // TILE), int(n // TILE) + 1)}
    return [(x * TILE, y * TILE, (x + 1) * TILE, (y + 1) * TILE) for x, y in sorted(wanted)]


def write(folder: Path, key: str, value: Any) -> int:
    body = gzip.compress(json.dumps({"key": key, "at": time.time(), "value": value}, separators=(",", ":")).encode(), mtime=0)
    shelf(folder, key).write_bytes(body)
    return len(body)


async def stock(out: Path) -> int:
    async with httpx.AsyncClient() as client:
        records = await load_schools(Hub(client, Cache(CACHE_DIR)))
        if not records:
            print("the city's schools list could not be loaded")
            return 1
        frames = [Frame(r.east, r.north) for r in records]
        wide = [walk.around(f) for f in frames]
        cache = Cache(CACHE_DIR)
        things: dict[str, list[Any]] = {}
        ways: dict[tuple[int, ...], dict[str, Any]] = {}
        missing = 0
        for tile in tiles(wide):
            name = ",".join(map(str, tile))
            # the things around most schools are here since their plans were saved: only the rest are asked for
            needed = any(cache.get(key_of(f.envelope)) is None and meets(f.envelope, tile) for f in frames)
            found = await ask(client, cache, f"stock-things:{name}", query(tile, 60), parse) if needed else {}
            paths = await ask(client, cache, f"stock-ways:{name}", walk.query(tile, 60), walk.parse)
            if found is None or paths is None:
                missing += 1
                continue
            for kind, list_ in found.items():  # what lies on the seam of two tiles comes twice
                kept = things.setdefault(kind, [])
                kept.extend(v for v in list_ if v not in kept)
            ways.update((tuple(way["n"]), way) for way in paths)
        if missing:
            print(f"{missing} tiles did not come; run this again later, the others are kept")
            return 1
    out.mkdir(parents=True, exist_ok=True)
    fresh, size = set(), 0
    for f, v in zip(frames, wide):
        for key, value in ((key_of(f.envelope), held.value if (held := cache.get(key_of(f.envelope))) else cut(things, f.envelope)), (walk.key_of(v), cut_ways(list(ways.values()), v))):
            size += write(out, key, value)
            fresh.add(shelf(out, key))
    for old in set(out.glob("*.json.gz")) - fresh:
        old.unlink()
    print(f"{len(frames)} schools, {len(ways)} ways in the city, {size / 1e6:.1f} MB")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Stores OpenStreetMap's part for every school.")
    parser.add_argument("--out", type=Path, required=True)
    raise SystemExit(asyncio.run(stock(parser.parse_args().out)))
