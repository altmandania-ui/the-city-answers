"""The privacy rule: only whitelisted fields are ever asked for, kept, or returned."""
import json
from pathlib import Path

import pytest

from app import gis
from tests.conftest import NOFIM, PRIVATE

FORBIDDEN = ("menahel", "machzik", "ganenet", "telefon", "baalei")
ALLOWED = {
    461: {"k_mosad", "shem_mosad", "shem_rechov", "ms_bait", "t_shlav_chinuch", "t_sug_chinuch"},
    513: {"ms_komot", "gova_simplex_2019"},
    626: {"ms_mivnan_short"},
    387: {"t_rechov", "speed"},
    499: {"matzav_bniya", "status_pikuach", "ktovet"},
    925: {"shimush", "shem_rechov", "ms_bayit"},
    628: {"tree_name"},
    551: {"shem_gan", "sug_gan", "ms_area"},
    696: {"shem_atar", "shem_sug_atar", "num_mitkanim"},
    460: {"shem_mosad"},
    997: {"t_sug"},
    574: {"Shape_Area"},
}


def test_the_whitelist_is_the_agreed_one():
    assert {layer: set(fields) for layer, fields in gis.FIELDS.items()} == ALLOWED
    assert not [f for fields in gis.FIELDS.values() for f in fields if any(word in f for word in FORBIDDEN)]


@pytest.mark.parametrize("layer", sorted(ALLOWED))
def test_a_query_asks_only_for_whitelisted_fields(layer):
    asked = gis.query_params(layer, (0, 0, 10, 10))["outFields"].split(",")
    assert asked and set(asked) <= ALLOWED[layer] and "*" not in asked


@pytest.mark.parametrize("fields", ["*", "shimush,shem_machzik_rashi", "ms_mezahe_machzik_rashi", ""])
def test_a_field_outside_the_whitelist_is_refused(fields):
    with pytest.raises(gis.GisError):
        gis.assert_allowed(925, fields)


def test_every_request_of_a_real_plan_stays_inside_the_whitelist(api, sources):
    assert api.get(f"/api/schools/{NOFIM}/plan").status_code == 200
    sent = sources.gis_requests()
    assert {layer for layer, _ in sent} == set(ALLOWED)
    for layer, params in sent:
        asked = params["outFields"].split(",")
        assert set(asked) <= ALLOWED[layer] and "*" not in params["outFields"], (layer, params["outFields"])
        assert params["where"] == ("Shape_Area>=200" if layer == 574 else "1=1")


def _strings(node):
    if isinstance(node, dict):
        for key, value in node.items():
            yield str(key)
            yield from _strings(value)
    elif isinstance(node, list):
        for value in node:
            yield from _strings(value)
    elif isinstance(node, str):
        yield node


def test_nothing_private_reaches_the_plan_or_the_cache(api, tmp_path: Path):
    """the stand-in server sends a principal's name, a phone and a holder's id with every feature, asked for or not"""
    plan = api.get(f"/api/schools/{NOFIM}/plan").json()
    listing = api.get("/api/schools").json()
    cached = [json.loads(p.read_text(encoding="utf-8")) for p in tmp_path.glob("*.json")]
    assert cached
    for document in (plan, listing, *cached):
        for text in _strings(document):
            assert not any(word in text.lower() for word in FORBIDDEN), text
            assert not any(secret in text for secret in PRIVATE.values()), text
