"""Where cars park, as scripts/parking/find_cars.py found it in the city's aerial photos. Read from files; a school without a
file is a school that was not looked at, which is not the same as a street without cars."""
from __future__ import annotations

import json
import math
from pathlib import Path

from shapely.geometry import Polygon

from .geometry import Frame
from .models import Parking

FOLDER = Path(__file__).resolve().parents[1] / "data" / "parking"


def cars_at(school: str, folder: Path = FOLDER) -> tuple[int, list[Polygon]] | None:
    """the year of the photo and the parked cars as boxes in grid metres; None when the school was not looked at"""
    if not (school.isascii() and school.isdigit()):
        return None
    try:
        held = json.loads((folder / f"{school}.json").read_text(encoding="utf-8"))
        return int(held["photo"]), [box(*car[:5]) for car in held["parked"]]
    except (OSError, ValueError, KeyError, TypeError):
        return None


def box(x: float, y: float, length: float, width: float, angle: float) -> Polygon:
    c, s = math.cos(angle), math.sin(angle)
    return Polygon([(x + c * i * length / 2 - s * j * width / 2, y + s * i * length / 2 + c * j * width / 2) for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1))])


def parking_of(school: str, frame: Frame, folder: Path = FOLDER) -> Parking:
    held = cars_at(school, folder)
    if held is None:
        return Parking(photo=None, cars=[])
    return Parking(photo=held[0], cars=[frame.path(car.exterior.coords[:4]) for car in held[1] if frame.box.contains(car.centroid)])
