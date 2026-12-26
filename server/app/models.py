"""The JSON contract shared with the frontend."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

XY = list[float]
"""[x, y] in map units"""
PlaceKind = Literal["gate", "crossing", "site", "shop", "garden", "bench", "bollards", "lamp", "fence", "quiet", "kinder", "turn", "walk"]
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


# ---------- the thinking (POST /api/schools/<id>/think) ----------
class ThinkIn(BaseModel):
    """What the person asks. Nothing of it is stored: a home is a point on the map that lives for one answer."""

    count: int = Field(5, ge=1, le=12)
    care: list[LayerId] = Field(default_factory=list, max_length=8)
    """the layers that matter to them; none means all alike"""
    gate: XY | None = None
    """where they say the gate is, in map units"""
    home: XY | None = None
    mine: bool = False
    """choose for the walk from this home alone"""
    keep: list[str] = Field(default_factory=list, max_length=12)
    """"<place>:<item>": stays in the plan"""
    skip: list[str] = Field(default_factory=list, max_length=80)
    """"<place>:<item>", or a place: never offered"""

    @field_validator("gate", "home")
    @classmethod
    def on_the_map(cls, at: XY | None) -> XY | None:
        if at is not None and (len(at) != 2 or not (-200 <= at[0] <= 5100 and -200 <= at[1] <= 3900)):
            raise ValueError("not a point of the map")
        return at


class WalkLine(BaseModel):
    share: float
    """how much of the walks use it, 0 to 1: the width to draw it, never a number to print"""
    line: list[XY]


class Swap(BaseModel):
    key: str
    item: int
    name: str
    img: str


class Parking(BaseModel):
    photo: int | None
    """the year of the aerial photo; null when this school was not looked at"""
    cars: list[list[XY]]
    """each parked car as four corners, in map units"""


ThingKind = Literal["lamp", "wire", "wall-lamp", "hydrant", "stop", "bikes", "recycling", "board", "signal", "toilet", "water", "sculpture", "monument", "moto", "scooter",
                    "fitness", "cats", "nest", "shelter", "phone", "bench", "bollard"]
TreeKind = Literal["palm", "fan-palm", "cypress", "pine", "ficus", "jacaranda", "flame", "olive", "round"]


class Thing(BaseModel):
    kind: ThingKind
    at: XY
    n: int | None = None
    """how many: lamp heads on a pole, bins, motorcycles in the bay"""
    name: str | None = None
    """a bus stop's, a sculpture's or a monument's own name"""


class Tree(BaseModel):
    at: XY
    kind: TreeKind
    name: str | None


class Crown(BaseModel):
    at: XY
    r: float
    """metres"""


class Shop(BaseModel):
    at: XY
    says: str
    """what kind of place it is, never whose"""
    group: Literal["food", "grocery", "shop", "care", "service"]


class Number(BaseModel):
    at: XY
    n: int
    street: str | None = None  # the name the city itself writes in the address


class Height(BaseModel):
    at: XY
    metres: float


class Bikeway(BaseModel):
    line: list[XY]
    width: float | None
    both: bool
    road: bool


class Barrier(BaseModel):
    line: list[XY]
    wall: bool


class Crossing(BaseModel):
    """a pedestrian crossing, each on its own: at a junction there may be four"""

    at: XY
    lit: bool
    """it has a traffic light"""


class Way(BaseModel):
    """a street a car can drive in: the middle of its road, and half the road's width in metres"""

    name: str | None
    line: list[XY]
    half: float


class Front(BaseModel):
    """where a plot meets the street"""

    line: list[XY]
    kind: Literal["home", "shop", "public"]


class SchoolGround(BaseModel):
    ring: list[XY]
    gate: XY
    sure: bool
    """true when the gate is the one of a hand-made map or of OpenStreetMap; false when it is only the likeliest side"""


class Ground(BaseModel):
    """What the feet stand on. A shape is a list of rings: its outline, and then its holes."""

    road: list[list[list[XY]]]
    paved: list[list[list[XY]]]
    ways: list[Way]
    fronts: list[Front]
    school: SchoolGround | None


class Street(BaseModel):
    """what really stands around a school, for the walk in three dimensions"""

    things: list[Thing]
    trees: list[Tree]
    crowns: list[Crown]
    shops: list[Shop]
    numbers: list[Number]
    heights: list[Height]
    bikeways: list[Bikeway]
    barriers: list[Barrier]
    crossings: list[Crossing]
    ground: Ground
    missing: list[str]
    """the sources that did not load, as in a plan"""


class Seen(BaseModel):
    photo: str
    """the city's aerial photo, cut around the place"""
    street: str
    """a link to the place in Google Street View"""


class Pick(BaseModel):
    seen: Seen
    key: str
    place: Place
    item: int
    name: str
    img: str
    layers: list[LayerId]
    proposedLayers: list[ProposedLayer]
    fit: str
    why: list[str]
    kept: bool
    swaps: list[Swap]
    """what else the catalog has for this place"""


class Stop(BaseModel):
    metres: int
    minute: int
    pick: str | None
    """the chosen installation met here; null for a crossing of a fast street with nothing at it"""
    place: str
    title: str


class Trip(BaseModel):
    line: list[XY]
    metres: int
    minutes: int
    stops: list[Stop]


class ThinkOut(BaseModel):
    assigned: bool
    """the walks start at the homes the city assigns to this school"""
    gate: XY
    walks: list[WalkLine]
    picks: list[Pick]
    trip: Trip | None
    example: Trip | None = None
    """one of the walks, from a home 3 to 10 minutes away: the one that meets most of the plan. For walking it in the page."""
    note: str | None
    short: bool
    """fewer places than were asked for"""
    far: bool
    """the home could not be joined to any street"""
