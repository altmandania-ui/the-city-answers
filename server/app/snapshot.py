"""Writes plans as static files, so a static copy of the site (or the server, with PLANS_DIR) can work without the sources.

    uv run python -m app.snapshot 31468 30528 --out ../public/plans
    uv run python -m app.snapshot --all --out ../public/plans

    uv run python -m app.snapshot --all --streets --out ../public/streets

writes <id>.json for each school (the same body as GET /api/schools/<id>/plan) and index.json (the same as GET /api/schools).

It is polite and can be stopped and run again: one school at a time, a pause after every school that was pulled from the
sources, and a file that is already there, whole and young is skipped. A plan that came out with a source missing (osm or a
city layer) never replaces a whole file, and is listed at the end as a failure. The exit code is 0 only when every school has
a whole plan.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import tempfile
import time
from pathlib import Path

import httpx
from pydantic import ValidationError

from .cache import DAY, Cache
from .geometry import Frame
from .hub import Hub
from .main import CACHE_DIR
from .models import Plan, SchoolList
from .osm import fill_cache
from .plan import plan_for
from .schools import load_schools, search
from .street import street_for

PAUSE = 5.0  # seconds between schools that were pulled from the sources
FRESH_DAYS = 30
MANY = 10  # from this many schools on, OpenStreetMap is asked once for all of them


def whole(plan: Plan) -> bool:
    """no source failed ("lamps" is not a failure: the city simply has no lamp posts there)"""
    return not any(key == "osm" or key.startswith("city:") for key in plan.missing)


def saved(path: Path, max_age_days: float) -> Plan | None:
    """the plan in the file, if it is there, young enough, reads as a plan and is whole"""
    try:
        if time.time() - path.stat().st_mtime > max_age_days * DAY:
            return None
        plan = Plan.model_validate(json.loads(path.read_text(encoding="utf-8")))
    except (OSError, ValueError, ValidationError):
        return None
    return plan if whole(plan) else None


def write(path: Path, text: str) -> None:
    handle, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    with os.fdopen(handle, "w", encoding="utf-8") as file:
        file.write(text)
    os.chmod(tmp, 0o644)
    os.replace(tmp, path)


async def snapshot(ids: list[str] | None, out: Path, pause: float = PAUSE, fresh_days: float = FRESH_DAYS, hub: Hub | None = None) -> list[str]:
    """Saves the plans of the given schools (None: all of them). Returns the failures, one line each."""
    out.mkdir(parents=True, exist_ok=True)
    async with httpx.AsyncClient(headers={"User-Agent": "school-walk-planner/0.1"}) as client:
        hub = hub or Hub(client, Cache(CACHE_DIR))
        records = await load_schools(hub)
        if records is None:
            return ["the city's schools list could not be loaded"]
        write(out / "index.json", SchoolList(schools=[r.school for r in search(records, None)]).model_dump_json())
        by_id = {r.school.id: r for r in records}
        failures: list[str] = []
        todo = ids if ids is not None else [r.school.id for r in search(records, None)]
        waiting = [by_id[sid] for sid in todo if sid in by_id and not saved(out / f"{sid}.json", fresh_days)]
        if len(waiting) > MANY and not await fill_cache(hub, [Frame(r.east, r.north).envelope for r in waiting]):
            return ["OpenStreetMap did not answer for the whole city; nothing was changed, run this again later"]
        for n, sid in enumerate(todo, 1):
            path = out / f"{sid}.json"
            if sid not in by_id:
                failures.append(f"{sid}: not in the city's list")
                continue
            if saved(path, fresh_days):
                print(f"[{n}/{len(todo)}] {sid} {by_id[sid].school.name}: already saved, skipped")
                continue
            start, asked = time.perf_counter(), hub.asked
            plan = await plan_for(by_id[sid], records, hub)
            took = time.perf_counter() - start
            if whole(plan):
                text = plan.model_dump_json(exclude_none=False)
                write(path, text)
                print(f"[{n}/{len(todo)}] {sid} {plan.school.name}: {len(text.encode()) / 1024:.0f} KB, {took:.1f} s")
            else:
                kept = "the saved file was kept" if saved(path, float("inf")) else "nothing saved"
                failures.append(f"{sid} {plan.school.name}: missing {', '.join(plan.missing)}; {kept}")
                print(f"[{n}/{len(todo)}] {failures[-1]}")
            if hub.asked > asked and n < len(todo):  # something was pulled from the sources, not from the cache: let them breathe
                await asyncio.sleep(pause)
    return failures


async def streets(ids: list[str] | None, out: Path, pause: float = PAUSE, hub: Hub | None = None) -> list[str]:
    """Saves what stands in the streets of the given schools, for the walk. Only a street with every layer is saved, so a file is
    always whole; one that is there is skipped. Parked cars are not part of a street and are never written here."""
    out.mkdir(parents=True, exist_ok=True)
    async with httpx.AsyncClient(headers={"User-Agent": "school-walk-planner/0.1"}) as client:
        hub = hub or Hub(client, Cache(CACHE_DIR))
        records = await load_schools(hub)
        if records is None:
            return ["the city's schools list could not be loaded"]
        by_id = {r.school.id: r for r in records}
        failures: list[str] = []
        todo = ids if ids is not None else [r.school.id for r in search(records, None)]
        for n, sid in enumerate(todo, 1):
            path = out / f"{sid}.json"
            if sid not in by_id:
                failures.append(f"{sid}: not in the city's list")
                continue
            if path.exists():
                continue
            asked = hub.asked
            street = await street_for(Frame(by_id[sid].east, by_id[sid].north), hub, sid)
            if street.missing:
                failures.append(f"{sid}: missing {', '.join(street.missing)}")
            else:
                write(path, street.model_dump_json())
            print(f"[{n}/{len(todo)}] {sid} {'saved' if not street.missing else failures[-1]}", flush=True)
            if hub.asked > asked and n < len(todo):
                await asyncio.sleep(pause)
    return failures


def main() -> None:
    parser = argparse.ArgumentParser(description="Writes plans as static files.")
    parser.add_argument("ids", nargs="*", help="k_mosad of each school")
    parser.add_argument("--all", action="store_true", help="every school of the city's list")
    parser.add_argument("--streets", action="store_true", help="the streets for the walk, instead of the plans")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--fresh-days", type=float, default=FRESH_DAYS, help="a saved whole plan younger than this is skipped (default 30)")
    args = parser.parse_args()
    if bool(args.ids) == args.all:
        parser.error("give school ids, or --all")
    failures = asyncio.run(streets(None if args.all else args.ids, args.out)) if args.streets else asyncio.run(snapshot(None if args.all else args.ids, args.out, fresh_days=args.fresh_days))
    if failures:
        print(f"\n{len(failures)} failed:")
        print("\n".join(f"  {line}" for line in failures))
    raise SystemExit(1 if failures else 0)


if __name__ == "__main__":
    main()
