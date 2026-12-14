# Builds one school page from its Figma frame "בית ספר · … · שכבות ההליכה" (file "פרויקט גמר", Page 1, Aya's analyses).
#
#   python3 scripts/sheets/build_school.py <source dir> <slug>
#
# The source dir holds what was read from the frame:
#   parts.json  every part of the frame with its place in it: the map's layers (except ground and buildings) as SVG,
#               the title, subtitle, tag, legend and walking-layers strip as SVG, and for the data board and the strip
#               the list of their nodes (kind, place, size, colour, and for a text its words and size)
#   map.svg     Figma's own vector export of the frame's "מפה" group (ground, buildings and every layer, named)
#   ground.svg  the ground layer exported alone (the same drawing, in the frame's own whole-number coordinates)
#   gate-photo.png   the aerial photo of the gate
# It writes public/sheets/<slug>/ (base.webp, gate.webp, one SVG per layer, the legend signs) and
# src/sheets/schools/<slug>.json: every text and number of the data board and of the walking-layers strip.
# Nothing is reworded or estimated: words and numbers are the frame's texts; bar lengths, tick places, class squares and
# the hours chart are measured from the frame's own rectangles.
import json, re, subprocess, sys, pathlib
import xml.etree.ElementTree as ET
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build import SVG, box, fix_text, tag

ROOT = pathlib.Path(__file__).resolve().parents[2]
W, MAP_Y, MAP_H = 4768, 410, 2960

# the map's switchable layers: the frame's layer name -> our key, the button it is switched with, the start of its legend label
LAYERS = [
    (r'^צל בניינים', 'shade', 'shade', 'צל בניינים'),
    (r'^רעש 65', 'noise65', 'noise', 'רעש 65'),
    (r'^רעש מעל', 'noise70', 'noise', None),
    (r'^90 שניות|^טווח', 'shelter-range', 'shelter', '90 שניות'),
    (r'^מקלט', 'shelters', 'shelter', 'מקלט ציבורי'),
    (r'^שבילי אופניים', 'bike', 'bike', 'שביל אופניים'),
    (r'^נתיבי תחבורה', 'transit', 'transit', 'נתיב תחבורה'),
    (r'^עמודי תאורה', 'lights', 'lights', 'עמוד תאורה'),
    (r'^מצלמות', 'cameras', 'cameras', 'מצלמת אבטחה'),
    (r'^ברזיות', 'fountains', 'fountains', 'ברזייה'),
    (r'^דפיברילטור', 'defib', 'defib', 'דפיברילטור'),
    (r'^חני', 'scooters', 'scooters', 'חניית קורקינטים'),
    (r'^תחנות תל', 'bikeshare', 'scooters', None),
    (r'^תאונות אחרות', 'acc-other', 'accidents', 'תאונה אחרת'),
    (r'^הולכי רגל שנפגעו · קל', 'acc-light', 'accidents', None),
    (r'^הולכי רגל שנפגעו · ק[שט]', 'acc-severe', 'accidents', None),
    (r'^בשעות ההגעה', 'acc-hours', 'accidents', None),
]
ALWAYS = {'מסלולים': 'routes', 'סימונים': 'marks', 'שער וגבול המגרש': 'gate', 'תוויות שער': 'gate-labels', 'טקסטים על המפה': 'map-texts', 'טקסטים': 'map-points'}


def parsed(svg):
    root = ET.fromstring(svg)
    fix_text(root)
    return root


def words(svg):
    """the lines of text in a small SVG part, top to bottom"""
    root = ET.fromstring(svg)
    out = []
    for t in root.iter('{%s}tspan' % SVG):
        out.append((float(t.get('y', 0)), (t.text or '').strip()))
    return [s for _, s in sorted(out) if s]


