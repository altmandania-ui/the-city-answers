from shapely.geometry import LineString, Point

from app import places as pl
from app.geometry import Frame, Near
from app.osm import Osm


def street(name, kmh, *points):
    return {"a": {"t_rechov": name, "speed": kmh}, "g": {"paths": [list(map(list, points))]}}


def osm(**parts):
    empty = dict(crossings=[], signals=[], benches=[], bollards=[], lamps=[], barriers=[], at=0.0)
    return Osm(**(empty | parts))


def crossing(x, y, signals=False):
    return {"at": [x, y], "signals": signals}


def business(use, x, y, street_name="הרצל", house="1"):
    return {"a": {"shimush": use, "shem_rechov": street_name, "ms_bayit": house}, "g": {"x": x, "y": y}}


FAST_AND_SLOW = pl.Streets([street("מהיר", 50, (0, 0), (500, 0)), street("איטי", 30, (0, 100), (500, 100))])


# ---------- crossings ----------
def test_crossings_of_one_junction_become_one_place():
    found = pl.crossings(osm(crossings=[crossing(100, 100), crossing(108, 100), crossing(116, 104), crossing(300, 100)]), FAST_AND_SLOW)
    assert len(found) == 2  # 8 m steps chain into one junction; the one 184 m away stands alone
    assert {(s.east, s.north) for s in found} == {(108, 100), (300, 100)}


def test_crossings_14_m_apart_merge_and_15_do_not():
    assert len(pl.crossings(osm(crossings=[crossing(0, 100), crossing(14, 100)]), FAST_AND_SLOW)) == 1
    assert len(pl.crossings(osm(crossings=[crossing(0, 100), crossing(15, 100)]), FAST_AND_SLOW)) == 2


def test_a_crossing_of_a_50_street_with_no_signal_is_fast():
    (spot,) = pl.crossings(osm(crossings=[crossing(100, 3)]), FAST_AND_SLOW)
    assert spot.fast and spot.body == "רחוב של 50 קמ״ש ומעלה, בלי רמזור." and spot.title == "מעבר חצייה"


def test_a_signal_within_20_m_makes_it_not_fast():
    assert not pl.crossings(osm(crossings=[crossing(100, 3)], signals=[(118, 3)]), FAST_AND_SLOW)[0].fast
    assert pl.crossings(osm(crossings=[crossing(100, 3)], signals=[(125, 3)]), FAST_AND_SLOW)[0].fast
    assert not pl.crossings(osm(crossings=[crossing(100, 3, signals=True)]), FAST_AND_SLOW)[0].fast


def test_a_slow_street_or_a_far_street_is_not_fast():
    slow, far = pl.crossings(osm(crossings=[crossing(100, 100), crossing(300, 20)]), FAST_AND_SLOW)
    assert not slow.fast and slow.body is None
    assert not far.fast  # the 50 km/h line is 20 m away, more than the 15 m that ties a crossing to its street


def test_a_junction_with_one_fast_crossing_is_fast_and_stands_on_it():
    streets = pl.Streets([street("מהיר", 50, (0, 0), (500, 0)), street("צדדי", 30, (100, 4), (100, 200))])
    (spot,) = pl.crossings(osm(crossings=[crossing(100, 10), crossing(92, 0)]), streets)  # one across the side street, one across the fast one
    assert spot.fast and (spot.east, spot.north) == (92, 0)


# ---------- stretches with no business ----------
def test_a_stretch_of_48_m_with_no_business_is_a_place():
    line = LineString([(0, 0), (200, 0)])
    doors = Near([Point(0, 10), Point(100, 10)])  # each silences 25 m to either side along the street (about 23 m at 10 m off)
    found = pl.quiet_runs(line, doors)
    assert [(round(r.coords[0][0]), round(r.coords[-1][0])) for r in found] == [(24, 76), (124, 200)]


