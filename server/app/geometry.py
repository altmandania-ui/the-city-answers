"""Grid metres to map units, and the shapes of the base map. Every distance, clip and simplification is done in grid metres
(EPSG:2039); the map's units come last, because the map is squashed north-south."""
from __future__ import annotations

import math
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from typing import Any

from shapely import STRtree
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.geometry.base import BaseGeometry
from shapely.ops import linemerge
from shapely.validation import make_valid

UNITS_PER_METRE = 7.4
SQUASH = 0.74
RADIUS = 330  # metres from the school point to each edge of the frame
RINGS = (100, 200, 300)
REACH = 300  # metres: places farther than this from the school are not kept

XY = list[float]


@dataclass(frozen=True)
class Frame:
    """The square of grid around a school, and the same convention as the hand-made maps for turning it into map units."""

    east: float
    north: float

    @property
    def width(self) -> float:
        return round(UNITS_PER_METRE * 2 * RADIUS, 1)

    @property
    def height(self) -> float:
        return round(UNITS_PER_METRE * SQUASH * 2 * RADIUS, 1)

    @property
    def box(self) -> Polygon:
        return box(self.east - RADIUS, self.north - RADIUS, self.east + RADIUS, self.north + RADIUS)

    @property
    def envelope(self) -> tuple[int, int, int, int]:
        """the frame in whole metres, a little wider, as the cache key and the query of every layer"""
        return (math.floor(self.east - RADIUS), math.floor(self.north - RADIUS), math.ceil(self.east + RADIUS), math.ceil(self.north + RADIUS))

    @property
    def school(self) -> Point:
        return Point(self.east, self.north)

    def to_map(self, east: float, north: float) -> XY:
        x = UNITS_PER_METRE * (east - (self.east - RADIUS))
        y = UNITS_PER_METRE * SQUASH * ((self.north + RADIUS) - north)
        return [round(x, 1), round(y, 1)]

    def path(self, coords: Iterable[Sequence[float]]) -> list[XY]:
        """a line or ring in map units, without the repeats that rounding makes"""
        out: list[XY] = []
        for c in coords:
            p = self.to_map(c[0], c[1])
            if not out or out[-1] != p:
                out.append(p)
        return out

    def metres(self, east: float, north: float) -> float:
        return math.hypot(east - self.east, north - self.north)


def polygon_of(geometry: dict[str, Any] | None) -> BaseGeometry | None:
    """an ArcGIS polygon (outline rings and hole rings together) as a valid shape"""
    rings = [r for r in (geometry or {}).get("rings", []) if len(r) >= 4]
    if not rings:
        return None
    shape: BaseGeometry | None = None
    for ring in rings:
        part = Polygon(ring)
        part = part if part.is_valid else make_valid(part)
        shape = part if shape is None else shape.symmetric_difference(part)
    return shape


def lines_of(geometry: dict[str, Any] | None) -> list[LineString]:
    return [LineString(p) for p in (geometry or {}).get("paths", []) if len(p) > 1]


def point_of(geometry: dict[str, Any] | None) -> Point | None:
    g = geometry or {}
    return Point(g["x"], g["y"]) if isinstance(g.get("x"), (int, float)) and isinstance(g.get("y"), (int, float)) else None


def polygons_in(shape: BaseGeometry) -> list[Polygon]:
    if isinstance(shape, Polygon):
        return [shape]
    return [g for g in getattr(shape, "geoms", []) for g in polygons_in(g)]


def lines_in(shape: BaseGeometry) -> list[LineString]:
    if isinstance(shape, LineString):
        return [shape] if shape.length > 0 else []
    return [g for g in getattr(shape, "geoms", []) for g in lines_in(g)]


def clipped_rings(shape: BaseGeometry, frame: Frame, tolerance: float, min_area: float = 4.0) -> list[list[XY]]:
    """the outlines of a shape inside the frame, simplified, slivers dropped, in map units"""
    out: list[list[XY]] = []
    for poly in polygons_in(shape.intersection(frame.box)):
        slim = poly.simplify(tolerance)
        if slim.is_empty or slim.area < min_area:
            continue
        ring = frame.path(slim.exterior.coords)
        if len(ring) >= 4:
            out.append(ring)
    return out


def merged(lines: Iterable[LineString]) -> list[LineString]:
    """segments joined end to end into the longest lines they make"""
    lines = list(lines)
    return lines_in(linemerge(MultiLineString(lines))) if lines else []


def clipped_lines(lines: Iterable[LineString], frame: Frame, tolerance: float, min_length: float = 2.0) -> list[LineString]:
    out: list[LineString] = []
    for line in lines:
        out += [part.simplify(tolerance) for part in lines_in(line.intersection(frame.box)) if part.length >= min_length]
    return out


def longest_segment(lines: Iterable[LineString]) -> tuple[tuple[float, float], tuple[float, float]] | None:
    best, length = None, 0.0
    for line in lines:
        coords = list(line.coords)
        for a, b in zip(coords, coords[1:]):
            d = math.hypot(b[0] - a[0], b[1] - a[1])
            if d > length:
                best, length = ((a[0], a[1]), (b[0], b[1])), d
    return best


def label_rotation(a: XY, b: XY) -> float:
    """the angle of a segment in map units, in degrees, turned so the text never reads upside down (-90 to 90)"""
    angle = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    if angle > 90:
        angle -= 180
    elif angle <= -90:
        angle += 180
    return round(angle, 1)


def clusters(points: Sequence[tuple[float, float]], reach: float) -> list[list[int]]:
    """Groups of points chained by steps no longer than `reach` (each point within reach of another of its group).
    Returns the indexes of each group, groups in the order of their first point."""
    parent = list(range(len(points)))

    def find(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    if points:
        tree = STRtree([Point(p) for p in points])
        for i, p in enumerate(points):
            for j in tree.query(Point(p).buffer(reach)):
                if j > i and math.hypot(points[j][0] - p[0], points[j][1] - p[1]) <= reach:
                    parent[find(int(j))] = find(i)
    groups: dict[int, list[int]] = {}
    for i in range(len(points)):
        groups.setdefault(find(i), []).append(i)
    return list(groups.values())


def middle_member(points: Sequence[tuple[float, float]]) -> int:
    """the index of the point nearest the centre of its group: a real point, not an average that may fall in a road"""
    cx = sum(p[0] for p in points) / len(points)
    cy = sum(p[1] for p in points) / len(points)
    return min(range(len(points)), key=lambda i: math.hypot(points[i][0] - cx, points[i][1] - cy))


class Near:
    """Nearest-thing questions over a fixed set of shapes."""

    def __init__(self, shapes: Sequence[BaseGeometry]) -> None:
        self.shapes = list(shapes)
        self.tree = STRtree(self.shapes) if self.shapes else None

    def nearest(self, point: Point, reach: float) -> int | None:
        """the index of the nearest shape within reach, or None"""
        if self.tree is None:
            return None
        hits = self.tree.query(point.buffer(reach))
        best = min(hits, key=lambda i: self.shapes[int(i)].distance(point), default=None)
        return int(best) if best is not None and self.shapes[int(best)].distance(point) <= reach else None

    def any_within(self, point: Point, reach: float) -> bool:
        return self.nearest(point, reach) is not None
