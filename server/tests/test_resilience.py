"""What the plan says when a source fails, answers nonsense, or is asked many times at once.
The rule: a failure is never shown as "nothing there", and never as a 500."""
import asyncio
import json

import httpx
import pytest

from app import hub as hub_module
from app import osm
from app.cache import Cache
from app.gis import GisError, _page
from app.main import app
from app.models import Plan
from tests.conftest import NOFIM

URL = f"/api/schools/{NOFIM}/plan"
REMARK = {"elements": [], "remark": 'runtime error: Query timed out in "query" at line 1 after 25 seconds.'}


def plan_of(api) -> Plan:
    reply = api.get(URL)
    assert reply.status_code == 200
    return Plan.model_validate(reply.json())


def unplaced(plan: Plan) -> dict[int, str]:
    return {u.item: u.why for u in plan.unplaced}


def placed(plan: Plan) -> dict[int, list[str]]:
    return {s.item: s.places for s in plan.suggestions}


# ---------- 1. Overpass says 200 and means "I failed" ----------
def test_an_overpass_remark_is_a_failure_and_is_never_cached(api, sources, tmp_path, monkeypatch):
    sources.osm_reply = REMARK
    plan = plan_of(api)
    assert "osm" in plan.missing and unplaced(plan)[1] == "מעברי החצייה מ־OpenStreetMap לא נטענו"
    assert sources.overpass_count() == 2  # the main server, then the mirror
    assert not [p for p in tmp_path.glob("*.json") if json.loads(p.read_text(encoding="utf-8"))["key"].startswith("osm:")]
    sources.osm_reply = ...
    monkeypatch.setattr(hub_module, "FAILURE_MEMORY", 0)
    assert [p for p in plan_of(api).places if p.kind == "crossing"]


def test_elements_of():
    assert osm.elements_of({"elements": [{"type": "node"}]}) == [{"type": "node"}]
    for bad in (REMARK, [], None, {}, {"elements": None}, "x"):
        with pytest.raises(osm.OsmError):
            osm.elements_of(bad)


# ---------- 2, 3. a failed source is not an absence ----------
def test_with_no_business_layer_no_street_is_called_quiet(api, sources):
    sources.down_layers = {"925"}
    plan = plan_of(api)
    assert not [p for p in plan.places if p.kind == "quiet"]
    assert unplaced(plan)[5] == unplaced(plan)[9] == "נתוני העירייה (עסקים) לא נטענו"
    assert unplaced(plan)[107] == "נתוני העירייה (עסקים) לא נטענו" and "city:925" in plan.missing


def test_with_no_streets_fast_is_unknown_and_quiet_and_lamps_are_not_worked_out(api, sources):
    sources.down_layers = {"387"}
    plan = plan_of(api)
    crossings = [p for p in plan.places if p.kind == "crossing"]
    assert crossings and all(p.fast is None for p in crossings) and "fast-unknown" in {n.key for n in plan.notes}
    assert all(p.fast is False for p in plan.places if p.kind != "crossing")
    assert not [p for p in plan.places if p.kind in ("quiet", "lamp")]
    assert unplaced(plan)[5] == unplaced(plan)[207] == "נתוני העירייה (רחובות ומהירות מותרת) לא נטענו"


def test_with_no_kindergartens_quiet_is_not_worked_out(api, sources):
    sources.down_layers = {"460"}
    plan = plan_of(api)
    assert not [p for p in plan.places if p.kind == "quiet"] and unplaced(plan)[5] == "נתוני העירייה (גני ילדים) לא נטענו"


def test_with_no_canopies_shade_is_unknown(api, sources):
    sources.down_layers = {"574"}
    plan = plan_of(api)
    assert all(p.shade is None for p in plan.places) and "shade-unknown" in {n.key for n in plan.notes}
    assert unplaced(plan)[11] == "נתוני העירייה (חופות עצים) לא נטענו" and 108 in placed(plan)