def test_a_shorter_stretch_is_not():
    assert pl.quiet_runs(LineString([(0, 0), (90, 0)]), Near([Point(0, 0), Point(90, 0)])) == []  # 26 to 64: 38 m
    assert len(pl.quiet_runs(LineString([(0, 0), (100, 0)]), Near([Point(0, 0), Point(100, 0)]))) == 1  # 26 to 74: 48 m


def test_storage_and_closed_shops_do_not_break_a_stretch():
    features = [business("חדר טרנספורמציה", 50, 5), business("חנות סגורה", 60, 5), business("מחסנים כלליים לאחסנה", 70, 5), business("משרדים", 400, 5)]
    assert [(p.x, p.y) for p in pl.doors(features)] == [(400, 5)]


def test_two_carriageways_of_one_street_give_one_stretch():
    frame = Frame(100, 0)
    streets = pl.Streets([street("שדרה", 50, (0, 0), (100, 0)), street("שדרה", 50, (100, 0), (200, 0)), street("שדרה", 50, (0, 12), (200, 12)), street("אחר", 30, (0, 100), (200, 100))])
    found = pl.quiet_stretches(streets, [], frame)
    assert sorted(s.title for s in found) == ["200 מ׳ בלי עסק", "200 מ׳ בלי עסק"]  # one for the avenue (its segments joined), one for the other street
    assert found[0].body == "אין עסק או מוסד עד 25 מ׳ מהרחוב." and found[0].source == "computed"


def test_runs():
    assert pl.runs([True, True, False, True]) == [(0, 2), (3, 4)]


# ---------- shops ----------
def test_shops_are_grouped_by_address():
    features = [business("חנות מכולת", 10, 10, "הרצל", "5"), business("קיוסקים", 11, 10, "הרצל", "5"), business("חנות מכולת", 12, 10, "הרצל", "5"),
                business("סופר מרקט", 50, 10, "הרצל", "9"), business("משרדים", 60, 10, "הרצל", "11")]
    found = pl.shops(features)
    assert [(s.title, s.body) for s in found] == [("חנות", "חנות מכולת · קיוסקים, הרצל 5"), ("חנות", "סופר מרקט, הרצל 9")]
    assert (found[0].east, found[0].north) == (10, 10)


# ---------- street furniture ----------
def test_three_bollards_in_a_chain_are_a_row():
    found = pl.bollard_rows(osm(bollards=[(0, 0), (5, 0), (10, 0), (50, 0), (55, 0)]))
    assert [(s.east, s.body) for s in found] == [(5, "3 עמודונים")]


def test_lamps_give_one_place_a_street_with_three_or_more():
    lamps = [(50, 2), (100, 2), (150, 2), (50, 98), (100, 98)]
    found = pl.lamp_streets(lamps, "city", FAST_AND_SLOW, Frame(100, 50))
    assert [(s.east, s.body) for s in found] == [(100, "3 עמודי תאורה ברחוב מהיר")]


def test_only_long_fences_are_places():
    found = pl.fences(osm(barriers=[{"kind": "fence", "line": [[0, 0], [30, 0]]}, {"kind": "wall", "line": [[0, 0], [10, 0]]}]))
    assert [(s.title, s.east, s.body) for s in found] == [("גדר", 15, "30 מ׳")]


# ---------- construction, gardens ----------
def _site(stage, address, x=0):
    return {"a": {"matzav_bniya": stage, "status_pikuach": "x", "ktovet": address}, "g": {"rings": [[[x, 0], [x, 10], [x + 10, 10], [x + 10, 0], [x, 0]]]}}


def test_only_sites_where_work_is_going_on_count():
    features = [_site("גמר שלד", "רחוב  א מס' 1 "), _site("תחילת עבודות ", "רחוב ב מס' 2", 100), _site("פתיחת תיק", "ג", 200), _site("גמר בניה", "ד", 300), _site("", "ה", 400)]
    assert [(s.title, s.body) for s in pl.sites(features, Frame(0, 0))] == [("אתר בנייה", "רחוב א מס' 1"), ("אתר בנייה", "רחוב ב מס' 2")]


