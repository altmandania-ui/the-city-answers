"""OpenStreetMap through Overpass: crossings, traffic signals, benches, bollards, street lamps, fences and walls.
The request carries a generic User-Agent and nothing that names a person or a project."""
from __future__ import annotations

import asyncio
import gzip
import hashlib
import json
import os
import time
import zlib
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
from pyproj import Transformer
from shapely.geometry import LineString, box

from .gis import Envelope
from .cache import WEEK, Cached
from .hub import Hub

ENDPOINTS = ("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter")
HEADERS = {"User-Agent": "school-walk-planner/0.1"}
TIMEOUT = httpx.Timeout(25, connect=5)
BUDGET = 25  # seconds for one server, its one retry included
RETRY_WAIT = 2  # seconds before the one retry of a busy server
HEDGE = 4  # seconds the main server has alone before the mirror is asked as well
WIDE = 180  # seconds the server may take over the whole city's request
BUSY = {429, 502, 503, 504}

_to_wgs = Transformer.from_crs(2039, 4326, always_xy=True)
_to_grid = Transformer.from_crs(4326, 2039, always_xy=True)

Point = tuple[float, float]


@dataclass(frozen=True)
class Osm:
    crossings: list[dict[str, Any]]
    """{"at": [east, north], "signals": the crossing itself is tagged as having a traffic light}"""
    signals: list[Point]
    benches: list[Point]
    bollards: list[Point]
    lamps: list[Point]
    barriers: list[dict[str, Any]]
    """{"kind": "fence" | "wall", "line": [[east, north], ...]}"""
    at: float


def bbox(envelope: Envelope) -> tuple[float, float, float, float]:
    """south, west, north, east in degrees (Overpass's order), wide enough to hold all four corners of the envelope"""
    w, s, e, n = envelope
    lons, lats = zip(*(_to_wgs.transform(x, y) for x, y in ((w, s), (w, n), (e, s), (e, n))))
    return round(min(lats), 6), round(min(lons), 6), round(max(lats), 6), round(max(lons), 6)


def query(envelope: Envelope, seconds: int = 25) -> str:
    area = ",".join(map(str, bbox(envelope)))
    return (
        f"[out:json][timeout:{seconds}];("
        f'node["highway"~"^(crossing|traffic_signals|street_lamp)$"]({area});'
        f'node["amenity"="bench"]({area});'
        f'node["barrier"="bollard"]({area});'
        f'way["barrier"~"^(fence|wall)$"]({area});'
        ");out geom;"
    )


def to_grid(lon: float, lat: float) -> list[float]:
    """degrees to grid metres"""
    return _grid(lon, lat)


def to_degrees(x: float, y: float) -> tuple[float, float]:
    """grid metres to longitude and latitude"""
    return _to_wgs.transform(x, y)


def _grid(lon: float, lat: float) -> list[float]:
    x, y = _to_grid.transform(lon, lat)
    return [round(x, 2), round(y, 2)]


def parse(elements: list[dict[str, Any]]) -> dict[str, list[Any]]:
    """Sorts Overpass elements by the tag that was asked for, in grid metres. Tags are read and dropped: nothing else is kept."""
    out: dict[str, list[Any]] = {"crossings": [], "signals": [], "benches": [], "bollards": [], "lamps": [], "barriers": []}
    for el in elements:
        if not isinstance(el, dict):
            continue
        tags = el.get("tags") if isinstance(el.get("tags"), dict) else {}
        if el.get("type") == "node":
            if not isinstance(el.get("lon"), (int, float)) or not isinstance(el.get("lat"), (int, float)):
                continue
            at = _grid(el["lon"], el["lat"])
            if tags.get("highway") == "crossing":
                lit = tags.get("crossing") == "traffic_signals" or tags.get("crossing:signals") == "yes"
                out["crossings"].append({"at": at, "signals": lit})
            elif tags.get("highway") == "traffic_signals":
                out["signals"].append(at)
            elif tags.get("highway") == "street_lamp":
                out["lamps"].append(at)
            elif tags.get("amenity") == "bench":
                out["benches"].append(at)
            elif tags.get("barrier") == "bollard":
                out["bollards"].append(at)
        elif el.get("type") == "way" and tags.get("barrier") in ("fence", "wall"):
            line = [_grid(p["lon"], p["lat"]) for p in el.get("geometry") or [] if isinstance(p, dict) and "lon" in p and "lat" in p]
            if len(line) > 1:
                out["barriers"].append({"kind": tags["barrier"], "line": line})
    return out


class OsmError(RuntimeError):
    pass


def elements_of(data: Any) -> list[dict[str, Any]]:
    """The elements of an Overpass reply. Overpass answers HTTP 200 with a `remark` when the query ran out of time or memory,
    and then the elements are partial or none: that is a failure, not "nothing there"."""
    if not isinstance(data, dict) or not isinstance(data.get("elements"), list):
        raise OsmError("not an Overpass reply")
    if data.get("remark"):
        raise OsmError(str(data["remark"])[:120])
    return data["elements"]


async def _ask(hub: Hub, url: str, text: str) -> list[dict[str, Any]]:
    async with hub.overpass:
        hub.asked += 1
        reply = await hub.client.post(url, data={"data": text}, headers=HEADERS, timeout=TIMEOUT)
        if reply.status_code in BUSY:  # the public server says "at capacity" often, and answers a moment later
            await asyncio.sleep(RETRY_WAIT)
            reply = await hub.client.post(url, data={"data": text}, headers=HEADERS, timeout=TIMEOUT)
    reply.raise_for_status()
    return elements_of(reply.json())


