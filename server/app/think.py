"""What to put where: a small set of installations that together do the most for the children who walk here.

The catalog's rule says what CAN stand at a place. This says what is worth putting there, by what every home's walk meets:
  - a place counts by the walks that pass it (app.walk);
  - an installation gives its layers (safety, play, ...). A second one of a layer on the same walk gives less than the first,
    a third less again, so a set spreads over the ways and over the layers instead of piling up;
  - a layer the person asked for counts fully, the others a little;
  - safety counts double at a crossing of a fast street with no signal;
  - two installations within a minute of each other, or two of the same item, give less.
The set is chosen one at a time, each time the one that adds the most to what is already chosen. What the person kept is in it
first, what they took out is never offered. The numbers stay inside: the page gets the reasons in words."""
from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass, field

from shapely.geometry import LineString, Point, Polygon

from . import places as pl
from .catalog import CATALOG, Item
from .geometry import REACH, SQUASH, UNITS_PER_METRE, Frame
from .models import LayerId, Pick, Place, ProposedLayer, Seen, Stop, ThinkIn, ThinkOut, Trip, WalkLine
from .osm import to_degrees
from .proposals import FIT_FLOWERS_GATE, FLOWERS, fit_of, fitting
from .walk import MINUTE_M, PASS_M, Home, Network, Walks, lines, straights, turns, walks_to

LEFT = 0.35  # what is left of a layer's worth after one of it is met on the same walk
ASKED, NOT_ASKED = 1.0, 0.12
PROPOSED = 0.6  # a layer the item was only proposed for
FAST_SAFETY = 2.0
CLOSE_M, CLOSE = MINUTE_M, 0.45
AGAIN = 0.35  # the same item a second time
SHOW_LINE = 0.03  # a street used by fewer of the walks is not drawn
LAYER_NAME: dict[str, str] = {"safety": "בטיחות", "orientation": "התמצאות", "play": "משחק", "sound": "צליל", "explanation": "הסבר",
                              "community": "קהילה", "voice": "קול ומשוב", "time": "זמן ושינוי"}
ROUTE_FIT = {4: "תוכנן לפנייה בדרך.", 2: "תוכנן למדרכה ישרה, לאורך כמה צעדים."}


@dataclass(frozen=True)
class Option:
    """an item at a place, before it is chosen"""

    place: Place
    item: Item
    fit: str
    at: tuple[float, float]
    layers: tuple[tuple[str, float], ...]

    @property
    def key(self) -> str:
        return f"{self.place.id}:{self.item.item}"

PHOTOS = "https://gisn.tel-aviv.gov.il/arcgis/rest/services/WM/IView2Ortho2026WM/MapServer/export"
PHOTO_M = 36  # metres from the place to the side of its photo
BAY_M = 15  # a loading bay this near a crossing hides who waits there
CARS_M = 15  # parked cars this near a crossing are near it (its point in OpenStreetMap may be some metres off)
HIDDEN_SAFETY = 1.5  # what safety is worth more at a crossing with parked cars beside it


@dataclass
class Ground:
    """what does not change between questions about one school"""

    frame: Frame
    places: list[Place]
    net: Network
    homes: list[Home]
    streets: pl.Streets
    assigned: bool = False
    """the homes are those the city assigns to this school, and not simply all that are near"""
    bays: list[LineString] = field(default_factory=list)
    """marked loading bays, where trucks stand"""
    cars: list[Polygon] = field(default_factory=list)
    """parked cars, where the photos were looked at"""
    walks: dict[tuple[float, float], Walks | None] = field(default_factory=dict)

    def walks_from(self, gate: tuple[float, float]) -> Walks | None:
        if gate not in self.walks:
            if len(self.walks) > 40:
                self.walks.clear()
            self.walks[gate] = walks_to(self.net, gate, self.homes)
        return self.walks[gate]


def to_grid(frame: Frame, at: Sequence[float]) -> tuple[float, float]:
    """map units back to grid metres"""
    corner = (frame.east - frame.width / UNITS_PER_METRE / 2, frame.north + frame.height / (UNITS_PER_METRE * SQUASH) / 2)
    return round(corner[0] + at[0] / UNITS_PER_METRE, 1), round(corner[1] - at[1] / (UNITS_PER_METRE * SQUASH), 1)