def test_one_site_an_address():
    features = [_site("גמר שלד", "רחוב א מס' 1", 60), _site("גמר שלד", "רחוב א מס' 1", 20), _site("גמר יסודות", "רחוב א מס' 1 (רחוב ב מס' 3)", 21)]
    (spot,) = pl.sites(features, Frame(0, 0))
    assert spot.east == 25  # the plot nearest the school; the second permit on the same plot is not another place


def test_a_playground_inside_a_garden_is_part_of_it():
    garden = {"a": {"shem_gan": "גן העיר", "sug_gan": "1", "ms_area": 900}, "g": {"rings": [[[0, 0], [0, 30], [30, 30], [30, 0], [0, 0]]]}}
    inside = {"a": {"shem_atar": "גן העיר", "shem_sug_atar": "מגרש משחקים", "num_mitkanim": 4}, "g": {"x": 15, "y": 15}}
    alone = {"a": {"shem_atar": "השופר 8", "shem_sug_atar": "מגרש משחקים", "num_mitkanim": 1}, "g": {"x": 200, "y": 15}}
    school_yard = {"a": {"shem_atar": "נופים", "shem_sug_atar": "בית ספר", "num_mitkanim": 6}, "g": {"x": 100, "y": 15}}
    verge = {"a": {"shem_gan": "הרצל 3", "sug_gan": "14", "ms_area": 900}, "g": {"rings": [[[300, 0], [300, 30], [330, 30], [330, 0], [300, 0]]]}}
    found = pl.gardens([garden, verge], [inside, alone, school_yard], Frame(0, 0))
    assert [(s.title, s.body) for s in found] == [("גן העיר", "מגרש משחקים, 4 מתקנים"), ("השופר 8", "מגרש משחקים, מתקן אחד")]


def test_shade_is_the_centre_of_a_big_canopy_within_about_30_m():
    """the site's rule (treesNear): a canopy of 200 m² and more, its centre within 220 map units = 29.7 m"""
    canopy = {"a": {"Shape_Area": 400}, "g": {"rings": [[[-10, -10], [-10, 10], [10, 10], [10, -10], [-10, -10]]]}}
    canopies = Near(pl.big_canopies([canopy]))
    assert pl.has_shade(Point(29.5, 0), canopies) and not pl.has_shade(Point(30, 0), canopies)


def test_with_no_streets_a_crossing_is_not_called_slow():
    (spot,) = pl.crossings(osm(crossings=[crossing(100, 3)]), None)
    assert spot.fast is None and spot.body is None


def test_a_stretch_is_never_printed_shorter_than_it_is():
    """48 m measured as 47.99999 was printed as 46"""
    assert pl.stretch_metres(LineString([(0, 0), (47.99999, 0)])) == 48
    diagonal = LineString([(0, 0), (300, 173.3)])
    doors = Near([Point(0, 0), Point(*diagonal.interpolate(100).coords[0])])
    for run in pl.quiet_runs(diagonal, doors):
        assert pl.stretch_metres(run) >= pl.GAP_M


def test_a_school_or_kindergarten_is_a_door_too():
    streets = pl.Streets([street("א", 30, (0, 0), (100, 0))])
    assert len(pl.quiet_stretches(streets, [], Frame(50, 0))) == 1
    assert pl.quiet_stretches(streets, [Point(50, 10)], Frame(50, 0)) == []  # a kindergarten in the middle: no 48 m left


def test_a_quiet_stretch_and_a_site_carry_their_shape():
    (quiet,) = pl.quiet_stretches(pl.Streets([street("א", 30, (0, 0), (100, 0))]), [], Frame(50, 0))
    assert list(quiet.shape.coords) == [(0, 0), (100, 0)]
    (site,) = pl.sites([_site("גמר שלד", "א")], Frame(0, 0))
    assert site.shape.area == 100
