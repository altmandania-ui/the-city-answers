"""Prints "id east north" for the given schools, from the city's list. Run inside server/ (uv run python ../scripts/parking/schools.py ...)."""
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "server"))
import httpx

from app.cache import Cache
from app.hub import Hub
from app.main import CACHE_DIR
from app.schools import load_schools


async def main() -> None:
    async with httpx.AsyncClient() as client:
        for r in await load_schools(Hub(client, Cache(CACHE_DIR))) or []:
            if not sys.argv[1:] or r.school.id in sys.argv[1:]:
                print(r.school.id, r.east, r.north)


asyncio.run(main())