def route_places(ground: Ground, walks: Walks) -> list[Place]:
    """the two kinds of place that exist only once there are walks: a corner many turn at, and a straight busy sidewalk"""
    frame, out = ground.frame, []

    def add(kind: str, title: str, at: tuple[float, float], line: LineString | None = None) -> None:
        if frame.metres(*at) <= REACH:
            street = ground.streets.name_at(Point(at))
            out.append(Place(id=f"{kind}-{round(at[0])}-{round(at[1])}", kind=kind, title=title, body=None, at=frame.to_map(*at), metres=round(frame.metres(*at)), source="computed",
                             fast=False, shade=None, street=street, label=street or title, line=frame.path(line.coords) if line else None))

    for i, _ in turns(walks)[:8]:
        add("turn", "פנייה בדרך", walks.net.at[i])
    for line, _ in straights(walks)[:8]:
        middle = line.interpolate(0.5, normalized=True)
        add("walk", "מדרכה ישרה", (middle.x, middle.y), line)
    return out


def options(ground: Ground, places: Sequence[Place]) -> list[Option]:
    out = []
    for item in CATALOG:
        layers = tuple([(layer, 1.0) for layer in item.layers] + [(layer, PROPOSED) for layer, _ in item.proposed])
        if item.item in ROUTE_FIT:
            kind = "turn" if item.item == 4 else "walk"
            found, fits = [p for p in places if p.kind == kind], {kind: ROUTE_FIT[item.item]}
        else:
            found = fitting(item, places)
            fits = fit_of(item, found)
            if item.item == FLOWERS and not found:
                found, fits = [p for p in places if p.kind == "gate"], {"gate": FIT_FLOWERS_GATE}
        out += [Option(p, item, fits.get(p.kind, ""), to_grid(ground.frame, p.at), layers) for p in found]
    return out


class Chooser:
    """holds what every walk already meets, and says what one more option would add"""

    def __init__(self, walks: Walks, care: Sequence[LayerId], frame: Frame, homes: list[tuple[int, float]] | None = None, bays: set[str] | None = None, cars: set[str] | None = None) -> None:
        self.bays = bays or set()
        self.cars = cars or set()
        self.walks = walks if homes is None else Walks(walks.net, walks.gate, homes, walks.to, walks.metres, walks.order, walks.flow)
        self.total = sum(w for _, w in self.walks.homes) or 1.0
        self.care = {layer: ASKED if not care or layer in care else NOT_ASKED for layer in LAYER_NAME}
        self.frame = frame
        self.one = homes is not None
        self.met: dict[str, list[float]] = {layer: [1.0] * len(self.walks.homes) for layer in LAYER_NAME}
        """layer -> for every home, what is left of the layer's worth"""
        self.chosen: list[Option] = []
        self._passing: dict[str, list[bool]] = {}

    def passing(self, o: Option) -> list[bool]:
        held = self._passing.get(o.place.id)
        if held is None:
            if o.place.kind == "gate":
                held = [True] * len(self.walks.homes)
            else:
                line = LineString([to_grid(self.frame, p) for p in o.place.line]) if o.place.line and len(o.place.line) > 1 else Point(o.at)
                held = self.walks.passing(self.walks.net.near(line, 12 if o.place.line else PASS_M))
            self._passing[o.place.id] = held
        return held

    def share(self, o: Option) -> float:
        return sum(w for (_, w), on in zip(self.walks.homes, self.passing(o)) if on) / self.total

    def adds(self, o: Option) -> dict[str, float]:
        """layer -> what this option adds to the walks that pass it"""
        on = self.passing(o)
        out = {}
        for layer, much in o.layers:
            fast = FAST_SAFETY if layer == "safety" and o.place.fast else HIDDEN_SAFETY if layer == "safety" and o.place.id in self.cars else 1.0
            left = self.met[layer]
            out[layer] = much * fast * self.care[layer] * sum(w * left[h] for h, ((_, w), passes) in enumerate(zip(self.walks.homes, on)) if passes) / self.total
        return out

    def worth(self, o: Option) -> float:
        value = sum(self.adds(o).values())
        if any(math.dist(o.at, c.at) < CLOSE_M for c in self.chosen):
            value *= CLOSE
        return value * AGAIN ** sum(c.item.item == o.item.item for c in self.chosen)

    def take(self, o: Option) -> None:
        on = self.passing(o)
        for layer, much in o.layers:
            left = self.met[layer]
            keep = 1 - (1 - LEFT) * much
            for h, passes in enumerate(on):
                if passes:
                    left[h] *= keep
        self.chosen.append(o)

    def reasons(self, o: Option) -> list[str]:
        """why this one, from the facts it was chosen by; asked before it is taken"""
        out = []
        share = self.share(o)
        street = o.place.street if o.place.street and not o.place.street.isdigit() else None
        if o.place.kind == "gate":
            out.append("הדרך מסתיימת כאן." if self.one else "כל הדרכים מסתיימות כאן.")
        elif self.one:
            out.append("הדרך עוברת כאן." if share else "הדרך לא עוברת כאן.")
        elif share >= 0.5:
            out.append("רוב הדרכים לבית הספר עוברות כאן.")
        elif share >= 0.2:
            out.append("הרבה מהדרכים לבית הספר עוברות כאן.")
        elif share > 0:
            out.append(f"חלק מהדרכים עוברות כאן, דרך {street}." if street else "חלק מהדרכים עוברות כאן.")
        else:
            out.append("הדרכים הקצרות לא עוברות כאן.")
        if o.place.fast:
            out.append("חוצים כאן רחוב של 50 קמ״ש, בלי רמזור.")
        if o.place.id in self.cars:
            out.append("מכוניות חונות ליד המעבר, שנה אחר שנה. הן מסתירות ילד שמחכה לחצות.")
        if o.place.id in self.bays:
            out.append("ליד המעבר יש מקום פריקה וטעינה. משאית שעומדת שם מסתירה ילד.")
        have = {layer for c in self.chosen for layer, _ in c.layers}
        gains = self.adds(o)
        new = [layer for layer, _ in o.layers if layer not in have and self.care[layer] == ASKED]
        if new and self.chosen:
            new.sort(key=lambda layer: -gains[layer])
            out.append(f"מוסיף {_and([LAYER_NAME[layer] for layer in new[:2]])}, שעוד אין בתוכנית.")
        return out