async def _first(hub: Hub, text: str) -> list[dict[str, Any]] | None:
    """The main server's answer; when it has not come after HEDGE seconds (or it failed) the mirror is asked too, and the
    first good answer wins. Each server has BUDGET seconds. None when both fail."""

    async def ask(url: str) -> list[dict[str, Any]] | None:
        try:
            async with asyncio.timeout(BUDGET):
                return await _ask(hub, url, text)
        except (httpx.HTTPError, TimeoutError, ValueError, KeyError, OsmError):
            return None

    main = asyncio.create_task(ask(ENDPOINTS[0]))
    done, _ = await asyncio.wait({main}, timeout=HEDGE)
    if done and main.result() is not None:
        return main.result()
    racing = {main, asyncio.create_task(ask(ENDPOINTS[1]))}
    answer = None
    while racing and answer is None:
        done, racing = await asyncio.wait(racing, return_when=asyncio.FIRST_COMPLETED)
        answer = next((t.result() for t in done if t.result() is not None), None)
    for task in racing:
        task.cancel()
    return answer


def shelf(folder: Path, key: str) -> Path:
    return folder / f"{hashlib.sha1(key.encode()).hexdigest()[:20]}.json.gz"


def stored(key: str) -> Cached | None:
    """The copy that travels with the server (OSM_DIR, written by app.stock), so that a server that has just woken up with an
    empty disk does not depend on Overpass, which often refuses. Not used when OSM_DIR is not set."""
    folder = os.environ.get("OSM_DIR")
    if not folder:
        return None
    try:
        data = json.loads(gzip.decompress(shelf(Path(folder), key).read_bytes()))
        return Cached(data["value"], float(data["at"])) if data["key"] == key else None
    except (OSError, EOFError, zlib.error, ValueError, KeyError, TypeError):
        return None


def _held(hub: Hub, key: str) -> Osm | None:
    """the cached copy, if it has the shape of one"""
    held = stored(key) or hub.cache.get(key)
    try:
        return Osm(**held.value, at=held.at) if held and all(isinstance(v, list) for v in held.value.values()) else None
    except (TypeError, AttributeError):
        return None


async def fetch_osm(hub: Hub, envelope: Envelope) -> Osm | None:
    """What OpenStreetMap has inside the envelope. None when both servers fail and there is no old copy (a failure is never cached)."""
    key = key_of(envelope)

    async def pull() -> Osm | None:
        held = _held(hub, key)
        if held and (time.time() - held.at < WEEK or os.environ.get("OSM_DIR")):
            return held
        if not hub.failed_lately(key):
            elements = await _first(hub, query(envelope))
            if elements is not None:
                entry = hub.cache.put(key, parse(elements))
                return Osm(**entry.value, at=entry.at)
            hub.remember_failure(key)
        return held

    return await hub.once(key, pull)


async def ask_osm(hub: Hub, key: str, text: str, read: Callable[[list[dict[str, Any]]], Any], ttl: float) -> Any | None:
    """any other question to Overpass, with the same manners: cached, one at a time, an old copy when it is down, None when there is none"""

    async def pull() -> Any | None:
        kept = await asyncio.to_thread(stored, key)
        if kept:
            return kept.value
        held = hub.cache.get(key)
        if held and held.fresh(ttl):
            return held.value
        if not hub.failed_lately(key):
            elements = await _first(hub, text)
            if elements is not None:
                return hub.cache.put(key, read(elements)).value
            hub.remember_failure(key)
        return held.value if held else None

    return await hub.once(key, pull)


def key_of(envelope: Envelope) -> str:
    return f"osm:{','.join(map(str, envelope))}"


def cut(city: dict[str, list[Any]], envelope: Envelope) -> dict[str, list[Any]]:
    """the part of a wider pull that lies in the envelope; a fence is kept whole when any of it does, as Overpass itself does"""
    w, s, e, n = envelope
    inside = lambda at: w <= at[0] <= e and s <= at[1] <= n
    frame = box(w, s, e, n)
    return {
        "crossings": [c for c in city["crossings"] if inside(c["at"])],
        **{k: [at for at in city[k] if inside(at)] for k in ("signals", "benches", "bollards", "lamps")},
        "barriers": [b for b in city["barriers"] if LineString(b["line"]).intersects(frame)],
    }


async def fill_cache(hub: Hub, envelopes: Sequence[Envelope]) -> bool:
    """One request for the area that holds all the envelopes, cut and cached for each. Saving every school asks Overpass once
    this way; a request a school makes the public server refuse after a few dozen. False when no server answered."""
    around = (min(v[0] for v in envelopes), min(v[1] for v in envelopes), max(v[2] for v in envelopes), max(v[3] for v in envelopes))
    for url in ENDPOINTS:
        try:
            hub.asked += 1
            reply = await hub.client.post(url, data={"data": query(around, WIDE)}, headers=HEADERS, timeout=httpx.Timeout(WIDE + 20, connect=10))
            reply.raise_for_status()
            city = parse(elements_of(reply.json()))
        except (httpx.HTTPError, ValueError, KeyError, OsmError) as error:
            print(f"{url}: {type(error).__name__} {str(error)[:120]}")
            continue
        for envelope in envelopes:
            hub.cache.put(key_of(envelope), cut(city, envelope))
        return True
    return False
