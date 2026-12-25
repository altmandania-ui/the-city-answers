"""A stand-in for the city's GIS and Overpass, replaying the recorded fixtures. No test touches the network."""
from __future__ import annotations

import json
import re
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app import osm
from app.cache import Cache
from app.main import app

FIXTURES = Path(__file__).parent / "fixtures"
NOFIM = "31468"
# what the real layers also hold, and must never be asked for: added to every reply here, to prove it is dropped
PRIVATE = {"shem_menahel": "פלונית אלמונית", "telefon": "03-0000000", "shem_machzik_rashi": "פלוני אלמוני", "ms_mezahe_machzik_rashi": "000000000",
           "baalei_heter": "פלוני", "shem_ganenet": "אלמונית"}


class Sources:
    """answers like the two sources do, and keeps every request it was sent"""

    def __init__(self) -> None:
        self.schools = json.loads((FIXTURES / "schools.json").read_text(encoding="utf-8"))
        recorded = json.loads((FIXTURES / "nofim.json").read_text(encoding="utf-8"))
        self.layers: dict[str, list[dict[str, Any]]] = recorded["layers"] | {"461": self.schools}
        self.osm: list[dict[str, Any]] = recorded["osm"]
        self.requests: list[httpx.Request] = []
        self.osm_up = True
        self.down_layers: set[str] = set()
        self.osm_reply: Any = ...  # set to anything to have Overpass answer HTTP 200 with that body
        self.layer_reply: dict[str, Any] = {}  # layer -> the body the city answers with, HTTP 200

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if request.url.host == "gisn.tel-aviv.gov.il":
            layer = re.search(r"/MapServer/(\d+)/query", request.url.path).group(1)
            if layer in self.down_layers:
                return httpx.Response(500, text="down")
            if layer in self.layer_reply:
                return httpx.Response(200, json=self.layer_reply[layer])
            features = [{"attributes": f["attributes"] | PRIVATE, "geometry": f["geometry"]} for f in self.layers.get(layer, [])]
            return httpx.Response(200, json={"features": features})
        if "overpass" in request.url.host:
            if self.osm_reply is not ...:
                return httpx.Response(200, json=self.osm_reply)
            return httpx.Response(200, json={"elements": self.osm}) if self.osm_up else httpx.Response(504, text="busy")
        return httpx.Response(404)

    def count(self, layer: str) -> int:
        return sum(1 for r in self.requests if f"/MapServer/{layer}/" in r.url.path)

    def overpass_count(self) -> int:
        return sum(1 for r in self.requests if "overpass" in r.url.host)

    def gis_requests(self) -> list[tuple[int, dict[str, str]]]:
        return [(int(re.search(r"/MapServer/(\d+)/", r.url.path).group(1)), dict(r.url.params)) for r in self.requests if r.url.host == "gisn.tel-aviv.gov.il"]


@pytest.fixture
def sources() -> Sources:
    return Sources()


@pytest.fixture
def api(sources: Sources, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    """the real app, with the stand-in sources and an empty cache"""
    monkeypatch.setattr(osm, "RETRY_WAIT", 0)
    monkeypatch.setattr(osm, "HEDGE", 0.05)
    with TestClient(app) as client:
        app.state.client = httpx.AsyncClient(transport=httpx.MockTransport(sources))
        app.state.cache = Cache(tmp_path)
        yield client
