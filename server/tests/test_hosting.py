"""Saved plans: writing them (app.snapshot) and serving them (PLANS_DIR)."""
import asyncio
import json
import os
import time

import httpx
import pytest

from app import main, osm
from app.cache import Cache
from app.hub import Hub
from app.models import Plan, SchoolList
from app.snapshot import snapshot, whole
from tests.conftest import NOFIM

NEIGHBOUR = "67777"


def run(sources, tmp_path, ids, out, **more):
    async def go():
        async with httpx.AsyncClient(transport=httpx.MockTransport(sources)) as client:
            return await snapshot(ids, out, pause=0, hub=Hub(client, Cache(tmp_path / "cache")), **more)

    return asyncio.run(go())


@pytest.fixture(autouse=True)
def quick(monkeypatch):
    monkeypatch.setattr(osm, "RETRY_WAIT", 0)
    monkeypatch.setattr(osm, "HEDGE", 0.05)


def test_snapshot_writes_the_plans_and_the_index(sources, tmp_path):
    out = tmp_path / "plans"
    assert run(sources, tmp_path, [NOFIM, NEIGHBOUR], out) == []
    assert sorted(p.name for p in out.iterdir()) == ["31468.json", "67777.json", "index.json"]
    assert len(SchoolList.model_validate(json.loads((out / "index.json").read_text(encoding="utf-8"))).schools) == 215
    assert whole(Plan.model_validate(json.loads((out / f"{NOFIM}.json").read_text(encoding="utf-8"))))


def test_snapshot_skips_what_is_saved_and_resumes(sources, tmp_path):
    out = tmp_path / "plans"
    run(sources, tmp_path, [NOFIM], out)
    stamp = (out / f"{NOFIM}.json").stat().st_mtime_ns
    assert run(sources, tmp_path, [NOFIM, NEIGHBOUR], out) == []
    assert (out / f"{NOFIM}.json").stat().st_mtime_ns == stamp and (out / f"{NEIGHBOUR}.json").exists()
    assert run(sources, tmp_path, [NOFIM], out, fresh_days=0) == [] and (out / f"{NOFIM}.json").stat().st_mtime_ns != stamp


def test_snapshot_never_replaces_a_whole_plan_with_a_broken_one(sources, tmp_path):
    out = tmp_path / "plans"
    run(sources, tmp_path, [NOFIM], out)
    before = (out / f"{NOFIM}.json").read_text(encoding="utf-8")
    sources.osm_up = False
    sources.down_layers = {"499"}
    failures = run(sources, tmp_path / "second", [NOFIM, NEIGHBOUR, "1"], out, fresh_days=0)
    assert len(failures) == 3 and "the saved file was kept" in failures[0] and "nothing saved" in failures[1] and "not in the city's list" in failures[2]
    assert (out / f"{NOFIM}.json").read_text(encoding="utf-8") == before and not (out / f"{NEIGHBOUR}.json").exists()


def test_absent_lamps_are_not_a_failure():
    assert whole(Plan.model_construct(missing=["lamps"])) and not whole(Plan.model_construct(missing=["osm"])) and not whole(Plan.model_construct(missing=["city:499"]))


def test_a_saved_plan_is_served_without_asking_the_sources(api, sources, tmp_path, monkeypatch):
    out = tmp_path / "plans"
    run(sources, tmp_path, [NOFIM], out)
    sent = len(sources.requests)
    monkeypatch.setenv("PLANS_DIR", str(out))
    sources.down_layers = {"461"}
    reply = api.get(f"/api/schools/{NOFIM}/plan")
    assert reply.status_code == 200 and reply.json() == json.loads((out / f"{NOFIM}.json").read_text(encoding="utf-8")) and len(sources.requests) == sent


def test_an_old_or_broken_saved_plan_is_not_served(api, sources, tmp_path, monkeypatch):
    out = tmp_path / "plans"
    run(sources, tmp_path, [NOFIM], out)
    monkeypatch.setenv("PLANS_DIR", str(out))
    path = out / f"{NOFIM}.json"
    old = time.time() - 91 * 24 * 3600
    os.utime(path, (old, old))
    assert main.saved_plan(NOFIM) is None
    monkeypatch.setenv("PLANS_MAX_AGE_DAYS", "100")
    assert main.saved_plan(NOFIM) is not None
    path.write_text("{}", encoding="utf-8")
    assert main.saved_plan(NOFIM) is None and main.saved_plan("../x") is None and main.saved_plan("999") is None
    assert api.get(f"/api/schools/{NOFIM}/plan").status_code == 200  # live


def test_more_origins_come_from_the_environment(monkeypatch):
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://example.org/, https://plans.example.org ,")
    assert main.origins() == [*main.ORIGINS, "https://example.org", "https://plans.example.org"]
    monkeypatch.delenv("ALLOWED_ORIGINS")
    assert main.origins() == main.ORIGINS


def test_many_schools_ask_openstreetmap_once(sources, tmp_path, monkeypatch):
    monkeypatch.setattr("app.snapshot.MANY", 1)
    assert run(sources, tmp_path, [NOFIM, NEIGHBOUR], tmp_path / "plans") == [] and sources.overpass_count() == 1
    alone = tmp_path / "alone"
    monkeypatch.setattr("app.snapshot.MANY", 10)
    run(sources, tmp_path / "second", [NOFIM], alone)
    one, other = (json.loads((folder / f"{NOFIM}.json").read_text(encoding="utf-8")) for folder in (tmp_path / "plans", alone))
    assert one["places"] == other["places"] and one["suggestions"] == other["suggestions"]


def test_many_schools_stop_when_openstreetmap_is_down(sources, tmp_path, monkeypatch):
    monkeypatch.setattr("app.snapshot.MANY", 1)
    sources.osm_up = False
    failures = run(sources, tmp_path, [NOFIM, NEIGHBOUR], tmp_path / "plans")
    assert len(failures) == 1 and [p.name for p in (tmp_path / "plans").iterdir()] == ["index.json"]


def test_a_cut_keeps_what_is_inside_and_a_fence_that_crosses():
    city = {"crossings": [{"at": [5, 5], "signals": False}, {"at": [50, 5], "signals": False}], "signals": [[11, 5]], "benches": [[1, 1]], "bollards": [], "lamps": [],
            "barriers": [{"kind": "fence", "line": [[-5, 5], [15, 5]]}, {"kind": "wall", "line": [[20, 20], [30, 30]]}]}
    part = osm.cut(city, (0, 0, 10, 10))
    assert len(part["crossings"]) == 1 and part["signals"] == [] and part["benches"] == [[1, 1]] and [b["kind"] for b in part["barriers"]] == ["fence"]
