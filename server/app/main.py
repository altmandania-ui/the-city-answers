"""The API: the schools list, and a school's plan.

Settings, all optional, from the environment:
  PLANS_DIR            a folder of saved plans (written by app.snapshot). A saved plan younger than PLANS_MAX_AGE_DAYS is served
                       as it is, without asking the sources; so is the saved schools list (index.json).
  PLANS_MAX_AGE_DAYS   default 90
  ALLOWED_ORIGINS      more origins that may call the API, separated by commas, on top of the built-in ones
"""
from __future__ import annotations

import json
import os
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from pydantic import ValidationError

from .cache import DAY, Cache
from .hub import Hub
from .models import Health, Plan, SchoolList
from .plan import plan_for
from .schools import SchoolRecord, load_schools, search

CACHE_DIR = Path(__file__).resolve().parents[1] / ".cache"
ORIGINS = ["http://localhost:5181", "http://localhost:5173", "http://127.0.0.1:5181", "https://altmandania-ui.github.io"]


def origins() -> list[str]:
    more = [o.strip().rstrip("/") for o in os.environ.get("ALLOWED_ORIGINS", "").split(",")]
    return list(dict.fromkeys([*ORIGINS, *(o for o in more if o)]))


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with httpx.AsyncClient(headers={"User-Agent": "school-walk-planner/0.1"}) as client:
        app.state.client = client
        app.state.cache = Cache(CACHE_DIR)
        app.state.hub = None
        yield


app = FastAPI(title="school walk planner", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(CORSMiddleware, allow_origins=origins(), allow_methods=["GET"], allow_headers=["*"])


def _hub(request: Request) -> Hub:
    """the one hub of the app; a new one when the client or the cache was replaced (tests do that)"""
    state = request.app.state
    hub = getattr(state, "hub", None)
    if hub is None or hub.client is not state.client or hub.cache is not state.cache:
        hub = state.hub = Hub(state.client, state.cache)
    return hub


def saved_plan(school_id: str) -> Plan | None:
    """the plan saved for this school in PLANS_DIR, when there is one, it is young enough and it reads as a plan"""
    folder = os.environ.get("PLANS_DIR")
    if not folder or not school_id.isdigit():
        return None
    path = Path(folder) / f"{school_id}.json"
    try:
        if time.time() - path.stat().st_mtime > float(os.environ.get("PLANS_MAX_AGE_DAYS", "90")) * DAY:
            return None
        return Plan.model_validate(json.loads(path.read_text(encoding="utf-8")))
    except (OSError, ValueError, ValidationError):
        return None


async def _schools(request: Request) -> list[SchoolRecord]:
    records = await load_schools(_hub(request))
    if records is None:
        raise HTTPException(503, "רשימת בתי הספר של העירייה לא נטענה")
    return records


@app.get("/api/health")
async def health() -> Health:
    return Health(ok=True)


@app.get("/api/schools")
async def schools(request: Request, q: str | None = None) -> SchoolList:
    return SchoolList(schools=[r.school for r in search(await _schools(request), q)])


@app.get("/api/schools/{school_id}/plan")
async def plan(request: Request, school_id: str) -> Plan:
    saved = saved_plan(school_id)
    if saved:
        return saved
    records = await _schools(request)
    record = next((r for r in records if r.school.id == school_id), None)
    if record is None:
        raise HTTPException(404, "אין בית ספר כזה ברשימת העירייה")
    return await plan_for(record, records, _hub(request))