def seen(at: tuple[float, float]) -> Seen:
    """the place as it is: from above in the city's own photo, and a link to stand in the street (a link only: Google does not
    let its pictures be shown beside another map, nor data be taken from them)"""
    x, y = at
    box = f"{x - PHOTO_M:.1f},{y - PHOTO_M * 0.625:.1f},{x + PHOTO_M:.1f},{y + PHOTO_M * 0.625:.1f}"
    lon, lat = to_degrees(x, y)
    return Seen(photo=f"{PHOTOS}?bbox={box}&bboxSR=2039&imageSR=2039&size=720,450&format=jpg&f=image",
                street=f"https://www.google.com/maps/@?api=1&map_action=pano&viewpoint={lat:.6f},{lon:.6f}")


def _and(words: Sequence[str]) -> str:
    return words[0] if len(words) == 1 else f"{', '.join(words[:-1])} ו{words[-1]}"


def _pick(o: Option, why: list[str], kept: bool, swaps: Sequence[Option]) -> Pick:
    i = o.item
    return Pick(seen=seen(o.at), key=o.key, place=o.place, item=i.item, name=i.name, img=i.img, layers=[layer for layer, _ in o.layers],
                proposedLayers=[ProposedLayer(layer=layer, why=reason) for layer, reason in i.proposed], fit=o.fit, why=why, kept=kept, swaps=[{"key": s.key, "item": s.item.item, "name": s.item.name, "img": s.item.img} for s in swaps])


