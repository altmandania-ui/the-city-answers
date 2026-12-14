#!/usr/bin/env python3
"""A school's neighbourhood as a world for the knowledge map (src/web/KnowledgeMap.tsx World), measured from Aya's vector map.

  python3 scripts/sheets/build_world.py <source dir> <slug>

Everything is read from marks that are drawn on her map; nothing is added:
  scale      her 100 m ring around the gate. The world is drawn at the knowledge map's own scale (7.4 units a metre),
             so its distances (a big tree within 30 m, a garden within 60 m) mean the same here.
  walk       from the gate outward along her routes, always taking the widest stroke (most addresses), to her 300 m ring
  stations   her marks that stand on that walk: risk points and crossings, and the gate
  places     every mark, by the sign her legend gives it
  trees      her tree-canopy shapes (צמרות עצים): 200 m² and more is a big tree, 60 m² and more is drawn as a canopy
Writes src/sheets/worlds/<slug>.ts.
"""
import json, math, re, sys, pathlib
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[2]
SVG = 'http://www.w3.org/2000/svg'
W = 4768
UNITS_PER_METRE = 7.4  # src/web/streets.ts UNITS_PER_METRE_WALK
SIGNS = {
    ('#2F2C2A', None): 'light', ('white', '#6F675E'): 'bus', ('#E6EDE8', '#7F9F78'): 'playground', ('white', '#56657D'): 'kinder',
    ('white', '#2F2C2A'): 'danger', ('#C96A35', 'white'): 'risk', ('white', '#8492A6'): 'measure',
}
# the legend's own words for each sign
TITLE = {'light': 'רמזור (OSM)', 'bus': 'תחנת אוטובוס', 'playground': 'גינת משחקים', 'kinder': 'גן ילדים', 'danger': 'מבנה עם צו מבנה מסוכן',
         'risk': 'נקודת סיכון', 'measure': 'נקודת מדידה לרוחב מדרכה', 'crossing': 'מעבר חצייה (OSM)', 'site': 'אתר בנייה רשום'}
# Aya's own count of each kind within 330 m of the gate (the label of her figure), to check the reading against
STAT = {'light': 'רמזורים (OSM)', 'bus': 'תחנות אוטובוס', 'playground': 'גינות משחקים', 'kinder': 'גני ילדים', 'crossing': 'מעברי חצייה (OSM)', 'site': 'אתרי בנייה רשומים'}
NUM = re.compile(r'[MLHVCZ]|-?\d*\.?\d+(?:e-?\d+)?')


def subpaths(d):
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
            cur.append((x, y)); buf = []
            if cmd == 'M': cmd = 'L'
    if cur: out.append(cur)
    return out


def bbox(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def area(pts):
    return abs(sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))) / 2


def centroid(pts):
    return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)


def thin(pts, n=14):
    if len(pts) <= n: return pts
    return [pts[round(i * len(pts) / n) % len(pts)] for i in range(n)]


def seg_foot(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = dx * dx + dy * dy or 1
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L))
    q = (a[0] + dx * t, a[1] + dy * t)
    return q, math.hypot(p[0] - q[0], p[1] - q[1]), t