def write_svg(path, els, view, shift=(0, 0)):
    svg = ET.Element('{%s}svg' % SVG, {'viewBox': ' '.join(f'{v:g}' for v in view), 'fill': 'none'})
    g = ET.SubElement(svg, '{%s}g' % SVG, {'transform': f'translate({shift[0]:g} {shift[1]:g})'}) if shift != (0, 0) else svg
    for e in els:
        g.append(e)
    path.write_text(ET.tostring(svg, encoding='unicode'))


def tree(nodes):
    """the flat node list (each node says how many children follow it) with each node's depth and parent"""
    out, stack = [], []
    for n in nodes:
        while stack and stack[-1][0] == 0:
            stack.pop()
        n = dict(n, d=len(stack), up=stack[-1][1] if stack else None)
        if stack:
            stack[-1][0] -= 1
        out.append(n)
        if n.get('kids'):
            stack.append([n['kids'], n])
    return out


T = lambda n: n['t'] == 'TEXT'
inside = lambda n, c: c['x'] - 1 <= n['x'] and n['x'] + n['w'] <= c['x'] + c['w'] + 1 and c['y'] - 1 <= n['y'] and n['y'] + n['h'] <= c['y'] + c['h'] + 1


def stats_of(texts, big=38):
    """big numbers with the label set beside or under them; returns (stats, the texts left over)"""
    nums = [t for t in texts if t['fs'] >= big]
    rest = [t for t in texts if t['fs'] < big]
    stats = []
    for n in sorted(nums, key=lambda t: (round(t['y'] / 20), -t['x'])):
        under = [t for t in rest if abs(t['x'] - n['x']) < 2 and 0 < t['y'] - n['y'] <= n['h'] + 12]
        left = [t for t in rest if abs(t['y'] - n['y']) < n['h'] and 0 < n['x'] - (t['x'] + t['w']) < 30]
        lab = min(under or left, key=lambda t: abs(t['y'] - n['y']) + abs(t['x'] - n['x']))
        rest.remove(lab)
        st = {'value': n['s'], 'label': lab['s'], 'color': n.get('fill')}
        sub = [t for t in rest if abs(t['x'] - n['x']) < 2 and abs(t['w'] - n['w']) < 2 and 0 < t['y'] - lab['y'] <= lab['h'] + 12 and not t['b']]
        if sub:
            st['sub'] = sub[0]['s']
            rest.remove(sub[0])
        stats.append(st)
    return stats, rest


