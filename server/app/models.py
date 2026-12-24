"""The JSON contract shared with the frontend."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

XY = list[float]
"""[x, y] in map units"""
PlaceKind = Literal["gate", "crossing", "site", "shop", "garden", "bench", "bollards", "lamp", "fence", "quiet", "kinder"]
LayerId = Literal["safety", "orientation", "play", "sound", "explanation", "community", "voice", "time"]


class School(BaseModel):
    id: str
    name: str
    street: str | None
    house: str | None
    stage: str | None
    kind: str | None
    known: str | None
    """the slug of the hand-made map of this school, when it has one"""
    approx: bool = False
    """found only by a near spelling of what was typed"""


class SchoolList(BaseModel):
    schools: list[School]


class PlanSchool(School):
    at: XY
    elementary: bool


class FrameOut(BaseModel):
    width: float
    height: float
    unitsPerMetre: float
    squash: float
    radius: int
    rings: list[int]


class Building(BaseModel):
    ring: list[XY]
    floors: int | None
    school: bool


class Green(BaseModel):
    ring: list[XY]
    name: str | None


class StreetOut(BaseModel):
    name: str | None
    kmh: int | None
    line: list[XY]


class Label(BaseModel):
    name: str
    at: XY
    rot: float


class Base(BaseModel):
    blocks: list[list[XY]]
    buildings: list[Building]
    green: list[Green]
    streets: list[StreetOut]
    labels: list[Label]
    trees: list[XY]


class Place(BaseModel):
    id: str
    kind: PlaceKind
    title: str
    body: str | None
    at: XY
    metres: int
    source: Literal["city", "osm", "computed"]
    fast: bool | None
    """crossings: a 50 km/h street with no signal. null when the streets' speed limits did not load"""
    shade: bool | None
    """a big tree (canopy of 200 m² and more) within about 30 m. null when the canopies did not load"""
    street: str | None
    """the named street within 30 m, used to keep one place a street in a suggestion"""
    label: str
    """something short to print on a button: a garden's or kindergarten's own name, else the street, else the title"""
    line: list[XY] | None = None
    """quiet only: the stretch itself"""
    ring: list[XY] | None = None
    """site only: the plot"""
    known: bool | None = None
    """gate only: true when it is the gate of the school's hand-made map, false when it is the city's point for the school"""


class ProposedLayer(BaseModel):
    layer: LayerId
    why: str


class Unplaced(BaseModel):
    item: int
    name: str
    img: str
    layers: list[LayerId]
    """stated layers first, then the ones proposed by the layer's definition"""
    proposedLayers: list[ProposedLayer]
    need: list[str]
    why: str
    code: str | None
    today: str | None
    sentence: str | None


class Suggestion(Unplaced):
    places: list[str]
    """every place that fits, the ones to show first at the head"""
    more: int
    """how many there are past the first three"""
    fit: dict[str, str]
    """by kind of place: why a place of that kind fits the item, from the matching rule alone"""


class Note(BaseModel):
    key: str
    text: str


class SourceOut(BaseModel):
    name: str
    pulled: str


class Plan(BaseModel):
    school: PlanSchool
    frame: FrameOut
    base: Base
    places: list[Place]
    suggestions: list[Suggestion]
    unplaced: list[Unplaced]
    notes: list[Note]
    missing: list[str]
    sources: list[SourceOut]


class Health(BaseModel):
    ok: bool
