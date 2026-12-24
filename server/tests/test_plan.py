"""The whole plan, through the API, from the recorded data of נופים."""
import collections

import pytest

from app import hub
from app.models import Plan, SchoolList
from tests.conftest import NOFIM


def test_health(api):
    assert api.get("/api/health").json() == {"ok": True}


def test_the_schools_list_and_search(api):
    everyone = SchoolList.model_validate(api.get("/api/schools").json()).schools
    assert len(everyone) == 215
    found = api.get("/api/schools", params={"q": "בית ספר נופים"}).json()["schools"]
    assert found[0] == {"id": "31468", "name": "נופים", "street": "הקרן", "house": "7", "stage": "יסודי", "kind": "רגיל", "known": "school-nofim", "approx": False}


def test_the_plan_keeps_the_contract(api):
    reply = api.get(f"/api/schools/{NOFIM}/plan")
    assert reply.status_code == 200
    body = reply.json()
    assert set(body) == {"school", "frame", "base", "places", "suggestions", "unplaced", "notes", "missing", "sources"}
    plan = Plan.model_validate(body)
    assert plan.school.at == pytest.approx([2442, 1807], abs=0.1) and plan.school.elementary and plan.school.known == "school-nofim"
    assert plan.frame.model_dump() == {"width": 4884.0, "height": 3614.2, "unitsPerMetre": 7.4, "squash": 0.74, "radius": 330, "rings": [100, 200, 300]}
    assert set(body["places"][0]) == {"id", "kind", "title", "body", "at", "metres", "source", "fast", "shade", "street", "label", "line", "ring", "known"}
    assert {"item", "name", "img", "layers", "need", "why", "places", "more", "fit", "today", "sentence", "code"} <= set(body["suggestions"][0])
    assert body["school"]["approx"] is False
    assert plan.base.buildings and plan.base.blocks and plan.base.streets and plan.base.labels and plan.base.trees and plan.base.green


def test_everything_is_inside_the_frame_and_within_reach(api):
    plan = Plan.model_validate(api.get(f"/api/schools/{NOFIM}/plan").json())
    inside = lambda p: -0.1 <= p[0] <= plan.frame.width + 0.1 and -0.1 <= p[1] <= plan.frame.height + 0.1
    points = [p for b in plan.base.buildings for p in b.ring] + [p for ring in plan.base.blocks for p in ring] + [p for s in plan.base.streets for p in s.line]
    points += [p for g in plan.base.green for p in g.ring] + plan.base.trees + [label.at for label in plan.base.labels] + [p.at for p in plan.places]
    assert all(inside(p) for p in points)
    assert all(p.metres <= 300 for p in plan.places)
    assert any(b.school for b in plan.base.buildings)
    assert len({label.name for label in plan.base.labels}) == len(plan.base.labels)  # one label a street name


def test_places_and_suggestions_hold_together(api):
    plan = Plan.model_validate(api.get(f"/api/schools/{NOFIM}/plan").json())
    ids = [p.id for p in plan.places]
    by_id = {p.id: p for p in plan.places}
    assert len(ids) == len(set(ids)) and "gate" in ids
    kinds = collections.Counter(p.kind for p in plan.places)
    assert kinds["gate"] == 1 and kinds["crossing"] and kinds["quiet"] and kinds["garden"] and kinds["site"]
    for s in plan.suggestions:
        assert s.places and set(s.places) <= set(ids) and len(set(s.places)) == len(s.places) and s.more == max(0, len(s.places) - 3)
        assert set(s.fit) == {by_id[p].kind for p in s.places} and all(s.fit.values())
    assert {s.item for s in plan.suggestions}.isdisjoint(u.item for u in plan.unplaced)
    assert len(plan.suggestions) + len(plan.unplaced) == 21
    assert [s.item for s in plan.suggestions[:3]] == [6, 8, 12]
    assert {n.key for n in plan.notes} >= {"known-route", "gate", "osm", "known", "lamps"}
    assert plan.missing == ["lamps"]  # the city has no lamp posts around נופים
    assert [s.name for s in plan.sources] and all(len(s.pulled) == 10 for s in plan.sources)


def test_the_second_call_is_served_from_the_cache(api, sources):
    api.get(f"/api/schools/{NOFIM}/plan")
    sent = len(sources.requests)
    assert api.get(f"/api/schools/{NOFIM}/plan").status_code == 200 and len(sources.requests) == sent


