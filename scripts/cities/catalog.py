"""Writes the catalog of server/app/catalog.py to src/city/catalog.json. Run from the repository: python3 scripts/cities/catalog.py"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "server"))
from app.catalog import CATALOG  # noqa: E402

rows = [dict(item=i.item, name=i.name, img=i.img, layers=[*i.layers, *(layer for layer, _ in i.proposed)], need=list(i.need), code=i.code, today=i.today, sentence=i.sentence) for i in CATALOG]
(ROOT / "src/city/catalog.json").write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n]\n", encoding="utf-8")
