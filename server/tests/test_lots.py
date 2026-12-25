"""The ground of the walk: a road in the middle of the street's land, a pavement on each side, and the school with its gate."""
import json

from shapely.geometry import Point, Polygon

from app import lots
from app.geometry import Frame
from app.lots import ground_of, mapped_ground

F = Frame(1000, 1000)


def box(x0, y0, x1, y1, **a):
    return {"a": a, "g": {"rings": [[[x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0]]]}}


STREET = box(700, 950, 1300, 962, t_yeud_rashi="תחבורה", t_yeud_karka="דרך קיימת")
YARD = box(960, 962, 1040, 1040, t_yeud_rashi="מבנים ומוסדות ציבור", t_yeud_karka="מבני ציבור")
HOMES = box(960, 900, 1040, 950, t_yeud_rashi="מגורים", t_yeud_karka="מגורים א")
LINE = {"a": {"t_rechov": "הרחוב"}, "g": {"paths": [[[700, 956], [1300, 956]]]}}
SCHOOL = box(980, 990, 1010, 1020)


def metres(p):
    return (p[0] - F.width / 2) / 7.4, (p[1] - F.height / 2) / (7.4 * 0.74)


def test_the_road_lies_between_two_pavements_and_the_school_opens_to_the_street(monkeypatch):
    monkeypatch.setattr(lots, "_held", lambda: ([], []))
    g = ground_of([STREET, YARD, HOMES], [LINE], [SCHOOL], F, "x")
    way = g.ways[0]
    assert way.name == "הרחוב" and 2 < way.half < 5
    road = Polygon([metres(p) for p in g.road[0][0]])
    paved = Polygon([metres(p) for p in g.paved[0][0]], [[metres(p) for p in r] for r in g.paved[0][1:]])
    middle = Point(0, 44)  # 44 metres south of the school point
    assert road.contains(middle) and not road.contains(Point(0, 39)) and paved.distance(Point(0, 39)) < 0.6
    assert not g.school.sure
    x, z = metres(g.school.gate)
    assert abs(z - 38) < 1 and -41 < x < 41  # on the side of the street
    assert {f.kind for f in g.fronts} >= {"home"}


def test_a_mapped_gate_is_used(monkeypatch):
    ring = Polygon([(960, 962), (960, 1040), (1040, 1040), (1040, 962)])
    monkeypatch.setattr(lots, "_held", lambda: ([ring], [Point(1030, 962)]))
    g = ground_of([STREET, YARD, HOMES], [LINE], [SCHOOL], F, "x")
    assert g.school.sure and abs(metres(g.school.gate)[0] - 30) < 6
    assert mapped_ground(Point(1000, 1000)) is ring and mapped_ground(Point(2000, 2000)) is None


def test_the_held_file_has_outlines_and_no_names():
    held = json.loads(lots.FILE.read_text(encoding="utf-8"))
    assert set(held) == {"source", "grounds", "gates"} and len(held["grounds"]) > 200