def main(src, slug):
    src = pathlib.Path(src)
    doc = ET.parse(src / 'map.svg').getroot()
    k = W / float(doc.get('width'))
    named = lambda e: (e.get('id') or '').encode('latin-1', 'replace').decode('utf-8', 'replace')
    mp = next(e for e in doc.iter('{%s}g' % SVG) if named(e) == 'מפה')
    by = {named(L): L for L in mp}
    paths = lambda name: by[name].iter('{%s}path' % SVG)

    # the gate (white circle, orange line) and the 100 m ring around it
    gate_el = next(e for e in paths('שער וגבול המגרש') if e.get('fill') == 'white' and e.get('stroke') == '#C96A35')
    gb = bbox([p for s in subpaths(gate_el.get('d')) for p in s])
    gate = ((gb[0] + gb[2]) / 2, (gb[1] + gb[3]) / 2)
    rings = sorted(max(abs(p[0] - gate[0]) for s in subpaths(e.get('d')) for p in s) for e in paths('שער וגבול המגרש') if e.get('stroke') == '#6F7F98' and not e.get('fill'))
    per_m = rings[0] / 100  # svg units a metre
    assert abs(rings[1] / per_m - 200) < 3 and abs(rings[2] / per_m - 300) < 3, rings
    f = UNITS_PER_METRE / per_m  # svg units -> world units
    P = lambda p: [round(p[0] * f, 1), round(p[1] * f, 1)]
    metres = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1]) / per_m

    # ---- her marks, by the legend's signs
    objs, seen = [], set()

    def add(kind, b, shape=None):
        at = ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)
        key = (kind, round(at[0] / 6), round(at[1] / 6))
        if key in seen: return
        seen.add(key)
        objs.append({'kind': kind, 'at': at, 'shape': shape})

    for e in paths('סימונים'):
        sig = (e.get('fill'), e.get('stroke'))
        if sig in SIGNS and e.get('d'):
            b = bbox([p for s in subpaths(e.get('d')) for p in s])
            if max(b[2] - b[0], b[3] - b[1]) < 60: add(SIGNS[sig], b)
    for g in by['סימונים'].iter('{%s}g' % SVG):
        kids = list(g)
        if g.get('opacity') == '0.8' and len(kids) == 2 and kids[1].get('stroke') == '#2F2C2A':
            groups = []
            for bb in [bbox(sp) for sp in subpaths(kids[1].get('d'))]:
                c = ((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2)
                gr = next((q for q in groups if any(abs((o[0] + o[2]) / 2 - c[0]) < 9 and abs((o[1] + o[3]) / 2 - c[1]) < 9 for o in q)), None)
                gr.append(bb) if gr else groups.append([bb])
            for q in groups: add('crossing', (min(o[0] for o in q), min(o[1] for o in q), max(o[2] for o in q), max(o[3] for o in q)))
    for g in by['קרקע'].iter('{%s}g' % SVG):
        kids = list(g)
        if len(kids) == 2 and kids[0].get('fill') == '#F7D9D2':
            sp = subpaths(kids[0].get('d'))[0]
            add('site', bbox(sp), sp)

    # ---- her own labels: the number she wrote at each risk point, and מ1–מ4 at the measuring points (the nearest label to each mark)
    def labels(name, pattern):
        f0 = ROOT / 'public' / 'sheets' / slug / name
        if not f0.exists(): return []
        t = f0.read_text()
        g = re.search(r'<g transform="translate\(([-\d.]+) ([-\d.]+)\)">', t)
        gx, gy = (float(g.group(1)), float(g.group(2))) if g else (0.0, 0.0)
        out = []
        for m in re.finditer(r'<text(?![^>]*transform)[^>]*>\s*<tspan x="([-\d.]+)" y="([-\d.]+)">([^<]+)</tspan>', t):
            if re.fullmatch(pattern, m.group(3).strip()):
                out.append((m.group(3).strip(), ((gx + float(m.group(1))) / k, (gy + float(m.group(2)) - 410) / k)))
        return out

    def pair(kind, found, reach):
        marks = [o for o in objs if o['kind'] == kind]
        cand = sorted((math.hypot(o['at'][0] - q[0], o['at'][1] - q[1]), i, j) for i, o in enumerate(marks) for j, (_, q) in enumerate(found))
        used_m, used_l = set(), set()
        for d0, i, j in cand:
            if d0 <= reach and i not in used_m and j not in used_l:
                marks[i]['label'] = found[j][0]; used_m.add(i); used_l.add(j)
        return len(used_m), len(marks), len(found)

    print('   her labels paired (marks with a label, marks, labels): risk', pair('risk', labels('layer-map-texts.svg', r'\d+') + labels('layer-map-points.svg', r'\d+'), 40), 'measure', pair('measure', labels('layer-map-points.svg', r'מ\d') + labels('layer-map-texts.svg', r'מ\d'), 60))

    # ---- the walk: her routes are straight strokes, the width is the number of addresses
    segs = []
    for g in by['מסלולים']:
        for e in g:
            if e.get('stroke') == '#C96A35' and e.get('stroke-width') and e.get('d'):
                sp = subpaths(e.get('d'))[0]
                segs.append((sp[0], sp[-1], float(e.get('stroke-width'))))
    nodes = []

    def node(p):
        for i, q in enumerate(nodes):
            if math.hypot(p[0] - q[0], p[1] - q[1]) < 3: return i
        nodes.append(p); return len(nodes) - 1

    edges = [(node(a), node(b), w) for a, b, w in segs]
    start = min(range(len(nodes)), key=lambda i: math.hypot(nodes[i][0] - gate[0], nodes[i][1] - gate[1]))
    # her routes are the shortest ways to the gate, so from any point of them there is one way in: the shortest along the strokes
    import heapq
    dist, prev, heap = {start: 0.0}, {}, [(0.0, start)]
    while heap:
        d0, u = heapq.heappop(heap)
        if d0 > dist.get(u, 1e18): continue
        for i, (x, y, w) in enumerate(edges):
            if u in (x, y):
                v = y if u == x else x
                nd = d0 + math.hypot(nodes[u][0] - nodes[v][0], nodes[u][1] - nodes[v][1])
                if nd < dist.get(v, 1e18) - 1e-9:
                    dist[v], prev[v] = nd, (u, i)
                    heapq.heappush(heap, (nd, v))
    # the walk passes her risk point with the most addresses going by (the widest stroke at it), within her 300 m ring if there is one
    risks = []
    for o in objs:
        if o['kind'] == 'risk':
            near = [(seg_foot(o['at'], nodes[x], nodes[y])[1] / per_m, w, i) for i, (x, y, w) in enumerate(edges)]
            near = [c for c in near if c[0] < 14 and edges[c[2]][0] in dist and edges[c[2]][1] in dist]
            if near:
                w, i = max((c[1], c[2]) for c in near)
                far = max(edges[i][:2], key=lambda n: dist[n])
                risks.append((metres(o['at'], gate) <= 300, w, far, i))
    used = set()
    at = start
    line = [gate, nodes[start]] if metres(gate, nodes[start]) > 1 else [nodes[start]]
    if risks:
        _, _, far, _ = max(risks)
        chain, u = [], far
        while u != start:
            chain.append(u); used.add(prev[u][1]); u = prev[u][0]
        for u in reversed(chain):
            if metres(nodes[u], gate) > 300 and metres(line[-1], gate) <= 300 and len(line) > 2: break
            line.append(nodes[u]); at = u
    # past it, outward along the widest stroke, to 300 m of walking
    while dist[at] < 300 * per_m:
        nxt = [(w, i, (y if x == at else x)) for i, (x, y, w) in enumerate(edges) if i not in used and at in (x, y)]
        # onward only: never back toward the gate
        nxt = [c for c in nxt if dist.get(c[2], 0) > dist[at]]
        if not nxt: break
        w, i, to = max(nxt)
        used.add(i)
        if dist[to] > 300 * per_m:
            t = (300 * per_m - dist[at]) / (dist[to] - dist[at])
            line.append((nodes[at][0] + (nodes[to][0] - nodes[at][0]) * t, nodes[at][1] + (nodes[to][1] - nodes[at][1]) * t))
            break
        line.append(nodes[to]); at = to
    line.reverse()  # she walks toward the gate
    cum = [0.0]
    for i in range(1, len(line)): cum.append(cum[-1] + metres(line[i - 1], line[i]))

    def on_walk(p):
        best = None
        for i in range(1, len(line)):
            q, d, t = seg_foot(p, line[i - 1], line[i])
            if best is None or d < best[1]: best = (q, d, cum[i - 1] + t * (cum[i] - cum[i - 1]))
        return best[0], best[1] / per_m, best[2]

    if '--debug' in sys.argv:
        for o in objs:
            if o['kind'] in ('risk', 'crossing', 'measure'):
                q, d, sdist = on_walk(o['at'])
                dr = min(seg_foot(o['at'], x, y)[1] for x, y, w in segs) / per_m
                wr = max((w for x, y, w in segs if seg_foot(o['at'], x, y)[1] / per_m < 14), default=0)
                if o['kind'] != 'crossing' or d < 20: print('    ', o['kind'], 'to walk', round(d), 'm at', round(sdist), '| to any route', round(dr), 'm, widest near', wr, '| from gate', round(metres(o['at'], gate)))
        print('     walk widths', [round(w, 1) for w in sorted((w for _, _, w in segs), reverse=True)[:12]], 'line pts', len(line))
    # ---- stations: her marks on the walk
    stops = []
    for o in objs:
        if o['kind'] in ('risk', 'crossing', 'measure'):
            q, d, s = on_walk(o['at'])
            if d <= {'risk': 12, 'crossing': 7, 'measure': 8}[o['kind']] and s < cum[-1] - 8:
                stops.append({'kind': o['kind'], 'foot': q, 's': s, 'at': o['at'], 'label': o.get('label')})
    stops.sort(key=lambda x: x['s'])
    kept = []
    for st in stops:  # the bars of one crossing, or a risk point at a crossing, are one stop
        near = next((q for q in kept if abs(q['s'] - st['s']) < 22), None)
        if near is None: kept.append(st)
        elif ('risk', 'measure', 'crossing').index(st['kind']) < ('risk', 'measure', 'crossing').index(near['kind']): kept[kept.index(near)] = st
    # her risk and measuring points first; crossings join only where those leave the walk nearly empty
    if sum(q['kind'] != 'crossing' for q in kept) >= 2: kept = [q for q in kept if q['kind'] != 'crossing']
    stations, n = [], {'risk': 0, 'crossing': 0, 'measure': 0}
    for st in kept:
        n[st['kind']] += 1
        stations.append({'id': f"{st['kind']}-{n[st['kind']]}", 'name': ' '.join(filter(None, [{'risk': 'נקודת סיכון', 'crossing': 'מעבר חצייה', 'measure': 'נקודת מדידה'}[st['kind']], st.get('label')])), 'foot': st['foot'], 's': st['s']})
    stations.append({'id': 'gate', 'name': 'שער בית הספר', 'foot': gate, 's': cum[-1]})
    # the walk with each stop as a point of it
    pts = [(cum[i], line[i], None) for i in range(len(line) - 1)] + [(st['s'], st['foot'], st['id']) for st in stations]
    pts.sort(key=lambda x: x[0])
    walk, stop_at = [], {}
    for s, p, sid in pts:
        if walk and math.hypot(walk[-1][0] - p[0], walk[-1][1] - p[1]) < 0.5 and not sid: continue
        walk.append(p)
        if sid: stop_at[sid] = len(walk) - 1

    # ---- trees: her canopy shapes
    trees, canopies = [], []
    canopy = next(g for g in by['קרקע'].iter('{%s}g' % SVG) if len(list(g)) == 2 and list(g)[0].get('fill') == '#DCE7DA')
    for sp in subpaths(list(canopy)[0].get('d')):
        if len(sp) < 4: continue
        m2 = area(sp) / per_m ** 2
        if m2 >= 60: canopies.append([P(p) for p in thin(sp)])
        if m2 >= 200: trees.append({'at': P(centroid(sp)), 'm2': round(m2)})

    # ---- check against her own counts
    stats = {}
    pj = json.loads((src / 'parts.json').read_text())
    txt = json.dumps(pj, ensure_ascii=False)
    built = ROOT / 'src' / 'sheets' / 'schools' / f'{slug}.ts'
    t = built.read_text(); board = json.loads(t[t.index('= ') + 2:])['board']
    measure_rows = []
    for sec in board['sections']:
        for st in sec.get('stats', []): stats[st['label']] = st['value']
        measure_rows += [r for r in sec.get('points', []) if re.fullmatch(r'מ\d', r[0])]
    check = {}
    for kind, label in STAT.items():
        mine = sum(1 for o in objs if o['kind'] == kind and metres(o['at'], gate) <= 330)
        check[kind] = (mine, stats.get(label))
    print(slug, 'units/m', round(per_m, 3), 'walk', round(cum[-1]), 'm', 'stations', [s['id'] for s in stations])
    print('   mine within 330 m vs hers:', check, '| risk', sum(o['kind'] == 'risk' for o in objs), 'trees', len(trees), 'canopies', len(canopies))

    places = []
    cnt = {}
    for o in objs:
        cnt[o['kind']] = cnt.get(o['kind'], 0) + 1
        body = None
        if o['kind'] == 'measure' and o.get('label'):
            row = next((r for r in measure_rows if r[0] == o['label']), None)
            body = ' · '.join(row[1:]) if row else None
        places.append({'id': f"{o['kind']}{cnt[o['kind']]}", 'kind': o['kind'], 'title': ' '.join(filter(None, [TITLE[o['kind']], o.get('label')])), **({'body': body} if body else {}), 'at': P(o['at']), 'items': [],
                       'kinds': {'crossing': ['crossing'], 'site': ['construction'], 'playground': ['garden'], 'kinder': ['kinder']}.get(o['kind'], []),
                       **({'shape': [P(p) for p in o['shape']]} if o['shape'] else {})})
    # ---- her street names, each at the middle of its word and at its angle (the knowledge map writes them in its own hand)
    streets = []
    words = ROOT / 'public' / 'sheets' / slug / 'layer-map-texts.svg'
    if words.exists():
        t = words.read_text()
        g = re.search(r'<g transform="translate\(([-\d.]+) ([-\d.]+)\)">', t)
        gx, gy = (float(g.group(1)), float(g.group(2))) if g else (0.0, 0.0)
        for m in re.finditer(r'<text transform="translate\(([-\d.]+)(?: ([-\d.]+))?\)(?: rotate\(([-\d.]+)\))?"[^>]*font-size="([\d.]+)"[^>]*>\s*<tspan[^>]*y="([-\d.]+)"[^>]*>([^<]+)</tspan>', t):
            tx, ty, rot, fs, y0, name = float(m.group(1)), float(m.group(2) or 0), float(m.group(3) or 0), float(m.group(4)), float(m.group(5)), m.group(6).strip()
            wide = len(name) * fs * 0.5
            c, sn = math.cos(math.radians(rot)), math.sin(math.radians(rot))
            lx, ly = wide / 2, y0 - fs * 0.35
            fx, fy = gx + tx + lx * c - ly * sn, gy + ty + lx * sn + ly * c  # in the frame
            streets.append({'name': name, 'at': P((fx / k, (fy - 410) / k)), 'w': 0, 'rot': round(-rot, 1)})
    world = {
        'slug': slug, 'size': [round(float(doc.get('width')) * f, 1), round(float(doc.get('height')) * f, 1)],
        'gate': P(gate), 'rings': [round(r * f, 1) for r in rings],
        'streets': streets,
        'stations': [{'id': s['id'], 'name': s['name'], 'at': P(s['foot'])} for s in stations],
        'walk': [P(p) for p in walk], 'stopAt': stop_at, 'places': places,
        'trees': trees, 'canopies': canopies,
        # her own figures of what is near the gate, for the panels that count such things
        'figures': [{'label': l, 'value': stats[l]} for l in ('גינות משחקים', 'גני ילדים') if l in stats],
        'playgrounds': [{'name': '', 'equipment': '', 'at': p['at']} for p in places if p['kind'] == 'playground'],
        'kindergartens': [{'names': [''], 'at': p['at']} for p in places if p['kind'] == 'kinder'],
    }
    dst = ROOT / 'src' / 'sheets' / 'worlds' / f'{slug}.ts'
    dst.parent.mkdir(parents=True, exist_ok=True)
    var = re.sub(r'-(.)', lambda m: m.group(1).upper(), slug) + 'World'
    dst.write_text("// Written by scripts/sheets/build_world.py from Aya's map. Do not edit by hand.\nimport type { WorldData } from './types'\n\n"
                   f"export const {var}: WorldData = " + json.dumps(world, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    main(*sys.argv[1:3])
