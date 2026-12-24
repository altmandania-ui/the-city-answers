import json

import pytest

from app.schools import KNOWN, normalise, record_of, search
from tests.conftest import FIXTURES


@pytest.fixture(scope="module")
def records():
    raw = json.loads((FIXTURES / "schools.json").read_text(encoding="utf-8"))
    return [r for f in raw if (r := record_of({"a": f["attributes"], "g": f["geometry"]}))]


def names(found):
    return [r.school.name for r in found]


def test_normalise():
    assert normalise('בי"ס  תל־נורדוי') == "ביס תל נורדוי"
    assert normalise("שָׁלוֹם") == normalise("שלום") == "שלומ"
    assert normalise("גבריאלי-הכרמל") == "גבריאלי הכרמל"
    assert normalise("ABC d'Or") == "abc dor"


def test_an_empty_query_gives_every_school_by_name(records):
    found = search(records, "")
    assert len(found) == len(records) == 215
    assert [normalise(n) for n in names(found)] == sorted(normalise(n) for n in names(found))


@pytest.mark.parametrize("query, first", [
    ("ביאליק", "ביאליק"), ("בית ספר נופים", "נופים"), ('בי"ס נופים', "נופים"), ("גבריאלי", "גבריאלי-הכרמל"), ("גבריאלי הכרמל", "גבריאלי-הכרמל"),
    ("תל נורדוי", "תל נורדוי"), ("תל-נורדוי", "תל נורדוי"), ("דיזנגוף", "דיזינגוף (מאוחד עם שורשים)"), ("ארנונ", "ארנון"), ("כוכב הצפון", "כוכב הצפון"),
    ("שפירא", "השכונתי שפירא"),
])
def test_search_finds_the_school(records, query, first):
    assert first in names(search(records, query))[:2]


def test_name_prefix_matches_come_first(records):
    found = names(search(records, "נופ"))
    assert found[:2] == ["נופי ים", "נופים"]  # then schools on a street that holds the letters


def test_a_street_is_searched_too(records):
    assert "נופים" in names(search(records, "הקרן"))


def test_the_six_known_schools_are_in_the_city_list(records):
    by_id = {r.school.id: r.school for r in records}
    assert {by_id[k].known for k in KNOWN} == {"school-arnon", "school-kochav-hatzafon", "school-bialik", "school-shapira", "school-nofim", "school-dizengoff"}
    assert [s.name for s in by_id.values() if s.known] and sum(1 for s in by_id.values() if s.known) == 6
    assert by_id["31468"].name == "נופים" and by_id["31468"].street == "הקרן" and by_id["31468"].house == "7"


# ---------- every word, any order, name + street + house; near spellings as a second tier ----------
@pytest.mark.parametrize("query, first", [
    ("הכרמל גבריאלי", "גבריאלי-הכרמל"), ("מנדלי מוכר ספרים", "תל נורדוי"), ("מנדלי מוכר ספרים 19", "תל נורדוי"), ("שפירא צבי הרמן", "גבריאלי-הכרמל"),
    ('ביה"ס נופים', "נופים"), ("ביהס נופים", "נופים"), ("ביס נופים", "נופים"), ("בי״ס נופים", "נופים"), ("נופים הקרן 7", "נופים"),
])
def test_every_word_matches_in_any_order(records, query, first):
    found = search(records, query)
    assert names(found)[0] == first and not found[0].school.approx


def test_a_house_number_is_a_whole_word(records):
    assert names(search(records, "מנדלי מוכר ספרים 1")) == []
    assert names(search(records, "נופים הקרן 8")) == []


@pytest.mark.parametrize("query, first", [("גבראלי", "גבריאלי-הכרמל"), ("תל נורדאו", "תל נורדוי"), ("ביאלק", "ביאליק"), ("דיזנגןף", "דיזינגוף (מאוחד עם שורשים)")])
def test_a_small_misspelling_is_found_and_marked(records, query, first):
    found = search(records, query)
    assert names(found)[0] == first and all(r.school.approx for r in found)


def test_near_spellings_come_only_when_nothing_matches_exactly(records):
    assert not any(r.school.approx for r in search(records, "גבריאלי"))
    assert search(records, "קקקקקקק") == []
    assert search(records, "נופ זזז") == []  # a short word gets no slack


def test_edit_distance():
    from app.schools import distance
    assert distance("גבראלי", "גבריאלי", 2) == 1 and distance("abc", "abc", 1) == 0 and distance("abcd", "wxyz", 2) == 3
