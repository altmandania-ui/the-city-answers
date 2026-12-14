# Builds one analysis sheet for the site from its Figma frame (file "פרויקט גמר", Page 1, Aya's neighbourhood analyses).
#
#   python3 scripts/sheets/build.py <source dir> <slug>
#
# The source dir holds what was read from the frame:
#   parts.json   every child of the frame except the map, exported as SVG with live text, with its place in the frame
#   map.png      the frame's "מפה" child (ground, buildings, routes), as a picture
#   photo-N.png  the aerial photos, right to left as on the sheet (א, ב, ג)
# It writes public/sheets/<slug>/: map.webp, photo-N.webp, marks.svg (everything drawn over the map, text kept as text),
# legend.svg and walk-legend.svg (the two legend boxes, cut out so they can be read at screen size).
# The title, the data panel and the footnote are not drawn from here: the page sets them as text (src/sheets/sheetsData.ts).
# Nothing is redrawn or reworded: every shape and every string is the frame's own.
import json, re, subprocess, sys, pathlib
import xml.etree.ElementTree as ET

SVG = 'http://www.w3.org/2000/svg'
ET.register_namespace('', SVG)
ET.register_namespace('xlink', 'http://www.w3.org/1999/xlink')
HEB = re.compile('[֐-׿]')
NUM = re.compile(r'-?\d*\.?\d+(?:e-?\d+)?')


def tag(e):
    return e.tag.split('}')[-1]


def path_box(d):
    xs, ys, x, y = [], [], 0.0, 0.0
    for cmd, args in re.findall(r'([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)', d):
        n = [float(v) for v in NUM.findall(args)]
        if cmd == 'H':
            for v in n: x = v; xs.append(x); ys.append(y)
        elif cmd == 'V':
            for v in n: y = v; xs.append(x); ys.append(y)
        elif cmd == 'h':
            for v in n: x += v; xs.append(x); ys.append(y)
        elif cmd == 'v':
            for v in n: y += v; xs.append(x); ys.append(y)
        elif cmd == 'A':
            for i in range(0, len(n) - 6, 7): x, y = n[i + 5], n[i + 6]; xs.append(x); ys.append(y)
        elif cmd in 'MLCSQT':
            for i in range(0, len(n) - 1, 2): x, y = n[i], n[i + 1]; xs.append(x); ys.append(y)
        elif cmd in 'mlcsqt':
            step = {'m': 2, 'l': 2, 't': 2, 'q': 4, 's': 4, 'c': 6}[cmd]
            for i in range(0, len(n) - step + 1, step):
                for j in range(0, step, 2): xs.append(x + n[i + j]); ys.append(y + n[i + j + 1])
                x, y = x + n[i + step - 2], y + n[i + step - 1]
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def box(e):
    """the element's box in its own svg's units (transforms are ignored: only rotated street names have one, and they sit on the map)"""
    t, a = tag(e), e.attrib
    f = lambda k, d=0.0: float(a.get(k, d))
    if t == 'path': return path_box(a.get('d', ''))
    if t in ('rect', 'image'): return (f('x'), f('y'), f('x') + f('width'), f('y') + f('height'))
    if t == 'circle': return (f('cx') - f('r'), f('cy') - f('r'), f('cx') + f('r'), f('cy') + f('r'))
    if t == 'ellipse': return (f('cx') - f('rx'), f('cy') - f('ry'), f('cx') + f('rx'), f('cy') + f('ry'))
    if t == 'line': return (min(f('x1'), f('x2')), min(f('y1'), f('y2')), max(f('x1'), f('x2')), max(f('y1'), f('y2')))
    if t == 'text':
        pts = [(float(s.get('x', 0)), float(s.get('y', 0))) for s in e.iter('{%s}tspan' % SVG)]
        if not pts: return None
        if 'transform' in a: return None
        return (min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts))
    if t == 'g':
        bs = [b for b in (box(c) for c in e) if b]
        return (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)) if bs else None
    return None


