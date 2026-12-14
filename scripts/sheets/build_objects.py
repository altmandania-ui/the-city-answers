#!/usr/bin/env python3
"""The things Aya marked on a school's map, as map objects (a kind and a place), read from the frame's vector export.

  python3 scripts/sheets/build_objects.py <source dir> <slug>

Each kind is recognised by the sign the frame's own legend (מקרא) gives it: the same fill and stroke. Nothing is added:
an object here is a mark that is drawn on the map. Writes src/sheets/objects/<slug>.ts.
"""
import json, re, sys, pathlib
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[2]
SVG = 'http://www.w3.org/2000/svg'
W, MAP_Y = 4768, 410
# the legend's signs: (fill, stroke) of the mark -> kind, with the legend's own words for it
SIGNS = {
    ('#2F2C2A', None): ('light', 'רמזור (OSM)'),
    ('white', '#6F675E'): ('bus', 'תחנת אוטובוס'),
    ('#E6EDE8', '#7F9F78'): ('playground', 'גינת משחקים'),
    ('white', '#56657D'): ('kinder', 'גן ילדים'),
    ('white', '#2F2C2A'): ('danger', 'מבנה עם צו מבנה מסוכן'),
    ('#C96A35', 'white'): ('risk', 'נקודת סיכון'),
    ('white', '#8492A6'): ('measure', 'נקודת מדידה לרוחב מדרכה'),
}
NUM = re.compile(r'[MLHVCZ]|-?\d*\.?\d+(?:e-?\d+)?')


def subpaths(d):
    """the points of each subpath of an absolute path (Figma writes absolute commands only)"""
    out, cur, cmd, x, y, buf = [], [], '', 0.0, 0.0, []
    need = {'M': 2, 'L': 2, 'H': 1, 'V': 1, 'C': 6}
    for t in NUM.findall(d):
        if t.isalpha():
            cmd, buf = t, []
            if t == 'M' and cur:
                out.append(cur); cur = []
            continue
        buf.append(float(t))
        if len(buf) == need.get(cmd, 99):
            if cmd == 'H': x = buf[0]
            elif cmd == 'V': y = buf[0]
            else: x, y = buf[-2], buf[-1]
            if cmd == 'C': cur += [(buf[0], buf[1]), (buf[2], buf[3])]
            cur.append((x, y)); buf = []
            if cmd == 'M': cmd = 'L'
    if cur: out.append(cur)
    return out


def bbox(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def main(src, slug):
    src = pathlib.Path(src)
    doc = ET.parse(src / 'map.svg').getroot()
    k = W / float(doc.get('width'))
    named = lambda e: (e.get('id') or '').encode('latin-1', 'replace').decode('utf-8', 'replace')
    mp = next(e for e in doc.iter('{%s}g' % SVG) if named(e) == 'מפה')
    by = {named(L): L for L in mp}
    P = lambda x, y: [round(x * k, 1), round(y * k + MAP_Y, 1)]
    objs, seen = [], set()

    def add(kind, b, extra=None):
        at = P((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)
        key = (kind, round(at[0] / 6), round(at[1] / 6))
        if key in seen: return
        seen.add(key)
        objs.append({'kind': kind, 'at': at, 'r': round(max(b[2] - b[0], b[3] - b[1]) * k / 2, 1), **(extra or {})})

    for name in ('סימונים', 'מסלולים'):
        for e in by[name].iter('{%s}path' % SVG):
            sig = (e.get('fill'), e.get('stroke'))
            if sig in SIGNS and e.get('d'):
                pts = [p for s in subpaths(e.get('d')) for p in s]
                b = bbox(pts)
                if max(b[2] - b[0], b[3] - b[1]) < 60:  # a sign, not an area
                    add(SIGNS[sig][0], b)
    # crossings: one group of short bars (#2F2C2A, a little see-through), a handful of bars to a crossing
    for g in by['סימונים'].iter('{%s}g' % SVG):
        kids = list(g)
        if g.get('opacity') == '0.8' and len(kids) == 2 and kids[1].get('stroke') == '#2F2C2A':
            bars = [bbox(sp) for sp in subpaths(kids[1].get('d'))]
            groups = []
            for bb in bars:
                c = ((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2)
                gr = next((q for q in groups if any(abs((o[0] + o[2]) / 2 - c[0]) < 9 and abs((o[1] + o[3]) / 2 - c[1]) < 9 for o in q)), None)
                if gr: gr.append(bb)
                else: groups.append([bb])
            for q in groups:
                add('crossing', (min(o[0] for o in q), min(o[1] for o in q), max(o[2] for o in q), max(o[3] for o in q)), {'bars': len(q)})
    # construction sites: the light red plots with the red line (#F7D9D2, #C4473A), each with its outline
    for g in by['קרקע'].iter('{%s}g' % SVG):
        kids = list(g)
        if len(kids) == 2 and kids[0].get('fill') == '#F7D9D2':
            pts = [p for s in subpaths(kids[0].get('d')) for p in s]
            add('site', bbox(pts), {'shape': [P(*p) for p in subpaths(kids[0].get('d'))[0]]})
    counts = {}
    for o in objs: counts[o['kind']] = counts.get(o['kind'], 0) + 1
    print(slug, counts)
    names = {v[0]: v[1] for v in SIGNS.values()} | {'crossing': 'מעבר חצייה (OSM)', 'site': 'אתר בנייה רשום'}
    dst = ROOT / 'src' / 'sheets' / 'objects' / f'{slug}.ts'
    dst.parent.mkdir(parents=True, exist_ok=True)
    var = re.sub(r'-(.)', lambda m: m.group(1).upper(), slug) + 'Objects'
    dst.write_text("// Written by scripts/sheets/build_objects.py from the marks on Aya's map. Do not edit by hand.\nimport type { MapObject } from '../schoolTypes'\n\n"
                   f"export const {var}: {{ names: Record<string, string>; list: MapObject[] }} = " + json.dumps({'names': names, 'list': objs}, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    main(*sys.argv[1:3])