def test_the_tree_points_do_not_decide_shade(api, sources):
    whole = plan_of(api)
    sources.down_layers = {"628"}
    app.state.cache = Cache(app.state.cache.root / "other")
    plan = plan_of(api)
    assert [p.shade for p in plan.places] == [p.shade for p in whole.places] and plan.base.trees == []


def test_failed_lamps_are_not_absent_lamps(api, sources):
    assert plan_of(api).missing == ["lamps"]  # the layer answered, and has no posts here
    sources.down_layers = {"997"}
    app.state.cache = Cache(app.state.cache.root / "other")
    plan = plan_of(api)
    assert plan.missing == ["city:997"] and "lamps" not in {n.key for n in plan.notes}
    assert unplaced(plan)[207] == "נתוני העירייה (עמודי תאורה) לא נטענו"


def test_absent_city_lamps_with_openstreetmap_down_says_both(api, sources):
    sources.osm_up = False
    assert unplaced(plan_of(api))[207] == "אין בנתוני העירייה עמודי תאורה באזור הזה, ועמודי התאורה מ־OpenStreetMap לא נטענו"


# ---------- 6. nonsense from a source, or from the disk ----------
@pytest.mark.parametrize("body", [[], None, {}, {"features": None}, {"error": {"code": 400}}, "text", 7])
def test_a_reply_that_is_not_a_feature_list_is_a_failed_layer(api, sources, body):
    sources.layer_reply = {"499": body}
    plan = plan_of(api)
    assert "city:499" in plan.missing and unplaced(plan)[3] == "נתוני העירייה (אתרי בנייה) לא נטענו"


def test_page():
    assert _page(499, {"features": []}) == ([], False)
    kept, more = _page(499, {"features": [{"attributes": None, "geometry": {"x": 1, "y": 2}}, {"attributes": {}}, None, 5], "exceededTransferLimit": True})
    assert len(kept) == 1 and more
    for bad in ({}, [], None, {"features": None}):
        with pytest.raises(GisError):
            _page(499, bad)


@pytest.mark.parametrize("body", [[], None, {}, {"elements": None}, "text"])
def test_an_overpass_reply_that_is_not_one_is_a_failure(api, sources, body):
    sources.osm_reply = body
    assert "osm" in plan_of(api).missing


def test_overpass_elements_with_no_coordinates_are_skipped(api, sources):
    sources.osm_reply = {"elements": [{"type": "node"}, {"type": "node", "tags": {"highway": "crossing"}}, None, {"type": "way", "tags": {"barrier": "fence"}},
                                      {"type": "way", "tags": {"barrier": "fence"}, "geometry": [{"lat": 32.0}, None]}, *sources.osm]}
    plan = plan_of(api)
    assert "osm" not in plan.missing and [p for p in plan.places if p.kind == "crossing"]


@pytest.mark.parametrize("junk", ["[]", "null", "{}", '{"key": 1}', "not json", '{"key": "x", "at": "y", "value": 3}', ""])
def test_a_broken_cache_file_is_a_miss(api, sources, tmp_path, junk):
    whole = plan_of(api)
    sent = len(sources.requests)
    for path in tmp_path.glob("*.json"):
        path.write_text(junk, encoding="utf-8")
    assert plan_of(api).places == whole.places and len(sources.requests) > sent


def test_a_cache_file_with_the_wrong_shape_inside_is_a_miss(api, sources, tmp_path):
    whole = plan_of(api)
    for path in tmp_path.glob("*.json"):
        data = json.loads(path.read_text(encoding="utf-8"))
        path.write_text(json.dumps(data | {"value": {"features": 1} if data["key"].startswith("gis") else [1]}), encoding="utf-8")
    assert plan_of(api).places == whole.places


def test_a_cache_folder_that_cannot_be_written_does_not_fail_the_plan(api, tmp_path):
    blocker = tmp_path / "a-file"
    blocker.write_text("x")
    app.state.cache = Cache(blocker / "sub")
    assert plan_of(api).places and plan_of(api).places