def board_of(nodes):
    nodes = tree(nodes)[1:]
    cards = [n for n in nodes if n['t'] == 'RECTANGLE' and n.get('stroke') == '#d9dfe7' and n.get('fill') == '#ffffff']
    photo = next(n for n in nodes if n.get('photo') or n['n'].startswith('תצלום'))
    out = {'sections': []}
    on_photo = [n for n in nodes if inside(n, photo) and n is not photo]
    dot = next((n for n in on_photo if n['t'] == 'ELLIPSE'), None)
    out['photo'] = {
        'texts': [n['s'] for n in on_photo if T(n)],
        'gate': [round((dot['x'] + dot['w'] / 2 - photo['x']) / photo['w'] * 100, 2), round((dot['y'] + dot['h'] / 2 - photo['y']) / photo['h'] * 100, 2), round(dot['w'] / photo['w'] * 100, 2)] if dot else None,
        'scale': next((round(n['w'] / photo['w'] * 100, 2) for n in on_photo if n['t'] == 'RECTANGLE' and n['h'] <= 8), None),
        'ratio': [photo['w'], photo['h']],
    }
    used = {id(n) for n in on_photo} | {id(photo)}
    for c in sorted(cards, key=lambda n: n['y']):
        kids = [n for n in nodes if inside(n, c) and n is not c]
        used |= {id(n) for n in kids} | {id(c)}
        band = next(n for n in kids if n['t'] == 'RECTANGLE' and n['h'] == 36 and n['w'] == c['w'])
        head = next(n for n in kids if T(n) and inside(n, band))
        texts = [n for n in kids if T(n) and n is not head]
        shapes = [n for n in kids if not T(n) and n is not band]
        sec = {'head': head['s']}
        # class rows: squares 38 x 30, full or only outlined
        sq = [n for n in shapes if n['w'] == 38 and n['h'] == 30]
        if sq:
            sec['rows'] = []
            for y in sorted({n['y'] for n in sq}):
                row = sorted((n for n in sq if n['y'] == y), key=lambda n: -n['x'])
                lab = next(t for t in texts if abs(t['y'] - y) < 6 and t['b'] and t['fs'] == 22)
                note = next(t for t in texts if 30 <= t['y'] - y <= 44 and not t['b'] and t['x'] < lab['x'])
                texts = [t for t in texts if t is not lab and t is not note]
                sec['rows'].append({'label': lab['s'], 'squares': ['open' if n.get('fill') == '#ffffff' else 'full' for n in row], 'note': note['s'], 'colors': [n.get('stroke') if n.get('fill') == '#ffffff' else n.get('fill') for n in row]})
        # the ten deciles
        dec = [n for n in shapes if n['w'] == 42 and n['h'] == 40]
        if dec:
            cells = []
            for n in sorted(dec, key=lambda n: -n['x']):
                t = next(t for t in texts if inside(t, n))
                texts.remove(t)
                cells.append({'s': t['s'], 'on': n.get('fill') == '#c96a35'})
            title = max((t for t in texts if t['b'] and t['y'] < dec[0]['y']), key=lambda t: t['y'])
            note = min((t for t in texts if t['y'] > dec[0]['y'] + 40), key=lambda t: t['y'])
            texts = [t for t in texts if t is not title and t is not note]
            sec['deciles'] = {'title': title['s'], 'cells': cells, 'note': note['s']}
        # one share bar
        track = next((n for n in shapes if n['h'] == 22 and n.get('fill') == '#eef1f5'), None)
        if track:
            fill = next(n for n in shapes if n['h'] == 22 and n is not track and inside(n, track))
            num = next(t for t in texts if t['fs'] >= 38 and abs(t['y'] - track['y']) < 40)
            lab = next(t for t in texts if t['b'] and abs(t['x'] - num['x']) < 2 and 0 < t['y'] - num['y'] < 90 and t is not num)
            note = next(t for t in texts if not t['b'] and abs(t['x'] - track['x']) < 2 and 0 < t['y'] - track['y'] < 60)
            texts = [t for t in texts if t not in (num, lab, note)]
            sec['share'] = {'value': num['s'], 'label': lab['s'], 'frac': round(fill['w'] / track['w'], 4), 'color': fill.get('fill'), 'note': note['s']}
        # measuring points
        pts = [n for n in shapes if n['t'] == 'ELLIPSE']
        if pts:
            sec['points'] = []
            for p in sorted(pts, key=lambda n: n['y']):
                row = sorted((t for t in texts if abs(t['y'] - p['y']) < 10), key=lambda t: -t['x'])
                texts = [t for t in texts if t not in row]
                sec['points'].append([t['s'] for t in row])
        stats, texts = stats_of(texts)
        if stats:
            sec['stats'] = stats
        sec['notes'] = [{'s': t['s'], 'b': bool(t['b'])} for t in sorted(texts, key=lambda t: t['y'])]
        out['sections'].append(sec)
    left = [n for n in nodes if id(n) not in used]
    assert all(T(n) for n in left), [n['n'] for n in left if not T(n)]
    # texts outside the cards belong to the card whose band they sit under (the frame keeps a few of them loose)
    loose = []
    for t in left:
        home = next((c for c in cards if inside(t, c)), None)
        loose.append(t)
    out['sources'] = [t['s'] for t in loose]
    return out


