"""A small disk cache: one JSON file a key, with the time it was written. It never raises: a file that cannot be read is
a miss, and a folder that cannot be written keeps nothing."""
from __future__ import annotations

import hashlib
import json
import os
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

DAY = 24 * 3600
WEEK = 7 * DAY


@dataclass(frozen=True)
class Cached:
    value: Any
    at: float
    """when it was pulled from the source, in seconds since the epoch"""

    def fresh(self, ttl: float) -> bool:
        return time.time() - self.at < ttl


class Cache:
    def __init__(self, root: Path) -> None:
        self.root = root

    def _path(self, key: str) -> Path:
        return self.root / f"{hashlib.sha1(key.encode()).hexdigest()[:20]}.json"

    def get(self, key: str) -> Cached | None:
        """what is stored under the key, however old; the caller decides if it is fresh enough"""
        try:
            data = json.loads(self._path(key).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None
        if not isinstance(data, dict) or data.get("key") != key or "value" not in data or not isinstance(data.get("at"), (int, float)):
            return None
        return Cached(data["value"], float(data["at"]))

    def put(self, key: str, value: Any) -> Cached:
        """Stores the value and gives it back with its time. Written to a file of its own name first, then moved into place,
        so two writers of one key never share a half-written file."""
        entry = Cached(value, time.time())
        try:
            self.root.mkdir(parents=True, exist_ok=True)
            handle, tmp = tempfile.mkstemp(dir=self.root, suffix=".tmp")
            try:
                with os.fdopen(handle, "w", encoding="utf-8") as file:
                    json.dump({"key": key, "at": entry.at, "value": value}, file, ensure_ascii=False)
                os.replace(tmp, self._path(key))
            except BaseException:
                Path(tmp).unlink(missing_ok=True)
                raise
        except OSError:
            pass  # the answer is still good for this request
        return entry
