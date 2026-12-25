"""How children walk to the school: the walking network, the homes, and the shortest walk from every home to the gate.

Nobody counted these walks. They are worked out: from every home within 600 m that the city assigns to the school (from every
ordinary building there when the city assigns none, as with a high school), along the streets and paths of
OpenStreetMap, the shortest way to the gate, with a slight preference for paths over main roads. A building counts by its
footprint times its floors. The page says so wherever it uses them."""
from __future__ import annotations

import heapq
import math
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Any

from shapely import STRtree
from shapely.geometry import LineString, Point

from . import gis
from .cache import WEEK
from .geometry import Frame, polygon_of
from .hub import Hub
from .osm import ask_osm, bbox, to_grid

AROUND = 600  # metres from the school from which homes are taken
FARTHEST = 1000  # metres of walking: a longer walk is not counted
STEP = 12  # metres between the points of the network, so that a home or a gate joins it near where it stands
PASS_M = 22  # a walk passes a place this near it
SNAP_M = 90  # a home farther than this from any street is not joined
MINUTE_M = 48  # a minute of a child's walk (the site's own measure)
ADDRESS_M = 4  # an address belongs to a building this near it
ENOUGH_HOMES = 15  # with fewer assigned buildings in reach, all the buildings around are taken
HOME_MIN_M2 = 60
ORDINARY = "מבנה רגיל"
NOT_WALKED = "motorway|motorway_link|trunk|trunk_link|construction|proposed|corridor|raceway|cycleway|elevator|platform"
# how long a metre feels: children are led along paths and away from main roads when the ways are nearly equal
FEELS = {"primary": 1.2, "primary_link": 1.2, "secondary": 1.15, "secondary_link": 1.15, "service": 1.1, "steps": 1.2,
         "footway": 0.95, "path": 0.95, "pedestrian": 0.92, "living_street": 0.95}

XY = tuple[float, float]


@dataclass(frozen=True)
class Home:
    at: XY
    weight: float


def query(envelope: gis.Envelope, seconds: int = 25) -> str:
    area = ",".join(map(str, bbox(envelope)))
    return f'[out:json][timeout:{seconds}];way["highway"]["highway"!~"^({NOT_WALKED})$"]["foot"!="no"]["access"!~"^(private|no)$"]({area});out geom;'


