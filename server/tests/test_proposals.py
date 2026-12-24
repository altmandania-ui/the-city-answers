from app.catalog import CATALOG
from app.models import Place
from app.proposals import SHOWN, pick, propose


def place(pid, kind, metres, street=None, fast=False, shade=False):
    return Place(id=pid, kind=kind, title=kind, body=None, at=[0, 0], metres=metres, source="city", fast=fast, shade=shade, street=street, label=kind)


GATE = place("gate", "gate", 0)


def by_item(cards):
    return {c.item: c for c in cards}


def ids(places):
    return [p.id for p in places]


def test_the_catalog_has_every_item():
    assert [i.item for i in CATALOG] == [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 104, 107, 108, 109, 111, 207, 208, 209, 214]
    need = {i.item: i.need for i in CATALOG}
    assert need[5] == need[9] == ("front", "quiet") and need[11] == ("gather", "shade") and need[207] == ("lamp",)
    assert {i.item: i.code for i in CATALOG if i.code} == {207: "א7", 208: "א8", 209: "א9ג", 214: "א14ב"}


def test_every_place_is_returned_and_more_counts_past_three():
    places = [place(f"crossing{i}", "crossing", i * 10, street=f"רחוב {i}") for i in range(1, 8)]
    suggestions, _ = propose([GATE, *places], [])
    card = by_item(suggestions)[1]
    assert SHOWN == 3 and card.places == [f"crossing{i}" for i in range(1, 8)] and card.more == 4
    assert by_item(propose([GATE, *places[:2]], [])[0])[1].more == 0


def test_one_place_a_street_comes_before_a_second_of_the_same_street():
    places = [place("bench1", "bench", 10, "הרצל"), place("bench2", "bench", 20, "הרצל"), place("bench3", "bench", 30, "הרצל"), place("bench4", "bench", 40, "ביאליק"),
              place("bench5", "bench", 50), place("bench6", "bench", 60)]
    # the first three are the ones to show: one of הרצל, one of ביאליק, and a place with no street near it stands for itself
    assert ids(pick(places)) == ["bench1", "bench4", "bench5", "bench6", "bench2", "bench3"]


def test_fast_crossings_come_first_then_the_nearest():
    places = [place("crossing1", "crossing", 10, "א"), place("crossing2", "crossing", 50, "ב"), place("crossing3", "crossing", 200, "ג", fast=True),
              place("crossing4", "crossing", 250, "ד", fast=True), place("crossing5", "crossing", 5, "ה", fast=None)]
    assert ids(pick(places)) == ["crossing3", "crossing4", "crossing5", "crossing1", "crossing2"]


def test_items_go_where_their_kind_of_place_is():
    places = [GATE, place("crossing1", "crossing", 80, "א"), place("quiet1", "quiet", 40, "ב"), place("garden1", "garden", 120, "ג"),
              place("kinder1", "kinder", 60, "ד", shade=True), place("lamp1", "lamp", 90, "א")]
    suggestions, unplaced = propose(places, [])
    placed, left = by_item(suggestions), by_item(unplaced)
    assert placed[1].places == placed[111].places == ["crossing1"]
    assert placed[5].places == placed[9].places == ["quiet1"] and "המעצבות" in placed[5].why
    assert placed[6].places == placed[8].places == placed[12].places == ["gate"]
    assert placed[108].places == ["garden1"] and placed[11].places == ["kinder1"]  # 11 needs a gathering place with shade
    assert placed[207].places == ["lamp1"] and placed[207].code == "א7" and placed[207].today == "עמוד תאורה אפור, ועוד אחד"
    assert placed[1].why == "צריך מעבר חצייה, ויש 1 עד 300 מ׳" and placed[1].code is None
    assert left[2].why == "צריך מסלול הליכה"
    assert left[4].why == "אין בנתונים פניות של מסלול הליכה" and left[10].why == "אין בנתונים מקום הורדה מרכב"
    assert left[3].why == "לא נמצא אתר בנייה פעיל עד 300 מ׳" and left[208].why == "לא נמצאה שורת עמודונים עד 300 מ׳"
    assert len(suggestions) + len(unplaced) == len(CATALOG)


def test_gate_items_first_then_by_the_nearest_place():
    suggestions, _ = propose([GATE, place("crossing1", "crossing", 80), place("quiet1", "quiet", 40), place("fence1", "fence", 20)], [])
    assert [s.item for s in suggestions] == [6, 8, 12, 214, 5, 9, 1, 111]