def test_without_openstreetmap_the_plan_still_comes(api, sources, monkeypatch):
    sources.osm_up = False
    reply = api.get(f"/api/schools/{NOFIM}/plan")
    assert reply.status_code == 200
    plan = Plan.model_validate(reply.json())
    assert "osm" in plan.missing and "osm-down" in {n.key for n in plan.notes} and "osm" not in {n.key for n in plan.notes}
    assert not [p for p in plan.places if p.source == "osm"]
    assert {u.item: u.why for u in plan.unplaced}[1] == "מעברי החצייה מ־OpenStreetMap לא נטענו"
    flowers = {s.item: s for s in plan.suggestions}[214]
    assert flowers.places == ["gate"] and flowers.why == "המונה עומד בשער; הגדרות מ־OpenStreetMap לא נטענו"
    assert [s.name for s in plan.sources] == ["עיריית תל אביב־יפו, מערכת ה־GIS העירונית (IView2)"]
    sources.osm_up = True  # a failure is not cached on disk: once its 90 seconds are over the next call asks again and gets it
    assert "osm" in api.get(f"/api/schools/{NOFIM}/plan").json()["missing"]
    monkeypatch.setattr(hub, "FAILURE_MEMORY", 0)
    assert "osm" not in api.get(f"/api/schools/{NOFIM}/plan").json()["missing"]


def test_a_layer_that_fails_does_not_fail_the_plan(api, sources):
    sources.down_layers = {"499", "513"}
    reply = api.get(f"/api/schools/{NOFIM}/plan")
    assert reply.status_code == 200
    plan = Plan.model_validate(reply.json())
    assert {"city:499", "city:513"} <= set(plan.missing) and {"city:499", "city:513"} <= {n.key for n in plan.notes}
    assert plan.base.buildings == [] and plan.base.streets
    assert {u.item: u.why for u in plan.unplaced}[3] == "נתוני העירייה (אתרי בנייה) לא נטענו"


def test_an_unknown_school_is_404(api):
    assert api.get("/api/schools/1/plan").status_code == 404


def test_the_list_is_served_from_the_cache_when_the_city_is_down(api, sources):
    assert api.get("/api/schools").status_code == 200
    sources.down_layers = {"461"}
    assert len(api.get("/api/schools").json()["schools"]) == 215


def test_no_list_at_all_is_503(api, sources):
    sources.down_layers = {"461"}
    assert api.get("/api/schools").status_code == 503
    assert api.get(f"/api/schools/{NOFIM}/plan").status_code == 503


def test_a_quiet_place_has_its_line_and_a_site_its_plot(api):
    plan = Plan.model_validate(api.get(f"/api/schools/{NOFIM}/plan").json())
    for p in plan.places:
        assert (p.line is not None) == (p.kind == "quiet") and (p.ring is not None) == (p.kind == "site"), p.id
        assert (p.known is not None) == (p.kind == "gate") and p.label
    quiet = next(p for p in plan.places if p.kind == "quiet")
    assert len(quiet.line) >= 2 and int(quiet.title.split()[0]) >= 48
    site = next(p for p in plan.places if p.kind == "site")
    assert len(site.ring) >= 4 and site.ring[0] == site.ring[-1]


def test_the_gate_of_a_known_school_is_the_hand_made_one(api):
    plan = Plan.model_validate(api.get(f"/api/schools/{NOFIM}/plan").json())
    gate = next(p for p in plan.places if p.kind == "gate")
    assert gate.known is True and gate.source == "computed" and gate.metres == 87
    notes = {n.key: n.text for n in plan.notes}
    assert "no-route" not in notes and notes["known-route"] == "לבית הספר הזה יש מסלול מנותח במפת הידע. ההצעות כאן הן לפי סוג המקום, עד 300 מ׳."


def test_a_school_with_no_hand_made_map(api, sources):
    """the recorded layers are those of נופים; דיזנגוף's neighbour 67777 stands 360 m away, close enough to get places from them"""
    plan = Plan.model_validate(api.get("/api/schools/67777/plan").json())
    gate = next(p for p in plan.places if p.kind == "gate")
    assert gate.known is False and gate.source == "city" and gate.metres == 0 and plan.school.known is None
    assert "no-route" in {n.key for n in plan.notes} and "known-route" not in {n.key for n in plan.notes}


def test_a_garden_has_a_name_to_print_even_with_no_street(api):
    plan = Plan.model_validate(api.get(f"/api/schools/{NOFIM}/plan").json())
    gardens = [p for p in plan.places if p.kind == "garden"]
    assert gardens and all(p.label == p.title and p.label for p in gardens)


def test_schools_and_kindergartens_are_doors(api):
    """no quiet stretch runs past the school's own point or a kindergarten"""
    plan = Plan.model_validate(api.get(f"/api/schools/{NOFIM}/plan").json())
    back = lambda at: (at[0] / 7.4, at[1] / (7.4 * 0.74))
    doors = [back(p.at) for p in plan.places if p.kind == "kinder"] + [back(plan.school.at)]
    for quiet in (p for p in plan.places if p.kind == "quiet"):
        for x, y in map(back, quiet.line):
            assert all(((x - dx) ** 2 + (y - dy) ** 2) ** 0.5 > 24 for dx, dy in doors), quiet.id
