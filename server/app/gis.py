"""The city's GIS (ArcGIS REST, Israel TM grid EPSG:2039). Every query goes through `query_params`, which refuses any field
outside the whitelist: several of these layers also hold people's names, phones and id numbers, and they are never asked for."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import httpx

from .cache import DAY, WEEK, Cached
from .hub import Hub

BASE = "https://gisn.tel-aviv.gov.il/arcgis/rest/services/IView2/MapServer"
TIMEOUT = httpx.Timeout(20, connect=6)

SCHOOLS, BUILDINGS, BLOCKS, STREETS, SITES, BUSINESSES, TREES, GREEN, PLAYGROUNDS, KINDERGARTENS, LAMPS, CANOPIES = 461, 513, 626, 387, 499, 925, 628, 551, 696, 460, 997, 574
# what stands on the pavements (app/street.py)
POLES, HYDRANTS, STOPS, BIKES, RECYCLING, BOARDS, SIGNALS, TOILETS, WATER, SCULPTURES, MONUMENTS = 543, 673, 956, 835, 787, 841, 547, 662, 994, 606, 436
MOTOS, SCOOTERS, FITNESS, CATS, NESTS, SHELTERS, PHONES, NUMBERS, BIKEWAYS = 951, 860, 834, 800, 685, 592, 916, 527, 577
PLOTS = 837  # every plot of land and what it is for (app/lots.py)
ASSIGNED, LOADING = 987, 450  # the addresses the city assigns to each elementary school; the marked loading bays
BIG_CANOPY_M2 = 200  # a big, old tree or a group of them (the site's own rule, src/web/assets.ts)

# the only fields that may ever be requested, layer by layer
FIELDS: dict[int, tuple[str, ...]] = {
    SCHOOLS: ("k_mosad", "shem_mosad", "shem_rechov", "ms_bait", "t_shlav_chinuch", "t_sug_chinuch"),
    BUILDINGS: ("ms_komot", "gova_simplex_2019", "t_sug_mivne"),
    BLOCKS: ("ms_mivnan_short",),
    STREETS: ("t_rechov", "speed"),
    SITES: ("matzav_bniya", "status_pikuach", "ktovet"),
    BUSINESSES: ("shimush", "shem_rechov", "ms_bayit"),
    TREES: ("tree_name",),
    GREEN: ("shem_gan", "sug_gan", "ms_area"),
    PLAYGROUNDS: ("shem_atar", "shem_sug_atar", "num_mitkanim"),
    KINDERGARTENS: ("shem_mosad",),
    LAMPS: ("t_sug",),
    ASSIGNED: ("idmamlachti", "iddati", "idaravi"),  # codes of schools at a point; the address itself is never asked for
    LOADING: ("traffic_sign_code",),
    POLES: ("t_sug", "ms_panasim"),
    HYDRANTS: ("t_status",),
    STOPS: ("stop_name",),
    BIKES: ("Shem_tachana",),
    RECYCLING: ("t_sug", "ms_mechalim"),
    BOARDS: ("mikum",),
    SIGNALS: ("sw_pail",),
    TOILETS: ("t_peilut",),
    WATER: ("TYPE",),
    SCULPTURES: ("shem_pesel",),
    MONUMENTS: ("Name",),
    MOTOS: ("ms_mekomot",),
    SCOOTERS: ("cell_size",),
    FITNESS: ("ms_shefa",),
    CATS: ("type_code",),
    NESTS: ("n_hood",),
    SHELTERS: ("t_sug",),  # the layer also holds the keepers' names and phones
    PHONES: ("address",),
    NUMBERS: ("ms_bayit", "t_rechov"),
    BIKEWAYS: ("width", "direction", "bitzua", "miflas"),
    PLOTS: ("t_yeud_rashi", "t_yeud_karka"),
    CANOPIES: ("Shape_Area",),  # the layer holds shapes only; the area is asked for so the city can do the filtering
}
# Layers that are not asked for whole. The canopies of one frame are about 1,900 shapes and 8 MB; the big ones, with their
# outlines thinned to 2 m, are about 90 shapes and 50 KB.
WHERE: dict[int, str] = {CANOPIES: f"Shape_Area>={BIG_CANOPY_M2}"}
THINNED: dict[int, dict[str, str]] = {PLOTS: {"maxAllowableOffset": "0.15", "geometryPrecision": "2"}, CANOPIES: {"maxAllowableOffset": "2", "geometryPrecision": "1"}}
# the same layer asked for another way: the tree crowns that are drawn in the walk are smaller ones too
VARIANTS: dict[str, tuple[str, dict[str, str]]] = {"crowns": ("Shape_Area>=12", {"maxAllowableOffset": "1.5", "geometryPrecision": "1"})}
LAYER_NAMES: dict[int, str] = {
    SCHOOLS: "בתי ספר", BUILDINGS: "מבנים", BLOCKS: "מבננים", STREETS: "רחובות ומהירות מותרת", SITES: "אתרי בנייה", BUSINESSES: "עסקים",
    TREES: "עצים", GREEN: "שטחים ירוקים", PLAYGROUNDS: "מגרשי משחקים", KINDERGARTENS: "גני ילדים", LAMPS: "עמודי תאורה", CANOPIES: "חופות עצים",
    ASSIGNED: "שייכות לבתי ספר יסודיים", LOADING: "קווי פריקה וטעינה",
}

Envelope = tuple[int, int, int, int]
"""west, south, east, north, in whole grid metres"""
Feature = dict[str, Any]
"""{"a": the whitelisted attributes, "g": the geometry as ArcGIS gives it}"""


class GisError(RuntimeError):
    pass


@dataclass(frozen=True)
class Layer:
    features: list[Feature]
    at: float | None
    """when the data was pulled; None when nothing could be had"""
    ok: bool


def query_params(layer: int, envelope: Envelope | None, offset: int = 0, school: str | None = None, variant: str | None = None) -> dict[str, str]:
    """The query of one page of a layer. The only place a request to the city is put together."""
    fields = FIELDS[layer]
    where, thinned = VARIANTS[variant] if variant else (WHERE.get(layer, "1=1"), THINNED.get(layer, {}))
    params = {"where": where, "outFields": ",".join(fields), "returnGeometry": "true", "outSR": "2039", "resultOffset": str(offset), "f": "json"}
    params |= thinned
    if school is not None:
        if layer != ASSIGNED or not (school.isascii() and school.isdigit()):
            raise GisError("only the assigned addresses are asked for by school, and by its code")
        params["where"] = " OR ".join(f"{f} LIKE '%{school}%'" for f in FIELDS[ASSIGNED])
    if envelope:
        params |= {"geometry": ",".join(map(str, envelope)), "geometryType": "esriGeometryEnvelope", "inSR": "2039", "spatialRel": "esriSpatialRelIntersects"}
    assert_allowed(layer, params["outFields"])
    return params


def assert_allowed(layer: int, out_fields: str) -> None:
    asked = [f.strip() for f in out_fields.split(",")]
    extra = [f for f in asked if f not in FIELDS.get(layer, ())]
    if extra or not asked:
        raise GisError(f"layer {layer}: fields outside the whitelist: {extra}")


def _strip(layer: int, feature: dict[str, Any]) -> Feature:
    """keeps the whitelisted attributes only, whatever the server sent"""
    attributes = feature.get("attributes")
    attributes = attributes if isinstance(attributes, dict) else {}
    return {"a": {f: attributes.get(f) for f in FIELDS[layer]}, "g": feature.get("geometry")}


def _page(layer: int, data: Any) -> tuple[list[Feature], bool]:
    """The features of one reply and whether more follow. A reply that is not a feature list (an error, an empty object,
    a bare list, null) is a failure, never an empty layer."""
    if not isinstance(data, dict) or "error" in data or not isinstance(data.get("features"), list):
        raise GisError(f"layer {layer}: not a feature list: {str(data)[:120]}")
    page = [f for f in data["features"] if isinstance(f, dict)]
    return [_strip(layer, f) for f in page if isinstance(f.get("geometry"), dict)], bool(data.get("exceededTransferLimit")) and bool(page)


async def _pull(hub: Hub, layer: int, envelope: Envelope | None, school: str | None = None, variant: str | None = None) -> list[Feature]:
    out: list[Feature] = []
    offset = 0
    while True:
        async with hub.city:
            hub.asked += 1
            reply = await hub.client.get(f"{BASE}/{layer}/query", params=query_params(layer, envelope, offset, school, variant), timeout=TIMEOUT)
        reply.raise_for_status()
        data = reply.json()
        page, more = _page(layer, data)
        out += page
        offset += len(data["features"])
        if not more:
            return out


def _held(hub: Hub, key: str) -> Cached | None:
    """the cached copy, if it has the shape of a layer"""
    held = hub.cache.get(key)
    return held if held and isinstance(held.value, list) and all(isinstance(f, dict) and "a" in f and "g" in f for f in held.value) else None


async def fetch_layer(hub: Hub, layer: int, envelope: Envelope | None = None, school: str | None = None, variant: str | None = None) -> Layer:
    """A layer inside an envelope, from the cache when it is fresh. When the city does not answer, the old copy is served; with
    no copy at all the layer comes back empty and not ok. It never raises."""
    key = f"gis:{layer}:{','.join(map(str, envelope)) if envelope else 'all'}" + (f":{school}" if school else "") + (f":{variant}" if variant else "")

    async def pull() -> Layer:
        held = _held(hub, key)
        if held and held.fresh(DAY if layer == SCHOOLS else WEEK):
            return Layer(held.value, held.at, True)
        if not hub.failed_lately(key):
            try:
                entry = hub.cache.put(key, await _pull(hub, layer, envelope, school, variant))
                return Layer(entry.value, entry.at, True)
            except (httpx.HTTPError, GisError, ValueError, KeyError, TypeError):
                hub.remember_failure(key)
        return Layer(held.value, held.at, True) if held else Layer([], None, False)

    return await hub.once(key, pull)