def strip_of(nodes, signs):
    nodes = tree(nodes)
    top = [n for n in nodes if n['d'] == 1]
    out = {'title': next(n['s'] for n in top if T(n) and n['fs'] >= 30), 'lead': None, 'sources': None, 'cards': []}
    plain = sorted((n for n in top if T(n) and n['fs'] < 30), key=lambda n: n['y'])
    out['lead'], out['sources'] = plain[0]['s'], plain[-1]['s']
    assert len(plain) == 2
    for c in sorted((n for n in top if n['t'] == 'FRAME'), key=lambda n: (round(n['y'] / 100), -n['x'])):
        kids = [n for n in nodes if n['d'] >= 2 and inside(n, c)]
        texts = [n for n in kids if T(n)]
        rects = [n for n in kids if n['t'] == 'RECTANGLE']
        title = min(texts, key=lambda t: t['y'])
        texts.remove(title)
        card = {'title': title['s'], 'accent': next(n.get('fill') for n in rects if n['h'] == 8)}
        if any(n['n'] == 'סמל' for n in kids):
            card['kind'] = 'legend'
            card['signs'] = [{'label': t['s'], 'sign': signs[t['s']]} for t in sorted(texts, key=lambda t: (t['y'], -t['x']))]
            assert len(card['signs']) == len(signs)
            texts = []
        elif any(n['n'].startswith('שעות') for n in kids):
            card['kind'] = 'hours'
            bars = [n for n in rects if abs(n['w'] - 51.6) < 0.5]
            unit = min(n['h'] for n in bars)
            ticks = sorted((t for t in texts if re.fullmatch(r'\d\d:\d\d', t['s'])), key=lambda t: -t['x'])
            step = (ticks[0]['x'] - ticks[-1]['x']) / (int(ticks[-1]['s'][:2]) - int(ticks[0]['s'][:2]))
            x0 = max(n['x'] for n in bars if True)  # a bar's left edge at hour h is x(00:00) - h * step
            zero = ticks[0]['x'] + ticks[0]['w'] / 2 - 51.6 / 2
            hours = {}
            for n in bars:
                h = round((zero - n['x']) / step)
                hours.setdefault(h, {'h': h, 'all': 0, 'ped': 0})
                key = 'ped' if n.get('fill') == '#d64541' else 'all'
                hours[h][key] = round(n['h'] / unit)
            card['hours'] = [hours[h] for h in sorted(hours)]
            edge = zero + 51.6 + (step - 51.6) / 2
            card['school'] = sorted([round((edge - n['x'] - n['w']) / step, 2), round((edge - n['x']) / step, 2)] for n in rects if n['n'].startswith('שעות'))
            card['ticks'] = [t['s'] for t in ticks]
            card['colors'] = {'all': '#b9c2cf', 'ped': '#d64541', 'school': '#f6e3d6'}
            texts = [t for t in texts if t not in ticks]
            card['notes'] = [t['s'] for t in sorted(texts, key=lambda t: t['y'])]
            texts = []
        else:
            tracks = sorted((n for n in rects if n['h'] == 18 and n.get('fill') == '#eef1f5'), key=lambda n: n['y'])
            big = [t for t in texts if t['fs'] >= 90]
            if big:
                card['kind'] = 'measure'
                card['big'], card['color'] = big[0]['s'], big[0].get('fill')
                texts.remove(big[0])
                desc = min((t for t in texts if t['b'] and t['y'] > big[0]['y']), key=lambda t: t['y'])
                card['desc'] = desc['s']
                texts.remove(desc)
                card['bars'] = []
                for tr in tracks:
                    fill = next(n for n in rects if n['h'] == 18 and n is not tr and n['y'] == tr['y'])
                    val = next(t for t in texts if t['b'] and abs(t['y'] - tr['y']) < 6)
                    lab = max((t for t in texts if not t['b'] and t['y'] < tr['y']), key=lambda t: t['y'])
                    tk = [n for n in rects if n['h'] == 30 and abs(n['y'] - tr['y']) < 10]
                    at = lambda n: round((tr['x'] + tr['w'] - n['x'] - n['w'] / 2) / tr['w'] * 100, 2)
                    card['bars'].append({'label': lab['s'], 'value': val['s'], 'frac': round(fill['w'] / tr['w'] * 100, 2), 'color': fill.get('fill'),
                                         'arnon': next((at(n) for n in tk if n['w'] == 6), None), 'others': sorted(at(n) for n in tk if n['w'] == 3)})
                    texts = [t for t in texts if t is not val and t is not lab]
                stats, texts = stats_of(texts)
                if stats:
                    card['pairs'] = stats
            else:
                card['kind'] = 'counts'
                card['stats'], texts = stats_of(texts)
            card['notes'] = [t['s'] for t in sorted(texts, key=lambda t: t['y'])]
        out['cards'].append(card)
    return out


