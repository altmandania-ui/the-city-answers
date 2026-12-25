"""The walks and the choosing, on a small made-up neighbourhood where the right answer can be seen."""
import math

import pytest
from pydantic import ValidationError

from app import places as pl
from app import gis, walk
from app.geometry import Frame
from app.models import Place, ThinkIn
from app.think import Ground, think, to_grid

# the school at 1000,1000. A long street from the west with most homes, a short one from the north with a few, and a corner
F = Frame(1000, 1000)


def way(kind, *points):
    return {"k": kind, "n": [f"{x},{y}" for x, y in points], "p": [list(p) for p in points]}


WAYS = [way("residential", (700, 1000), (850, 1000), (1000, 1000)), way("residential", (1000, 1250), (1000, 1000)), way("residential", (850, 1000), (850, 800)),
        way("footway", (5000, 5000), (5050, 5000))]
WEST = [walk.Home((700 + i * 5, 1005), 100) for i in range(20)]
SOUTH = [walk.Home((855, 800 + i * 5), 100) for i in range(8)]
NORTH = [walk.Home((1005, 1200 + i * 5), 100) for i in range(4)]


def place(kind, pid, east, north, **more):
    return Place(**{"id": pid, "kind": kind, "title": kind, "body": None, "at": F.to_map(east, north), "metres": round(F.metres(east, north)), "source": "osm", "fast": False, "shade": None,
                    "street": None, "label": kind} | more)


def ground(*places):
    return Ground(F, [place("gate", "gate", 1000, 1000, known=False), *places], walk.Network(WAYS), [*WEST, *SOUTH, *NORTH], pl.Streets([]))


CROSS_WEST, CROSS_NORTH = place("crossing", "west", 930, 1000), place("crossing", "north", 1000, 1100)
keys = lambda out: [p.key for p in out.picks]


def test_the_network_keeps_its_connected_part_and_walks_measure_right():
    net = walk.Network(WAYS)
    assert net.nearest((5000, 5000)) is None
    walks = walk.walks_to(net, (1000, 1000), [*WEST, *SOUTH, *NORTH])
    assert walks.metres[net.nearest((700, 1000))] == pytest.approx(300) and walks.metres[net.nearest((850, 800))] == pytest.approx(350)
    assert walks.flow[walks.gate] == pytest.approx(1) and walks.flow[net.nearest((930, 1000))] == pytest.approx(28 / 32) and walks.flow[net.nearest((1000, 1100))] == pytest.approx(4 / 32)


def test_a_corner_is_found_where_many_turn():
    walks = walk.walks_to(walk.Network(WAYS), (1000, 1000), [*WEST, *SOUTH, *NORTH])
    found = [walks.net.at[i] for i, _ in walk.turns(walks)]
    assert len(found) == 1 and math.dist(found[0], (850, 1000)) <= walk.STEP


def test_the_busier_way_is_chosen_first():
    out = think(ground(CROSS_WEST, CROSS_NORTH), ThinkIn(care=["safety"], count=2, skip=["gate"]))
    assert [p.place.id for p in out.picks] == ["west", "north"]
    assert out.picks[0].why[0] == "רוב הדרכים לבית הספר עוברות כאן." and out.picks[1].why[0].startswith("חלק מהדרכים")


def test_the_second_place_goes_to_children_who_have_nothing_yet():
    also_west = place("crossing", "west2", 870, 1000)
    out = think(ground(CROSS_WEST, also_west, CROSS_NORTH, place("bollards", "posts", 1000, 1150)), ThinkIn(care=["safety"], count=2, skip=["gate", "north"]))
    assert {p.place.id for p in out.picks} == {"west", "posts"} or {p.place.id for p in out.picks} == {"west2", "posts"}


def test_only_the_layers_asked_for_are_offered():
    out = think(ground(CROSS_WEST, place("garden", "park", 900, 1010)), ThinkIn(care=["safety"], count=9))
    assert out.picks and all("safety" in p.layers for p in out.picks) and out.short


def test_a_layer_with_no_place_is_said():
    assert think(ground(), ThinkIn(care=["explanation"], count=3)).note == "לא נמצא כאן מקום שמתאים להסבר."


def test_kept_stays_and_skipped_is_never_offered():
    g = ground(CROSS_WEST, CROSS_NORTH)
    out = think(g, ThinkIn(count=4, keep=["north:1", "gone:1"], skip=["west"]))
    assert out.picks[0].key == "north:1" and out.picks[0].kept and all(p.place.id != "west" for p in out.picks)
    assert [s.item for s in out.picks[0].swaps] == [111]


def test_one_place_holds_one_installation():
    out = think(ground(CROSS_WEST, CROSS_NORTH), ThinkIn(count=12))
    assert len({p.place.id for p in out.picks}) == len(out.picks)


def test_moving_the_gate_moves_the_walks():
    g = ground(CROSS_WEST, CROSS_NORTH)
    out = think(g, ThinkIn(gate=F.to_map(1000, 1250), count=3))
    assert out.gate == F.to_map(1000, 1250) and [p for p in out.picks if p.place.kind == "gate"][0].place.at == out.gate if any(p.place.kind == "gate" for p in out.picks) else True
    busiest = max(out.walks, key=lambda w: w.share)
    assert min(math.dist(p, out.gate) for p in busiest.line) < 60