def fix_text(e):
    """Figma writes each line's left edge. Hebrew lines are read right to left, so the line is anchored at its left end."""
    for t in e.iter('{%s}text' % SVG):
        t.attrib.pop('{http://www.w3.org/XML/1998/namespace}space', None)
        for s in t.iter('{%s}tspan' % SVG):
            s.text = (s.text or '').rstrip()
        if HEB.search(''.join(t.itertext())):
            t.set('direction', 'rtl')
            t.set('text-anchor', 'end')


def main(src, slug):
    src = pathlib.Path(src)
    out = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'sheets' / slug
    out.mkdir(parents=True, exist_ok=True)
    parts = json.loads((src / 'parts.json').read_text())
    cfg = json.loads((src / 'sheet.json').read_text())
    panel_x, foot_y = cfg['panelX'], cfg['footY']
    W, H = cfg['w'], cfg['h']

    # every drawn thing of the frame, in the frame's units, in the frame's own order
    items = []  # (element, box in frame units, part name, dx, dy)
    for i, p in enumerate(parts):
        if 'svg' not in p or p['name'] in ('כותרת', 'תת כותרת', 'תג מקרה הבוחן'):
            continue
        root = ET.fromstring(p['svg'])
        for d in root.iter('{%s}defs' % SVG):
            raise SystemExit(f"part {p['name']} has <defs>: ids need a prefix before the parts are joined")
        fix_text(root)
        for e in list(root):
            b = box(e)
            fb = (b[0] + p['x'], b[1] + p['y'], b[2] + p['x'], b[3] + p['y']) if b else None
            items.append((e, fb, p['name'], p['x'], p['y']))

    # the legend box: the white box that holds the word "מקרא"
    word = next(b for e, b, n, _, _ in items if tag(e) == 'text' and ''.join(e.itertext()).strip() == 'מקרא')
    holds = [b for e, b, n, _, _ in items if tag(e) in ('path', 'rect') and b and b[2] - b[0] > 600 and b[3] - b[1] > 120
             and b[0] <= word[0] <= b[2] and b[1] - 60 <= word[1] <= b[3]]
    legend = min(holds, key=lambda b: (b[2] - b[0]) * (b[3] - b[1]))
    inside = lambda b, r: b and r[0] - 2 <= (b[0] + b[2]) / 2 <= r[2] + 2 and r[1] - 2 <= (b[1] + b[3]) / 2 <= r[3] + 2

    groups = {'marks': [], 'legend': [], 'walk': []}
    walk_box = None
    for e, b, name, dx, dy in items:
        if name == 'מקרא · תחומי הליכה':
            groups['walk'].append((e, dx, dy))
            p = next(q for q in parts if q['name'] == name)
            walk_box = (p['x'], p['y'], p['x'] + p['w'], p['y'] + p['h'])
        elif inside(b, legend):
            groups['legend'].append((e, dx, dy))
        elif b and (b[0] >= panel_x or b[1] >= foot_y):
            continue  # the data panel and the footnote: set as text by the page
        else:
            groups['marks'].append((e, dx, dy))

    def write(name, els, view):
        svg = ET.Element('{%s}svg' % SVG, {'viewBox': ' '.join(f'{v:g}' for v in (view[0], view[1], view[2] - view[0], view[3] - view[1])), 'fill': 'none'})
        cur, g = None, None
        for e, dx, dy in els:
            if (dx, dy) != cur:
                g = ET.SubElement(svg, '{%s}g' % SVG, {'transform': f'translate({dx:g} {dy:g})'} if dx or dy else {})
                cur = (dx, dy)
            g.append(e)
        (out / name).write_text(ET.tostring(svg, encoding='unicode'))
        print(name, len(els), 'elements', (out / name).stat().st_size // 1024, 'KB')

    write('marks.svg', groups['marks'], (0, 0, W, H))
    write('legend.svg', groups['legend'], legend)
    if walk_box:
        write('walk-legend.svg', groups['walk'], walk_box)

    for png in sorted(src.glob('*.png')):
        q = '82' if png.stem == 'map' else '85'
        subprocess.run(['cwebp', '-quiet', '-q', q, str(png), '-o', str(out / (png.stem + '.webp'))], check=True)
        print(png.stem + '.webp', (out / (png.stem + '.webp')).stat().st_size // 1024, 'KB')
    print('legend box', legend, 'walk box', walk_box)


if __name__ == '__main__':
    main(*sys.argv[1:3])
