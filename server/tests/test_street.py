"""What stands in the street: only what the sources hold, told by its kind and never by its owner."""
from app import gis
from app.geometry import Frame
from app.osm import Osm
from app.street import LAYERS, pole_kind, shop_of, street_of, tree_kind
from tests.conftest import NOFIM, PRIVATE

F = Frame(1000, 1000)


def layers(**held):
    by_id = {getattr(gis, k): v for k, v in held.items()}
    return {n: gis.Layer(by_id.get(n, []), 1.0, True) for n in LAYERS}


def spot(x, y, **a):
    return {"a": a, "g": {"x": x, "y": y}}


def square(x, y, half, **a):
    return {"a": a, "g": {"rings": [[[x - half, y - half], [x - half, y + half], [x + half, y + half], [x + half, y - half], [x - half, y - half]]]}}


EMPTY = gis.Layer([], 1.0, True)
OSM = Osm([], [], [(1001, 1001)], [], [], [{"kind": "wall", "line": [[1000, 1000], [1010, 1000]]}], 1.0)


def test_kinds_are_read_from_the_city_s_words():
    assert tree_kind("דקל וושינגטוניה") == "fan-palm" and tree_kind("תמר מצוי") == "palm" and tree_kind(None) == "round" == tree_kind("מייש")
    assert shop_of("חנות מכולת") == ("מכולת", "grocery") and shop_of("משרד עורכי דין") is None and shop_of(None) is None and shop_of("חנות סגורה") is None
    assert [pole_kind(s) for s in ('חח"י עץ', "בתוך קיר", "מרובע", None)] == ["wire", "wall-lamp", "lamp", "lamp"]


def test_a_thing_is_told_once_inside_the_frame_and_a_broken_hydrant_not_at_all():
    held = layers(HYDRANTS=[spot(1000, 1000, t_status="תקין"), spot(1000.4, 1000, t_status="תקין"), spot(5000, 1000, t_status="תקין"), spot(1050, 1000, t_status="לא תקין")],
                  POLES=[spot(1010, 1000, t_sug="מרובע", ms_panasim=2)], STOPS=[spot(1020, 1000, stop_name="כיכר")])
    s = street_of(held, EMPTY, OSM, F)
    assert [(t.kind, t.n, t.name) for t in s.things] == [("lamp", 2, None), ("hydrant", None, None), ("stop", None, "כיכר"), ("bench", None, None)]
    assert s.barriers[0].wall and s.missing == []


def test_a_wide_crown_is_several_trees_and_a_listed_tree_keeps_its_own():
    crowns = gis.Layer([square(1000, 1000, 2), square(1100, 1000, 15), square(900, 1000, 2)], 1.0, True)
    s = street_of(layers(TREES=[spot(900, 1000, tree_name="זית")]), crowns, None, F)
    assert len(s.crowns) > 8 and s.trees[0].kind == "olive" and s.missing == ["osm"]
    assert sum(1 for c in s.crowns if c.at == F.to_map(900, 1000)) == 0 and sum(1 for c in s.crowns if c.at == F.to_map(1000, 1000)) == 1


def test_heights_and_numbers():
    s = street_of(layers(BUILDINGS=[square(1000, 1000, 5, gova_simplex_2019=17.65), square(1050, 1000, 5, gova_simplex_2019=None)],
                         NUMBERS=[spot(1000, 1000, ms_bayit=7, t_rechov="דיזנגוף"), spot(1000, 1000, ms_bayit=7, t_rechov="דיזנגוף"), spot(1000, 1000, ms_bayit=None)]), EMPTY, OSM, F)
    assert [h.metres for h in s.heights] == [17.6] or [h.metres for h in s.heights] == [17.7]
    assert [(n.n, n.street) for n in s.numbers] == [(7, "דיזנגוף")]


def test_through_the_api(api, sources):
    assert api.get("/api/schools/0/street").status_code == 404
    sources.down_layers = {str(gis.POLES)}
    reply = api.get(f"/api/schools/{NOFIM}/street")
    assert reply.status_code == 200 and reply.json()["missing"] == [f"city:{gis.POLES}"] and reply.json()["trees"]
    assert not [v for v in PRIVATE.values() if v in reply.text]
    for layer, params in sources.gis_requests():
        assert set(params["outFields"].split(",")) <= set(gis.FIELDS[layer])


def test_every_crossing_is_told_and_a_city_light_lights_the_ones_beside_it():
    osm = Osm([{"at": [1000, 1000], "signals": True}, {"at": [1008, 1000], "signals": False}, {"at": [1100, 1000], "signals": False}, {"at": [1200, 1000], "signals": False}, {"at": [9000, 1000], "signals": True}], [], [], [], [], [], 1.0)
    s = street_of(layers(SIGNALS=[spot(1110, 1000)]), EMPTY, osm, F)
    assert [c.lit for c in s.crossings] == [True, False, True, False]