def test_a_walk_from_home_meets_its_stops_in_order():
    fast = place("crossing", "fast", 900, 1000, fast=True)
    out = think(ground(CROSS_WEST, fast, CROSS_NORTH), ThinkIn(home=F.to_map(705, 1005), mine=True, count=3, keep=["west:1"], skip=["fast"]))
    assert out.trip.metres == pytest.approx(300, abs=15) and out.trip.minutes == 6
    assert [s.metres for s in out.trip.stops] == sorted(s.metres for s in out.trip.stops)
    assert any(s.pick is None and s.place == "fast" for s in out.trip.stops) and any(s.pick == "west:1" for s in out.trip.stops)
    assert all(p.place.id != "north" for p in out.picks)


def test_a_home_off_every_street_is_said():
    out = think(ground(CROSS_WEST), ThinkIn(home=F.to_map(1290, 700)))
    assert out.far and out.trip is None and out.picks


def test_map_units_go_back_to_the_grid():
    assert to_grid(F, F.to_map(1012, 953)) == pytest.approx((1012, 953), abs=0.1)


@pytest.mark.parametrize("bad", [{"count": 0}, {"count": 99}, {"care": ["money"]}, {"home": [1]}, {"gate": [90000, 0]}, {"gate": [math.nan, 1]}])
def test_a_broken_question_is_refused(bad):
    with pytest.raises(ValidationError):
        ThinkIn(**bad)


def test_public_buildings_and_sheds_are_not_homes():
    ring = lambda x, size: {"rings": [[[x, 0], [x, size], [x + size, size], [x + size, 0], [x, 0]]]}
    row = lambda kind, size: {"a": {"t_sug_mivne": kind, "ms_komot": 4}, "g": ring(100, size)}
    homes = walk.homes_of([row("מבנה רגיל", 10), row("מבנה ציבור", 10), row("מבנה רגיל", 5)], F.school)
    assert [h.weight for h in homes] == [400]


def test_through_the_api(api, sources):
    """the recorded neighbourhood of נופים, with a network made of its own street lines"""
    from tests.conftest import NOFIM

    from app.osm import _to_wgs

    lines = [line for f in sources.layers["387"] for line in f["geometry"]["paths"]]
    ids: dict = {}
    elements = [{"type": "way", "tags": {"highway": "residential"}, "nodes": [ids.setdefault((round(x), round(y)), len(ids)) for x, y, *_ in line],
                 "geometry": [dict(zip(("lon", "lat"), _to_wgs.transform(p[0], p[1]))) for p in line]} for line in lines]
    for f in sources.layers["513"]:
        f["attributes"]["t_sug_mivne"] = "מבנה רגיל"
    sources.osm = [*sources.osm, *elements]
    reply = api.post(f"/api/schools/{NOFIM}/think", json={"count": 5})
    assert reply.status_code == 200 and len(reply.json()["picks"]) == 5 and reply.json()["walks"]
    sent = len(sources.requests)
    assert api.post(f"/api/schools/{NOFIM}/think", json={"count": 7}).status_code == 200 and len(sources.requests) == sent
    assert api.post("/api/schools/1/think", json={}).status_code == 404 and api.post(f"/api/schools/{NOFIM}/think", json={"count": 50}).status_code == 422


def test_no_network_is_an_error_not_an_empty_answer(api, sources):
    from tests.conftest import NOFIM

    sources.osm_up = False
    assert api.post(f"/api/schools/{NOFIM}/think", json={}).status_code == 503


# ---------- whose homes, and what stands beside a crossing ----------
def address(x, y, codes):
    return {"a": {"idmamlachti": codes, "iddati": None, "idaravi": ""}, "g": {"x": x, "y": y}}


def test_only_the_buildings_of_the_assigned_addresses_are_homes():
    def row(x):
        return {"a": {"t_sug_mivne": "מבנה רגיל", "ms_komot": 3}, "g": {"rings": [[[x, 0], [x + 10, 0], [x + 10, 10], [x, 10], [x, 0]]]}}
    rows = [row(0), row(100), row(200)]
    mine = walk.assigned_to([address(5, 5, "31468"), address(105, 13, "30262, 31468"), address(205, 5, "131468")], "31468")
    assert [h.at[0] // 100 for h in walk.homes_of(rows, F.school, mine)] == [0, 1]
    assert len(walk.homes_of(rows, F.school)) == 3


def test_a_loading_bay_beside_a_crossing_is_said_and_a_far_one_is_not():
    from shapely.geometry import LineString
    spot = ground(place("crossing", "c", 900, 1000))
    said = lambda: [w for p in think(spot, ThinkIn(count=12)).picks if p.place.kind == "crossing" for w in p.why if "פריקה" in w]
    spot.bays = [LineString([(700, 1000), (710, 1000)])]
    assert not said()
    spot.bays = [LineString([(905, 1003), (915, 1003)])]
    assert said()


def test_the_assigned_addresses_are_asked_for_by_a_code_only():
    asked = gis.query_params(gis.ASSIGNED, (0, 0, 9, 9), school="31468")["where"]
    assert asked == "idmamlachti LIKE '%31468%' OR iddati LIKE '%31468%' OR idaravi LIKE '%31468%'"
    for layer, code in ((gis.ASSIGNED, "1' OR '1'='1"), (gis.SITES, "31468")):
        with pytest.raises(gis.GisError):
            gis.query_params(layer, None, school=code)


def test_an_example_walk_meets_the_plan_and_gives_way_to_a_home():
    spot = ground(CROSS_WEST)
    out = think(spot, ThinkIn(count=2))
    assert out.example and out.example.stops and out.trip is None
    assert think(spot, ThinkIn(count=2, home=F.to_map(720, 1000))).example is None