def parse(elements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """each way as its kind, its node ids and its points in grid metres; nothing else is kept"""
    out = []
    for el in elements:
        nodes, line = el.get("nodes"), el.get("geometry")
        if el.get("type") != "way" or not isinstance(nodes, list) or not isinstance(line, list) or len(nodes) != len(line):
            continue
        points = [to_grid(p["lon"], p["lat"]) if isinstance(p, dict) and "lon" in p and "lat" in p else None for p in line]
        out.append({"k": (el.get("tags") or {}).get("highway", ""), "n": nodes, "p": points})
    return out


def around(frame: Frame) -> gis.Envelope:
    return (math.floor(frame.east - AROUND), math.floor(frame.north - AROUND), math.ceil(frame.east + AROUND), math.ceil(frame.north + AROUND))


def key_of(envelope: gis.Envelope) -> str:
    return f"walk:{','.join(map(str, envelope))}"


async def fetch_ways(hub: Hub, frame: Frame) -> list[dict[str, Any]] | None:
    """the walking network around the school; None when OpenStreetMap did not answer and there is no old copy"""
    envelope = around(frame)
    return await ask_osm(hub, key_of(envelope), query(envelope), parse, WEEK)


def assigned_to(features: Sequence[gis.Feature], school: str) -> list[Point]:
    """the addresses the city assigns to this school. A point may carry several schools ("30262,31401"): the family chooses."""
    out = []
    for f in features:
        codes = {c.strip() for v in f["a"].values() if v for c in str(v).split(",")}
        if school in codes and isinstance(f["g"].get("x"), (int, float)) and isinstance(f["g"].get("y"), (int, float)):
            out.append(Point(f["g"]["x"], f["g"]["y"]))
    return out


def homes_of(features: Sequence[gis.Feature], school: Point, addresses: Sequence[Point] | None = None) -> list[Home]:
    """ordinary buildings of a home's size, but the school's own; with addresses, only the buildings that have one of them"""
    tree = STRtree(addresses) if addresses else None
    out = []
    for f in features:
        shape = polygon_of(f["g"]) if f["a"].get("t_sug_mivne") == ORDINARY else None
        if shape is None or shape.area < HOME_MIN_M2 or shape.distance(school) < 15:
            continue
        if tree is not None and not len(tree.query(shape, predicate="dwithin", distance=ADDRESS_M)):
            continue
        floors = f["a"].get("ms_komot")
        at = shape.representative_point()
        out.append(Home((at.x, at.y), shape.area * min(30, max(1, int(floors or 2)))))
    return out


class Network:
    """The streets as a graph of points at most 12 m apart. Only its largest connected part is kept."""

    def __init__(self, ways: Sequence[dict[str, Any]]) -> None:
        self.at: list[XY] = []
        self.next: list[list[tuple[int, float, float]]] = []
        """point -> (neighbour, metres, how long it feels)"""
        index: dict[Any, int] = {}
        for way in ways:
            feels, last = FEELS.get(way["k"], 1.0), None
            for node, p in zip(way["n"], way["p"]):
                if p is None:
                    last = None
                    continue
                here = index.get(node)
                if here is None:
                    here = index[node] = self._add((p[0], p[1]))
                if last is not None and last != here:
                    self._join(last, here, feels)
                last = here
        self._keep_largest()
        self.tree = STRtree([Point(p) for p in self.at]) if self.at else None

    def _add(self, p: XY) -> int:
        self.at.append(p)
        self.next.append([])
        return len(self.at) - 1

    def _join(self, a: int, b: int, feels: float) -> None:
        (ax, ay), (bx, by) = self.at[a], self.at[b]
        metres = math.hypot(bx - ax, by - ay)
        parts, last = max(1, math.ceil(metres / STEP)), a
        for i in range(1, parts + 1):
            here = b if i == parts else self._add((ax + (bx - ax) * i / parts, ay + (by - ay) * i / parts))
            self.next[last].append((here, metres / parts, metres / parts * feels))
            self.next[here].append((last, metres / parts, metres / parts * feels))
            last = here

    def _keep_largest(self) -> None:
        seen, best = [False] * len(self.at), []
        for start in range(len(self.at)):
            if seen[start]:
                continue
            seen[start], part = True, [start]
            for i in part:
                for j, _, _ in self.next[i]:
                    if not seen[j]:
                        seen[j] = True
                        part.append(j)
            best = max(best, part, key=len)
        new = {old: i for i, old in enumerate(sorted(best))}
        self.next = [[(new[j], m, f) for j, m, f in self.next[old]] for old in new]
        self.at = [self.at[old] for old in new]

    def nearest(self, at: XY, reach: float = SNAP_M) -> int | None:
        if self.tree is None:
            return None
        i = int(self.tree.nearest(Point(at)))
        return i if math.dist(self.at[i], at) <= reach else None

    def near(self, shape: Any, reach: float) -> list[int]:
        return [] if self.tree is None else [int(i) for i in self.tree.query(shape, predicate="dwithin", distance=reach)]


@dataclass
class Walks:
    """The shortest walk from every point of the network to the gate, and how many homes' walks use each point."""

    net: Network
    gate: int
    homes: list[tuple[int, float]]
    """(point, weight) of every home that is joined and near enough"""
    to: list[int] = field(default_factory=list)
    """point -> the next point on the way to the gate; -1 at the gate and where there is no way"""
    metres: list[float] = field(default_factory=list)
    order: list[int] = field(default_factory=list)
    """points from the gate outward"""
    flow: list[float] = field(default_factory=list)
    """point -> the share of all homes whose walk goes through it, 0 to 1"""

    def path(self, start: int) -> list[int]:
        out = [start]
        while self.to[out[-1]] >= 0:
            out.append(self.to[out[-1]])
        return out

    def passing(self, points: Sequence[int]) -> list[bool]:
        """for every home: does its walk go through one of these points"""
        hit = [False] * len(self.net.at)
        for i in points:
            hit[i] = True
        for i in self.order:
            if self.to[i] >= 0 and hit[self.to[i]]:
                hit[i] = True
        return [hit[p] for p, _ in self.homes]


def walks_to(net: Network, gate: XY, homes: Sequence[Home]) -> Walks | None:
    start = net.nearest(gate, 150)
    if start is None:
        return None
    count = len(net.at)
    cost, metres, to, order, done = [math.inf] * count, [math.inf] * count, [-1] * count, [], [False] * count
    cost[start], metres[start] = 0.0, 0.0
    queue = [(0.0, start)]
    while queue:
        c, i = heapq.heappop(queue)
        if done[i]:
            continue
        done[i] = True
        order.append(i)
        for j, m, f in net.next[i]:
            if c + f < cost[j]:
                cost[j], metres[j], to[j] = c + f, metres[i] + m, i
                heapq.heappush(queue, (cost[j], j))
    joined = [(p, h.weight) for h in homes if (p := net.nearest(h.at)) is not None and metres[p] <= FARTHEST]
    total = sum(w for _, w in joined) or 1.0
    flow = [0.0] * count
    for p, w in joined:
        flow[p] += w / total
    for i in reversed(order):
        if to[i] >= 0:
            flow[to[i]] += flow[i]
    return Walks(net, start, joined, to, metres, order, flow)


def lines(walks: Walks, least: float = 0.03) -> list[tuple[float, list[XY]]]:
    """The used streets as lines, each with its share of the walks: a line runs on while the share stays about the same."""
    out: list[tuple[float, list[XY]]] = []
    feeds: dict[int, list[int]] = {}
    for i in walks.order:
        if walks.to[i] >= 0 and walks.flow[i] >= least:
            feeds.setdefault(walks.to[i], []).append(i)
    todo = [(walks.gate, i) for i in feeds.get(walks.gate, [])]
    while todo:
        root, i = todo.pop()
        share, line = walks.flow[i], [walks.net.at[root], walks.net.at[i]]
        while True:
            onward = sorted(feeds.get(i, []), key=lambda j: -walks.flow[j])
            if not onward or walks.flow[onward[0]] < share * 0.85:
                todo += [(i, j) for j in onward]
                break
            todo += [(i, j) for j in onward[1:]]
            i = onward[0]
            line.append(walks.net.at[i])
        out.append((share, line[::-1]))
    return out


def _ahead(walks: Walks, i: int, metres: float) -> int:
    start = walks.metres[i]
    while walks.to[i] >= 0 and start - walks.metres[i] < metres:
        i = walks.to[i]
    return i


def _bearing(a: XY, b: XY) -> float:
    return math.atan2(b[1] - a[1], b[0] - a[0])


def turns(walks: Walks, least: float = 0.1, apart: float = 40) -> list[tuple[int, float]]:
    """(point, share) where many walks turn a corner: the way 24 m before and 24 m after differ by 50 degrees or more"""
    found = []
    for i in walks.order:
        if walks.flow[i] < least or walks.metres[i] < 30:
            continue
        behind = i
        while True:  # back along the busiest way that leads here
            feeders = [j for j, _, _ in walks.net.next[behind] if walks.to[j] == behind and walks.flow[j] >= least]
            if not feeders or walks.metres[behind] - walks.metres[i] >= 24:
                break
            behind = max(feeders, key=lambda j: walks.flow[j])
        ahead = _ahead(walks, i, 24)
        if walks.metres[behind] - walks.metres[i] < 18:
            continue
        a, b, c = walks.net.at[behind], walks.net.at[i], walks.net.at[ahead]
        angle = abs(math.degrees(math.remainder(_bearing(b, c) - _bearing(a, b), 2 * math.pi)))
        if angle >= 50:
            step = next((j for j, _, _ in walks.net.next[i] if walks.to[j] == i and walks.flow[j] >= least), i)
            here = 0.0 if step == i or walks.to[i] < 0 else abs(math.degrees(math.remainder(_bearing(b, walks.net.at[walks.to[i]]) - _bearing(walks.net.at[step], b), 2 * math.pi)))
            found.append((here, i, walks.flow[behind]))  # of the points around one corner, the one that bends most is the corner
    out: list[tuple[int, float]] = []
    for _, i, share in sorted(found, key=lambda t: (-round(t[2], 2), -round(t[0]), walks.metres[t[1]])):
        if all(math.dist(walks.net.at[i], walks.net.at[j]) >= apart for j, _ in out):
            out.append((i, share))
    return out


def straights(walks: Walks, least: float = 0.1, length: float = 36) -> list[tuple[LineString, float]]:
    """(line, share): straight parts of the busy ways, 36 m and longer, where a long thing on the sidewalk has room"""
    out = []
    for share, line in lines(walks, least):
        run = [line[0]]
        for p in [*line[1:], None]:
            straight = p is not None and (len(run) < 3 or abs(math.degrees(math.remainder(_bearing(run[-1], p) - _bearing(run[0], run[-1]), 2 * math.pi))) < 14)
            if straight:
                run.append(p)
                continue
            if len(run) > 1 and LineString(run).length >= length:
                out.append((LineString(run), share))
            run = [run[-1]] + ([p] if p is not None else [])
    return sorted(out, key=lambda t: -t[1] * min(120, t[0].length))
