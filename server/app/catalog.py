"""Every catalog item: its number, name, drawing, layers, and the kind of place it needs.
Items 1–12 and the board's items (104–111) are read from catalog.json, which tools/dump_catalog.ts writes out of the site's own
code (src/web/places.ts), so the site stays the one source. The four new items are the designers' Figma sheets, copied as written."""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Item:
    item: int
    name: str
    img: str
    """relative to the site's public/"""
    layers: tuple[str, ...]
    """stated: by the board's square, or on the item's sheet"""
    proposed: tuple[tuple[str, str], ...]
    """(layer, why): proposed by the layer's definition"""
    need: tuple[str, ...]
    code: str | None = None
    today: str | None = None
    sentence: str | None = None


NEW_ITEMS = (
    Item(207, "העמוד שמתופף בחזרה", "catalog/a7.svg", ("orientation", "play", "community", "voice"), (("sound", "צליל ממגע בלבד"),), ("lamp",), "א7",
         "עמוד תאורה אפור, ועוד אחד",
         "בגובה של ילד, על כל עמוד תאורה, יש טבעת מתכת מחוררת שנראית כמו תוף. הקשה עליה מחזירה צליל. מתחילים קצב, והעמוד משלים אותו. שני ילדים על שני עמודים מנגנים כמו להקה"),
    Item(208, "העמודונים שעונים לטפיחה", "catalog/a8.svg", ("safety", "play", "community", "voice"), (), ("bollards",), "א8",
         "עמודונים נגד חניה, בשורה",
         "לראש של כל עמודון יש כובע אור עגול, בגובה היד של ילד, שנראה כמו כפתור. טופחים עליו, והשורה כולה הופכת למשחק: אור שבורח, אור שקופץ, או קו סיום למרוץ"),
    Item(209, "הספסל שזוכר", "catalog/a9g.svg", ("orientation", "play", "community"), (), ("bench",), "א9ג",
         "ספסל עץ רגיל, צבוע כהה",
         "ספסל רגיל, צבוע בצבע שמגיב לחום. כל מקום שנגעו בו, ישבו עליו או טיפסו עליו, מתבהר לכמה דקות ואז נעלם. כף יד, ישבן, נעל, פרצוף שמצויר באצבע. הספסל מראה מי היה כאן לפני רגע"),
    Item(214, "הפרחים על הגדרות", "catalog/a14b.svg", ("community", "voice", "time"), (), ("fence",), "א14ב",
         "גדרות לאורך הדרך",
         "על הגדרות לאורך הדרך מפוזרים פרחי מתכת קטנים וסגורים. כשילד שהולך ברגל עובר לידם, פרח אחד נפתח בשבילו. בשער הוא רואה כמה הליכות כבר אסף, ואחרי 10, 20, 50 ו־100 הליכות מחכה לו הפתעה"),
)


def _from_site() -> list[Item]:
    rows = json.loads((Path(__file__).parent / "catalog.json").read_text(encoding="utf-8"))
    return [Item(r["item"], r["name"], r["img"], tuple(r["layers"]), tuple((p["layer"], p["why"]) for p in r["proposedLayers"]), tuple(r["need"])) for r in rows]


CATALOG: tuple[Item, ...] = tuple(sorted([*_from_site(), *NEW_ITEMS], key=lambda i: i.item))
