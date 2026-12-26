"""What the signs of the streets say (app/signposts.py), on a made-up block: no network here."""
from app import signposts as s
from app.geometry import Frame

FRAME = Frame(1000, 1000)


def street(name, line, **a):
    return {"a": {"t_rechov": name, "shem_angli": None, "t_sug": "רחוב", "k_kivun": 3, **a}, "g": {"paths": [line]}}


def made(streets, ways=(), names=(), **layers):
    osm = {"signs": [["stop", 1010, 1000], ["stop", 9000, 9000]], "ways": list(ways), "names": list(names)}
    return s.signs_of({n: [] for n in s.FIELDS} | {s.AXES: streets} | layers, osm, FRAME)


def test_one_way_only_where_both_sources_say_it():
    east, west = [[900, 1000], [1100, 1000]], [[1100, 1000], [900, 1000]]
    assert made([street("א", east, k_kivun=1)], ways=[east])["streets"][0]["oneway"]
    assert not made([street("א", east, k_kivun=1)], ways=[west])["streets"][0]["oneway"]
    assert not made([street("א", east, k_kivun=3)], ways=[east])["streets"][0]["oneway"]
    turned = made([street("א", east, k_kivun=2)], ways=[west])["streets"][0]
    assert turned["oneway"] and turned["line"][0][0] > turned["line"][-1][0]


def test_a_plate_has_the_name_as_it_is_read():
    line = [[900, 1000], [1100, 1000]]
    out = made([street("גורדון יהודה ליב", line, shem_angli="Gordon")], names=[["יהודה לייב גורדון", "Gordon", "غوردون", line], ["פרישמן", "Frishman", None, line]])["streets"][0]
    assert (out["says"], out["en"], out["ar"]) == ("יהודה לייב גורדון", "GORDON", "غوردون")
    assert made([street("2446", line)])["streets"] == []
    assert made([street("בן סרוק", line)], names=[["מנהרת בן סרוק", None, None, line]])["streets"][0]["says"] is None


def test_what_is_outside_the_frame_is_left():
    assert len(made([])["signs"]) == 1


def test_no_field_about_a_person_is_asked_for():
    from tests.conftest import PRIVATE
    assert not {f for fields in s.FIELDS.values() for f in fields} & set(PRIVATE)
