"""What every request to a source shares: the HTTP client, the cache, and good manners towards the sources.
  - one fetch a key at a time: callers who ask for the same thing while it is being pulled wait for that one pull;
  - at most 8 requests to the city and 2 to Overpass at once, over the whole app;
  - a source that just failed for a key is not asked again for 90 seconds."""
from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable
from typing import Any, TypeVar

import httpx

from .cache import Cache

CITY_AT_ONCE = 8
OVERPASS_AT_ONCE = 2
FAILURE_MEMORY = 90  # seconds
T = TypeVar("T")


class Hub:
    def __init__(self, client: httpx.AsyncClient, cache: Cache) -> None:
        self.client = client
        self.cache = cache
        self.city = asyncio.Semaphore(CITY_AT_ONCE)
        self.overpass = asyncio.Semaphore(OVERPASS_AT_ONCE)
        self.asked = 0
        """how many requests went out to the sources"""
        self.grounds: dict[str, tuple[float, Any]] = {}
        """school -> (when, what the thinking stands on), the last few schools asked about"""
        self._flying: dict[str, asyncio.Task[Any]] = {}
        self._failed: dict[str, float] = {}

    async def once(self, key: str, pull: Callable[[], Awaitable[T]]) -> T:
        """runs `pull` for the key, or joins the run that is already under way"""
        task = self._flying.get(key)
        if task is None:
            task = asyncio.ensure_future(pull())
            self._flying[key] = task
            task.add_done_callback(lambda _: self._flying.pop(key, None))
        return await asyncio.shield(task)

    def failed_lately(self, key: str) -> bool:
        at = self._failed.get(key)
        if at is not None and time.monotonic() - at >= FAILURE_MEMORY:
            del self._failed[key]
            return False
        return at is not None

    def remember_failure(self, key: str) -> None:
        self._failed[key] = time.monotonic()