def think(ground: Ground, ask: ThinkIn) -> ThinkOut | None:
    """the answer to one question; None when no walk could be worked out from this gate"""
    frame = ground.frame
    fixed = next(p for p in ground.places if p.kind == "gate")
    gate = to_grid(frame, ask.gate or fixed.at)
    walks = ground.walks_from(gate)
    if walks is None or not walks.homes:
        return None
    places = [p.model_copy(update={"at": frame.to_map(*gate), "known": True, "metres": round(frame.metres(*gate))}) if p.kind == "gate" and ask.gate else p for p in ground.places]
    places += route_places(ground, walks)
    every = options(ground, places)

    start = walks.net.nearest(to_grid(frame, ask.home), 150) if ask.home else None
    if start is not None and math.isinf(walks.metres[start]):
        start = None
    bays = {p.id for p in places if p.kind == "crossing" and any(b.distance(Point(to_grid(frame, p.at))) <= BAY_M for b in ground.bays)}
    cars = {p.id for p in places if p.kind == "crossing" and any(c.distance(Point(to_grid(frame, p.at))) <= CARS_M for c in ground.cars)}
    chooser = Chooser(walks, ask.care, frame, [(start, 1.0)] if start is not None and ask.mine else None, bays, cars)

    out = set(ask.skip)
    allowed = [o for o in every if o.key not in out and o.place.id not in out and (not ask.care or any(layer in ask.care for layer, _ in o.layers))]
    by_key = {o.key: o for o in every}
    picks: list[tuple[Option, list[str], bool]] = []
    for key in dict.fromkeys(ask.keep):
        if key in by_key and all(p.place.id != by_key[key].place.id for p, _, _ in picks):
            picks.append((by_key[key], chooser.reasons(by_key[key]), True))
            chooser.take(by_key[key])
    while len(picks) < ask.count:
        used = {o.place.id for o, _, _ in picks}
        best = max((o for o in allowed if o.place.id not in used), key=lambda o: (chooser.worth(o), -o.place.metres, o.key), default=None)
        if best is None or chooser.worth(best) <= 0.002:
            break
        picks.append((best, chooser.reasons(best), False))
        chooser.take(best)

    shown = [_pick(o, why, kept, [s for s in allowed if s.place.id == o.place.id and s.key != o.key]) for o, why, kept in picks]
    trip = _trip(walks, start, [o for o, _, _ in picks], places, frame) if start is not None else None
    example = None
    if start is None and walks.homes:
        meets = [chooser.passing(o) for o, _, _ in picks]
        near = [h for h, (i, _) in enumerate(walks.homes) if 150 <= walks.metres[i] <= 480] or list(range(len(walks.homes)))
        best_home = max(near, key=lambda h: (sum(on[h] for on in meets), walks.flow[walks.homes[h][0]], walks.metres[walks.homes[h][0]]))
        example = _trip(walks, walks.homes[best_home][0], [o for o, _, _ in picks], places, frame)
    have = {layer for o, _, _ in picks for layer, _ in o.layers}
    could = {layer for o in allowed for layer, _ in o.layers}
    lack = [layer for layer in ask.care if layer not in have]
    note = f"לא נמצא כאן מקום שמתאים ל{_and([LAYER_NAME[x] for x in lack])}." if lack and not any(x in could for x in lack) else None
    inside = [WalkLine(share=round(share, 3), line=path) for share, line in lines(walks, SHOW_LINE) for path in _clip(line, frame)]
    return ThinkOut(assigned=ground.assigned, gate=frame.to_map(*gate), walks=inside, picks=shown, trip=trip, example=example, note=note, short=len(shown) < ask.count,
                    far=ask.home is not None and start is None)


def _clip(line: Sequence[tuple[float, float]], frame: Frame) -> list[list[list[float]]]:
    shape = LineString(line).intersection(frame.box)
    return [frame.path(part.simplify(1).coords) for part in getattr(shape, "geoms", [shape]) if isinstance(part, LineString) and part.length > 1]


def _trip(walks: Walks, start: int, chosen: Sequence[Option], places: Sequence[Place], frame: Frame) -> Trip:
    """one child's walk: its line, its length, and what it meets on the way, in order"""
    path = walks.path(start)
    metres = walks.metres[start]
    line = LineString([walks.net.at[i] for i in path]) if len(path) > 1 else None
    stops: list[Stop] = []

    def along(at: tuple[float, float]) -> float | None:
        if line is None or line.distance(Point(at)) > PASS_M:
            return None
        return line.project(Point(at))

    picked = {o.place.id: o for o in chosen}
    for o in chosen:
        reach = metres if o.place.kind == "gate" else _along_line(line, o, frame) if o.place.line else along(o.at)
        if reach is not None:
            stops.append(Stop(metres=round(reach), minute=max(0, round(reach / MINUTE_M)), pick=o.key, place=o.place.id, title=o.item.name))
    for p in places:
        if p.id not in picked and p.fast and (reach := along(to_grid(frame, p.at))) is not None:
            stops.append(Stop(metres=round(reach), minute=round(reach / MINUTE_M), pick=None, place=p.id, title="חוצים רחוב של 50 קמ״ש, בלי רמזור"))
    drawn = frame.path((line.simplify(0.5) if line else Point(walks.net.at[start])).coords)
    return Trip(line=drawn, metres=round(metres), minutes=max(1, round(metres / MINUTE_M)), stops=sorted(stops, key=lambda s: (s.metres, s.place == "gate")))


def _along_line(line: LineString | None, o: Option, frame: Frame) -> float | None:
    if line is None or not o.place.line:
        return None
    met = LineString([to_grid(frame, p) for p in o.place.line])
    points = [met.interpolate(t, normalized=True) for t in (0, 0.25, 0.5, 0.75, 1)]
    near = [line.project(p) for p in points if line.distance(p) <= 12]
    return min(near) if near else None