def test_two_writers_of_one_key_do_not_share_a_temp_file(tmp_path, monkeypatch):
    cache = Cache(tmp_path)
    for n in range(20):
        cache.put("k", {"n": n})
    assert cache.get("k").value == {"n": 19} and not list(tmp_path.glob("*.tmp"))
    assert len(list(tmp_path.glob("*.json"))) == 1


# ---------- 5. many callers, one fetch; limits; memory of failures ----------
async def _many(sources, tmp_path, n, handler=None):
    app.state.client = httpx.AsyncClient(transport=httpx.MockTransport(handler or sources))
    app.state.cache = Cache(tmp_path)
    app.state.hub = None
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app), base_url="http://t") as caller:
        return await asyncio.gather(*(caller.get(URL) for _ in range(n)))


def test_eight_callers_of_one_plan_make_one_fetch_of_each_layer(sources, tmp_path, monkeypatch):
    monkeypatch.setattr(osm, "HEDGE", 5)
    at_once = {"city": 0, "overpass": 0, "city_max": 0, "overpass_max": 0}

    async def slow(request):
        kind = "overpass" if "overpass" in request.url.host else "city"
        at_once[kind] += 1
        at_once[f"{kind}_max"] = max(at_once[f"{kind}_max"], at_once[kind])
        await asyncio.sleep(0.02)
        at_once[kind] -= 1
        return sources(request)

    replies = asyncio.run(_many(sources, tmp_path, 8, slow))
    assert [r.status_code for r in replies] == [200] * 8
    assert sources.count("461") == 1 and all(sources.count(str(n)) == 1 for n in (513, 626, 387, 499, 925, 628, 551, 696, 460, 997, 574))
    assert sources.overpass_count() == 1
    assert at_once["city_max"] <= hub_module.CITY_AT_ONCE and at_once["overpass_max"] <= hub_module.OVERPASS_AT_ONCE


def test_a_source_that_just_failed_is_left_alone_for_a_while(api, sources, monkeypatch):
    sources.down_layers = {"499"}
    sources.osm_up = False
    plan_of(api)
    asked_city, asked_osm = sources.count("499"), sources.overpass_count()
    plan = plan_of(api)
    assert {"city:499", "osm"} <= set(plan.missing)
    assert (sources.count("499"), sources.overpass_count()) == (asked_city, asked_osm)
    monkeypatch.setattr(hub_module, "FAILURE_MEMORY", 0)
    plan_of(api)
    assert sources.count("499") == asked_city + 1 and sources.overpass_count() > asked_osm


def test_a_server_with_an_empty_disk_thinks_without_overpass(api, sources, tmp_path, monkeypatch):
    from app import stock, walk
    from app.geometry import Frame
    from app.osm import cut, key_of, parse

    record = next(f["attributes"] | f["geometry"] for f in sources.schools if str(f["attributes"].get("k_mosad")) == NOFIM)
    frame = Frame(record["x"], record["y"])
    ways = [{"k": "residential", "n": [1, 2, 3], "p": [[frame.east - 300, frame.north], [frame.east, frame.north], [frame.east + 300, frame.north]]}]
    folder = tmp_path / "osm"
    folder.mkdir()
    stock.write(folder, key_of(frame.envelope), cut(parse(sources.osm), frame.envelope))
    stock.write(folder, walk.key_of(walk.around(frame)), stock.cut_ways(ways, walk.around(frame)))
    monkeypatch.setenv("OSM_DIR", str(folder))
    sources.osm_up = False
    plan = plan_of(api)
    assert "osm" not in plan.missing and sources.overpass_count() == 0
    asyncio.run(_ways(frame, tmp_path))


async def _ways(frame, tmp_path):
    from app.hub import Hub
    from app.walk import fetch_ways

    async with httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(504))) as client:
        assert len(await fetch_ways(Hub(client, Cache(tmp_path / "c")), frame)) == 1


def test_a_broken_stored_file_is_not_trusted(tmp_path, monkeypatch):
    monkeypatch.setenv("OSM_DIR", str(tmp_path))
    osm.shelf(tmp_path, "k").write_bytes(b"not gzip")
    assert osm.stored("k") is None