def extra_of(nodes):
    """ארנון's own part of the frame, "מי הם הילדים": the school's growth by year, its numbers, and ארנון against the other schools."""
    nodes = tree(nodes)
    root = nodes[0]
    head = next(n for n in nodes if n['up'] is root and T(n))
    out = {'title': head['s'], 'panels': []}
    for fr in [n for n in nodes if n['up'] is root and n['t'] == 'FRAME']:
        kids = [n for n in nodes if n['up'] is fr]
        texts = sorted((n for n in kids if T(n)), key=lambda t: (t['y'], -t['x']))
        rects = [n for n in kids if n['t'] == 'RECTANGLE']
        dots = [n for n in kids if n['t'] == 'ELLIPSE']
        title = texts.pop(0)
        panel = {'title': title['s'], 'accent': next(n.get('fill') for n in rects if n['h'] == 8)}
        if dots:
            panel['kind'] = 'compare'
            panel['rows'] = []
            for tr in sorted((n for n in rects if n['h'] == 3), key=lambda n: n['y']):
                at = lambda n: round((tr['x'] + tr['w'] - n['x'] - n['w'] / 2) / tr['w'] * 100, 2)
                mine = [n for n in dots if abs(n['y'] + n['h'] / 2 - tr['y']) < 6]
                label = max((t for t in texts if t['b'] and t['fs'] == 19 and t['y'] < tr['y']), key=lambda t: t['y'])
                ends = sorted((t for t in texts if t['fs'] == 13 and 0 < t['y'] - tr['y'] < 30), key=lambda t: -t['x'])
                tag = next(t for t in texts if t['fs'] == 15 and t['b'] and 0 < t['y'] - tr['y'] < 40)
                panel['rows'].append({'label': label['s'], 'from': ends[0]['s'], 'to': ends[1]['s'], 'tag': tag['s'],
                                      'arnon': next(at(n) for n in mine if n['w'] == 34), 'others': sorted(at(n) for n in mine if n['w'] == 22)})
                texts = [t for t in texts if t is not label and t is not tag and t not in ends]
                assert len(mine) == 7
        elif any(t['s'] == 'תלמידים' for t in texts):
            panel['kind'] = 'growth'
            panel['years'] = []
            for yr in sorted((t for t in texts if re.fullmatch(r'20\d\d', t['s'])), key=lambda t: -t['x']):
                col = [t for t in texts if t['x'] == yr['x'] and t is not yr]
                bars = sorted((n for n in rects if n['x'] == yr['x']), key=lambda n: -n['y'])
                grades = []
                for b in bars:
                    lab = next(t for t in col if b['y'] <= t['y'] <= b['y'] + b['h'])
                    grades.append({'label': lab['s'], 'n': int(lab['s'].split(' · ')[1]), 'color': b.get('fill'), 'ink': lab.get('fill')})
                    assert b['h'] == 30 * grades[-1]['n'] - 4, lab['s']
                rest = sorted((t for t in col if not any(g['label'] == t['s'] for g in grades)), key=lambda t: t['y'])
                panel['years'].append({'year': yr['s'], 'pupils': rest[0]['s'], 'unit': rest[1]['s'], 'classes': rest[2]['s'], 'grades': grades})
                assert sum(g['n'] for g in grades) == int(rest[2]['s'].split()[0]), yr['s']
                texts = [t for t in texts if t is not yr and t not in col]
        else:
            panel['kind'] = 'numbers'
            panel['stats'] = []
            for box in sorted((n for n in rects if n.get('fill') == '#f7f8fa'), key=lambda n: (n['y'], -n['x'])):
                mine = sorted((t for t in texts if box['x'] <= t['x'] <= box['x'] + box['w'] and box['y'] <= t['y'] <= box['y'] + box['h'] - 20), key=lambda t: t['y'])
                assert len(mine) == 2 and mine[0]['fs'] == 56, box
                panel['stats'].append({'value': mine[0]['s'], 'label': mine[1]['s'], 'color': mine[0].get('fill')})
                texts = [t for t in texts if t not in mine]
        panel['notes'] = [t['s'] for t in texts]
        out['panels'].append(panel)
    return out