def test_a_far_fast_crossing_does_not_push_the_item_down():
    places = [GATE, place("crossing1", "crossing", 30, "א"), place("crossing2", "crossing", 250, "ב", fast=True), place("shop1", "shop", 100, "ג")]
    suggestions, _ = propose(places, [])
    assert [s.item for s in suggestions] == [6, 8, 12, 214, 1, 111, 107]
    assert by_item(suggestions)[1].places == ["crossing2", "crossing1"]


def test_the_flowers_stand_at_the_gate_when_no_fence_is_in_the_data():
    suggestions, unplaced = propose([GATE], [])
    flowers = by_item(suggestions)[214]
    assert flowers.places == ["gate"] and flowers.more == 0 and flowers.why == "המונה עומד בשער; גדרות לא מופיעות בנתונים"
    with_fence = by_item(propose([GATE, place("fence1", "fence", 30)], [])[0])[214]
    assert with_fence.places == ["fence1"] and with_fence.why == "צריך גדר, ויש 1 עד 300 מ׳; המונה עומד בשער"


def test_a_failed_source_is_named_as_the_reason():
    _, unplaced = propose([GATE], ["osm", "lamps", "city:499"])
    left = by_item(unplaced)
    assert left[1].why == "מעברי החצייה מ־OpenStreetMap לא נטענו"
    assert left[209].why == "הספסלים מ־OpenStreetMap לא נטענו"
    assert left[207].why == "אין בנתוני העירייה עמודי תאורה באזור הזה, ועמודי התאורה מ־OpenStreetMap לא נטענו"
    assert left[3].why == "נתוני העירייה (אתרי בנייה) לא נטענו"
    assert left[107].why == "לא נמצאה חנות עד 300 מ׳"


def test_not_found_is_said_only_when_every_source_of_the_need_loaded():
    left = lambda *missing: {u.item: u.why for u in propose([GATE], list(missing))[1]}
    assert left()[5] == "לא נמצא קטע של 48 מ׳ בלי עסק עד 300 מ׳"
    assert left("city:925")[5] == left("city:925")[9] == "נתוני העירייה (עסקים) לא נטענו"
    assert left("city:387")[5] == "נתוני העירייה (רחובות ומהירות מותרת) לא נטענו"
    assert left("city:460")[5] == "נתוני העירייה (גני ילדים) לא נטענו"
    assert left("city:997")[207] == "נתוני העירייה (עמודי תאורה) לא נטענו"
    assert left("city:387")[207] == "נתוני העירייה (רחובות ומהירות מותרת) לא נטענו"
    assert left("lamps")[207] == "אין בנתוני העירייה עמודי תאורה באזור הזה"
    assert left()[207] == "לא נמצא רחוב עם עמודי תאורה עד 300 מ׳"
    assert left("city:696")[108] == "נתוני העירייה (מגרשי משחקים) לא נטענו"
    assert left("city:460")[11] == "נתוני העירייה (גני ילדים) לא נטענו"
    assert left()[11] == "לא נמצא מקום שהייה (גינה או גן ילדים) עם עץ גדול עד 30 מ׳ עד 300 מ׳"


def test_unknown_shade_is_not_no_shade():
    garden = place("garden1", "garden", 50, shade=None)
    suggestions, unplaced = propose([GATE, garden], ["city:574"])
    assert by_item(unplaced)[11].why == "נתוני העירייה (חופות עצים) לא נטענו"
    assert by_item(suggestions)[108].places == ["garden1"]  # an item that does not need shade is not held back


def test_the_flowers_do_not_say_no_fences_when_openstreetmap_failed():
    flowers = by_item(propose([GATE], ["osm"])[0])[214]
    assert flowers.places == ["gate"] and flowers.why == "המונה עומד בשער; הגדרות מ־OpenStreetMap לא נטענו"


def test_fit_is_by_kind_of_place_and_says_only_the_rule():
    places = [GATE, place("crossing1", "crossing", 10, fast=True), place("garden1", "garden", 20, shade=True), place("kinder1", "kinder", 30, shade=True),
              place("quiet1", "quiet", 40)]
    cards = by_item(propose(places, [])[0])
    assert cards[1].fit == {"crossing": "תוכנן למעבר חצייה."}
    assert cards[11].fit == {"garden": "תוכנן למקום ששוהים בו, כמו גינה. יש עץ גדול עד 30 מ׳.",
                             "kinder": "תוכנן למקום ששוהים בו, כמו הכניסה לגן ילדים. יש עץ גדול עד 30 מ׳."}
    assert cards[5].fit == {"quiet": "הוצע לכאן כי זה קטע ארוך בלי עסק."}
    assert cards[6].fit == {"gate": "תוכנן לשער בית הספר."} and cards[214].fit == {"gate": "המונה של ההליכות עומד בשער."}
