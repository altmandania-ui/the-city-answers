"""The small facts of the street (app/facts.py), on a made-up block: no network here."""
from app import facts as f
from app.geometry import Frame
from tests.conftest import PRIVATE

FRAME = Frame(1000, 1000)
at = FRAME.to_map


def block(crossings=(), shops=()):
    """a street 6 m wide that runs east"""
    road = [[at(800, 997), at(1200, 997), at(1200, 1003), at(800, 1003), at(800, 997)]]
    return {"ground": {"road": [road], "ways": [{"name": "א", "line": [at(800, 1000), at(1200, 1000)], "half": 3}]}, "crossings": [{"at": at(*c), "lit": False} for c in crossings], "shops": list(shops)}


def zone(**a):
    return {"line": [[800, 1000], [1200, 1000]], "right": None, "left": None, "oneway": True, **a}


def painted(kerbs, east, north):
    """what the kerb says at a place, as (paint, why)"""
    x, y = at(east, north)
    for k in kerbs:
        for (a, b), (c, d) in zip(k["line"], k["line"][1:]):
            if abs(b - y) < 0.4 and abs(d - y) < 0.4 and min(a, c) - 0.1 <= x <= max(a, c) + 0.1:
                return k["paint"], k["why"]
    return None


def test_a_kerb_is_blue_only_on_the_side_that_has_a_zone():
    kerbs = f.kerbs_of(block(), [zone(right="10")], [], FRAME)
    assert painted(kerbs, 1000, 997) == ("blue-white", "paid")  # who drives east has the south on the right
    assert painted(kerbs, 1000, 1003) is None


def test_nobody_stops_in_the_twelve_metres_before_a_crossing():
    kerbs = f.kerbs_of(block([(1000, 1000)]), [zone(right="10", left="10")], [], FRAME)
    assert painted(kerbs, 992, 997) == ("red-white", "crossing")
    assert painted(kerbs, 1008, 997) == ("blue-white", "paid")
    assert painted(kerbs, 980, 997) == ("blue-white", "paid")


def test_a_bus_stop_keeps_its_own_side():
    kerbs = f.kerbs_of(block(), [zone(right="10", left="10")], [f.Point(1000, 995)], FRAME)
    assert painted(kerbs, 990, 997) == ("red-yellow", "bus stop")
    assert painted(kerbs, 990, 1003) == ("blue-white", "paid")


def test_a_name_goes_to_one_shop_of_its_own_kind():
    shops = [{"at": at(1000, 1000), "says": s, "group": "food"} for s in ("בגדים", "קפה ואוכל", "קפה ואוכל")]
    out = f.named(shops, [{"at": [1004, 1000], "kind": "cafe", "name": "דלל"}, {"at": [1100, 1000], "kind": "clothes", "name": "רחוק"}], FRAME)
    assert [s.get("name") for s in out] == [None, "דלל", None]


def test_an_address_is_read_and_nothing_else():
    assert f.address("רחוב ז'בוטינסקי מס' 94,  רחוב בן סרוק מס' 19 ") == "ז'בוטינסקי 94"
    assert f.address(None) is None


def test_no_field_about_a_person_is_asked_for():
    asked = {x for fields in f.FIELDS.values() for x in fields}
    assert not asked & set(PRIVATE) and "*" not in asked
    assert not {461, 460, 592, 961} & set(f.FIELDS)
    assert f.FIELDS[499] == ("matzav_bniya", "ktovet") and f.FIELDS[925] == ("shimush",)