def main(src, slug):
    src = pathlib.Path(src)
    out = ROOT / 'public' / 'sheets' / slug
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob('*'):
        old.unlink()
    parts = json.loads((src / 'parts.json').read_text())
    by = {p['name']: p for p in parts}
    board_part = by['לוח נתונים']
    map_w = board_part['x']  # the data board covers the map from here on

    # ---- the map: one vector file of the whole "מפה" frame (Figma's own export, every layer a named group).
    # It is drawn at 4096 across; each layer is written out on its own, set back into the frame's units.
    ET.register_namespace('', SVG)
    doc = ET.parse(src / 'map.svg').getroot()
    k = W / float(doc.get('width'))
    named = lambda e: (e.get('id') or '').encode('latin-1', 'replace').decode('utf-8', 'replace')
    mp = next(e for e in doc.iter('{%s}g' % SVG) if named(e) == 'מפה')
    defs = doc.find('{%s}defs' % SVG)

    def write_layer(name, els):
        svg = ET.Element('{%s}svg' % SVG, {'viewBox': f'0 {MAP_Y} {map_w:g} {MAP_H}', 'fill': 'none'})
        g = ET.SubElement(svg, '{%s}g' % SVG, {'transform': f'translate(0 {MAP_Y}) scale({k:.6f})'})
        for e in els:
            e.attrib.pop('clip-path', None) if tag(e) == 'g' and named(e) else None
            g.append(e)
        text = ET.tostring(svg, encoding='unicode')
        used = set(re.findall(r'url\(#([^)]+)\)', text))
        if used and defs is not None:
            d = ET.SubElement(svg, '{%s}defs' % SVG)
            for c in defs:
                if c.get('id') in used:
                    d.append(c)
            text = ET.tostring(svg, encoding='unicode')
        text = re.sub(r' id="[^"]*"', lambda m: m.group(0) if m.group(0)[5:-1] in used else '', text)
        text = re.sub(r' d="([^"]*)"', lambda m: ' d="' + re.sub(r'(\.\d)\d+', r'\1', m.group(1)) + '"', text)
        (out / f'{name}.svg').write_text(text)
        return len(text) // 1024

    layers, always, sizes, buildings, gate_at = [], [], {}, [], None
    for L in list(mp):
        n = named(L)
        if n == 'קרקע' and not (src / 'ground.svg').exists():
            sizes['ground'] = write_layer('ground', [L])
        elif n == 'קרקע':
            # the ground on its own keeps the frame's whole-number coordinates (ground.svg, the same layer exported alone)
            g = ET.parse(src / 'ground.svg').getroot()
            svg = ET.Element('{%s}svg' % SVG, {'viewBox': f'0 {MAP_Y} {map_w:g} {MAP_H}', 'fill': 'none'})
            wrap = ET.SubElement(svg, '{%s}g' % SVG, {'transform': f'translate(0 {MAP_Y})'})
            for e in g:
                if tag(e) != 'defs':
                    e.attrib.pop('clip-path', None)
                    wrap.append(e)
            text = re.sub(r' id="[^"]*"', '', ET.tostring(svg, encoding='unicode'))
            assert 'url(#' not in text
            (out / 'ground.svg').write_text(text)
            sizes['ground'] = len(text) // 1024
        elif n.startswith('בניינים'):
            buildings.append(L)
        elif n in ALWAYS:
            if n == 'תוויות שער':
                gate = next(e for e in L.iter() if named(e) == 'השער')
                b = box(gate)
                gate_at = [round((b[0] + b[2]) / 2 * k), round(b[3] * k + MAP_Y + 30)]
            if any(p.get('group') == 'sheet' and p['name'] == n and 'svg' in p for p in parts):
                continue  # the frame's words come as live text, below
            always.append(ALWAYS[n])
            sizes[ALWAYS[n]] = write_layer('layer-' + ALWAYS[n], [L])
        else:
            for c in list(L):
                hit = next((l for l in LAYERS if re.search(l[0], named(c))), None)
                if not hit:
                    raise SystemExit('a map layer with no key: ' + n + ' / ' + named(c))
                layers.append({'key': hit[1], 'group': hit[2], 'name': named(c), 'under': n == 'שכבות קרקע'})
                sizes[hit[1]] = write_layer('layer-' + hit[1], [c])
    sizes['buildings'] = write_layer('buildings', buildings)
    # texts that the frame keeps outside the map group: live text, placed by their own bounds
    for p in parts:
        if p.get('group') == 'sheet' and p['name'] in ALWAYS and 'svg' in p:
            write_svg(out / f"layer-{ALWAYS[p['name']]}.svg", list(parsed(p['svg'])), (0, MAP_Y, map_w, MAP_H), (p['x'], p['y']))
            always.append(ALWAYS[p['name']])
    print('files (KB):', sizes)
    # only the map stays in the base drawing: the sites, the canopies, the plot boundary and the rings each get a file of their own
    import split_layers
    split_layers.main(slug)

    # the map's own legend, without its box and header band (the page gives it its own place)
    legend = by.get('מקרא')
    if legend and 'svg' in legend:
        root = parsed(legend['svg'])
        keep = []
        for e in root:
            b = box(e)
            wide = tag(e) == 'rect' and float(e.get('width', 0)) > legend['w'] - 4
            title = tag(e) == 'text' and ''.join(e.itertext()).strip() == 'מקרא'
            if not wide and not title:
                keep.append(e)
        write_svg(out / 'legend.svg', keep, (0, 40, legend['w'], legend['h'] - 40))

    # the legend signs of the walking layers, cut out of the strip
    strip = next(p for p in parts if p['name'].startswith('רצועת'))
    snodes = tree(strip['nodes'])
    root = parsed(strip['svg'])
    els = [(e, box(e)) for e in root]
    signs = {}
    for r in [n for n in snodes if n['n'] == 'סמל']:
        label = next(t for t in snodes if T(t) and abs(t['y'] - r['y']) < 6 and 0 < r['x'] - t['x'] < 760 and t['up'] is r['up'])
        x0, y0 = r['x'] - strip['x'], r['y'] - strip['y']
        mid = lambda b: ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)
        keep = [e for e, b in els if b and x0 - 2 <= mid(b)[0] <= x0 + r['w'] + 2 and y0 - 2 <= mid(b)[1] <= y0 + r['h'] + 2 and b[2] - b[0] <= r['w'] + 12]
        assert keep, label['s']
        n = len(signs) + 1
        write_svg(out / f'sign-{n}.svg', keep, (x0 - 2, y0 - 2, r['w'] + 4, r['h'] + 4))
        signs[label['s']] = n
    for l in layers:
        want = next(x[3] for x in LAYERS if x[1] == l['key'])
        l['sign'] = next((n for label, n in signs.items() if want and label.startswith(want)), None)

    subprocess.run(['cwebp', '-quiet', '-q', '85', str(src / 'gate-photo.png'), '-o', str(out / 'gate.webp')], check=True)

    data = {
        'slug': slug,
        'title': ' '.join(words(by['כותרת']['svg'])),
        'subtitle': words(by['תת כותרת']['svg']),
        'tag': words(by['תג מקרה הבוחן']['svg']),
        'version': words(by['תווית גרסה']['svg']) if 'תווית גרסה' in by else [],
        'map': {'x': 0, 'y': MAP_Y, 'w': map_w, 'h': MAP_H},
        'gate': gate_at, 'layers': layers, 'always': always, 'legend': bool(legend),
        'board': board_of(board_part['nodes']),
        'strip': strip_of(strip['nodes'], signs),
    }
    more = next((p for p in parts if p.get('nodes') and p is not strip and p is not board_part), None)
    if more:
        data['extra'] = extra_of(more['nodes'])
    # checks against the frame's own numbers
    hours = next(c for c in data['strip']['cards'] if c['kind'] == 'hours')
    acc = next(c for c in data['strip']['cards'] if c.get('pairs'))
    total, ped = sum(h['all'] for h in hours['hours']), sum(h['ped'] for h in hours['hours'])
    whole = sum(h['all'] for h in hours['hours'] if any(a <= h['h'] and h['h'] + 1 <= b for a, b in hours['school']))
    part = sum(h['all'] for h in hours['hours'] if any(a < h['h'] + 1 and h['h'] < b for a, b in hours['school']))
    said = int(acc['pairs'][2]['value'])
    print('hours chart: total', total, 'pedestrians', ped, 'max', max(h['all'] for h in hours['hours']), '; in school hours between', whole, 'and', part, '(the frame says', str(said) + ')')
    assert whole <= said <= part
    assert str(total) == acc['big'] and str(ped) == acc['pairs'][0]['value']
    # every text of the board and the strip must be in the data
    blob = json.dumps(data, ensure_ascii=False) + ''.join(f.read_text() for f in out.glob('*.svg') if f.name not in ('ground.svg', 'buildings.svg'))
    esc = lambda t: json.dumps(t, ensure_ascii=False)[1:-1]
    said_all = [n['s'] for p in parts for n in p.get('nodes', []) if n['t'] == 'TEXT']
    for p in parts:
        if 'svg' in p and not p.get('nodes') and p['name'] != 'כותרת' and p.get('group') == 'sheet':
            said_all += [t.strip() for t in ET.fromstring(p['svg']).itertext() if t.strip()]
    missing = [t for t in said_all if esc(t) not in blob and t not in blob]
    print('texts of the frame:', len(said_all), '; not in the page:', missing)
    assert not missing
    dst = ROOT / 'src' / 'sheets' / 'schools' / f'{slug}.ts'
    dst.parent.mkdir(parents=True, exist_ok=True)
    name = re.sub(r'-(.)', lambda m: m.group(1).upper(), slug)
    dst.write_text(f"// Written by scripts/sheets/build_school.py from Aya's Figma frame. Do not edit by hand.\nimport type {{ School }} from '../schoolTypes'\n\nexport const {name}: School = " + json.dumps(data, ensure_ascii=False, indent=1) + '\n')
    print('layers', [l['key'] + ':' + str(l['sign']) for l in layers], 'always', always, 'signs', len(signs))
    print('wrote', dst.relative_to(ROOT), dst.stat().st_size // 1024, 'KB;', sum(f.stat().st_size for f in out.glob('*')) // 1024, 'KB of files in', out.relative_to(ROOT))


if __name__ == '__main__':
    main(*sys.argv[1:3])
