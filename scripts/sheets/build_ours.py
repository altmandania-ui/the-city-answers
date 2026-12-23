#!/usr/bin/env python3
"""Our own layer for each school map: who is around on the way to school. Not Aya's: kept apart from her layers.

  python3 scripts/sheets/georef.py        first, once: ties each map to the grid
  python3 scripts/sheets/build_ours.py    add --fetch to pull the city's data again

From the city's GIS (gisn.tel-aviv.gov.il, IView2): businesses by use (layer 925), night-policy zones of leisure areas (575),
statistical areas with residents by age (512), police stations (595) and their areas (868).
From the police's open data (data.gov.il, "נתוני פשיעה"): cases of 2025 by statistical area and group of offence.
Nothing is estimated: marks and counts only. The businesses layer also carries each holder's name and id number; they are never
asked for (outFields names the use alone), so they are not in the raw download either. No sidewalk-width layer exists in the city's GIS.
Writes public/sheets/<slug>/ours-*.svg and src/sheets/oursData.ts.
"""
import json, math, sys, subprocess, urllib.parse, collections, pathlib, datetime
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from georef import fetch, ROOT

SRC = ROOT / 'scripts/sheets/sources/ours'
WIDTH = round(6533.9 * 3570 / 4768, 1); HEIGHT = 4056.6
# a "business" in the city's list that is no place anyone is at
NOT_A_PLACE = ['חדר טרנספורמציה', 'מחסנים כלליים', 'שטח קרקע שעיקר שימושו עם המבנה', 'קרקע תפוסה', 'שטחים טכניים', 'לא בשימוש', 'מגרש חניה', 'חניונים']
CLOSED = ['חנות סגורה', 'משרד סגור', 'תעשיה ומלאכה - סגור', 'יחידה סגורה']
AGES = [('g0to9', '0–9'), ('g10to19', '10–19'), ('g20to29', '20–29'), ('g30to39', '30–39'), ('g40to49', '40–49'), ('g50to59', '50–59'), ('g60to69', '60–69'), ('g70to79', '70–79'), ('g80up', '80+')]
CRIME_2025 = 'e311b6a1-be5a-4a82-8298-f3afbee07b6b'
TEAL, PLUM, NAVY = '#1F7A7A', '#7A4E9A', '#27407A'


def inside(p, ring):
    x, y = p; ok = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: ok = not ok
    return ok


def crime(area):
    """cases of the year in one statistical area. A row of the police's table is one offence of one case, so cases are counted by their id."""
    by, ids, off, name = collections.defaultdict(set), set(), 0, None
    while True:
        q = dict(resource_id=CRIME_2025, limit=5000, offset=off, filters=json.dumps({'StatisticAreaKod': 50000000 + area}), fields='FictiveIDNumber,StatisticGroup,StatisticArea')
        r = subprocess.run(['curl', '-s', '-m', '90', '-A', 'Mozilla/5.0', 'https://data.gov.il/api/3/action/datastore_search?' + urllib.parse.urlencode(q)], capture_output=True)
        d = json.loads(r.stdout)['result']
        for x in d['records']:
            by[x['StatisticGroup'] or 'לא ידוע'].add(x['FictiveIDNumber']); ids.add(x['FictiveIDNumber']); name = name or x['StatisticArea']
        off += len(d['records'])
        if off >= d['total'] or not d['records']:
            return dict(name=name, groups=sorted(((g, len(v)) for g, v in by.items()), key=lambda t: -t[1]), total=len(ids))


def pull(c):
    M = c['M']; cx, cy = c['centre']
    e0, n1 = cx + (0 - M[0][2]) / M[0][0], cy + (0 - M[1][2]) / M[1][1]
    e1, n0 = cx + (WIDTH - M[0][2]) / M[0][0], cy + (HEIGHT - M[1][2]) / M[1][1]
    env = (e0, n0, e1, n1)
    return dict(env=env, biz=fetch(925, env, 'shimush'), night=fetch(575, env, 'shem,t_sug'),
                stat=fetch(512, env, 'ms_ezor,shana,' + ','.join(k for k, _ in AGES) + ',sum_pop_all'),
                pol=fetch(595, (cx - 4000, cy - 4000, cx + 4000, cy + 4000), 'shem_mitkan'), area=fetch(868, env, 'shem_ezor'))


def svg(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" fill="none">{body}</svg>\n'


def main():
    calib = json.load(open(SRC / 'calib.json'))
    cache = SRC / 'pulled.json'
    pulled = json.load(open(cache)) if cache.exists() and '--fetch' not in sys.argv else {}
    worlds = {}
    for slug, c in calib.items():
        assert c['matched'] == c['of'] and c['worst'] < 1, (slug, c['matched'], c['of'], c['worst'])
        if slug not in pulled: pulled[slug] = pull(c)
        if 'crime' not in pulled[slug]: pulled[slug]['crime'] = {}
        d = pulled[slug]; M = c['M']; cx, cy = c['centre']
        to = lambda e, n: (M[0][0] * (e - cx) + M[0][1] * (n - cy) + M[0][2], M[1][0] * (e - cx) + M[1][1] * (n - cy) + M[1][2])
        t = (ROOT / f'src/sheets/worlds/school-{slug}.ts').read_text(); world = json.loads(t[t.index('= ') + 2:])
        gx, gy = world['gate']
        gate = (cx + (gx - M[0][2]) / M[0][0], cy + (gy - M[1][2]) / M[1][1])   # the fit has no turn
        on_map = lambda p: 0 <= p[0] <= WIDTH and 0 <= p[1] <= HEIGHT
        out = ROOT / f'public/sheets/school-{slug}'

        # businesses: one dot an address, bigger where several share it; closed ones as empty rings
        spots = collections.defaultdict(lambda: [0, 0]); uses = collections.Counter(); n_open = n_closed = 0
        for f in d['biz']:
            use = (f['attributes']['shimush'] or '').strip(); p = to(f['geometry']['x'], f['geometry']['y'])
            if not on_map(p) or any(use.startswith(x) for x in NOT_A_PLACE): continue
            key = (round(p[0] / 16) * 16, round(p[1] / 16) * 16)
            if use in CLOSED: spots[key][1] += 1; n_closed += 1
            else: spots[key][0] += 1; n_open += 1; uses[use] += 1
        dots = ''.join(f'<circle cx="{x}" cy="{y}" r="{round(min(12 + 4 * math.sqrt(a - 1), 30), 1)}" fill="{TEAL}" stroke="#fff" stroke-width="3"/>' for (x, y), (a, b) in sorted(spots.items()) if a)
        rings = ''.join(f'<circle cx="{x}" cy="{y}" r="12" fill="#fff" stroke="{TEAL}" stroke-width="4.5"/>' for (x, y), (a, b) in sorted(spots.items()) if b and not a)
        (out / 'ours-business.svg').write_text(svg(dots)); (out / 'ours-closed.svg').write_text(svg(rings))

        # night policy zones. A polygon's first ring is its outline and the others are holes in it
        zones, hours = '', collections.Counter(); at_gate = None
        for f in d['night']:
            limit = f['attributes']['t_sug'].strip(); rings = f['geometry']['rings']
            if sum(inside(gate, r) for r in rings) % 2: at_gate = limit
            seen = False
            for ring in rings:
                pts = [to(x, y) for x, y in ring]
                # on the map if a corner of it is, or if it wraps the whole map
                if not (any(on_map(p) for p in pts) or inside((WIDTH / 2, HEIGHT / 2), pts)): continue
                seen = True
                zones += f'<path d="M{" L".join(f"{round(x, 1)} {round(y, 1)}" for x, y in pts)}Z" fill="{PLUM}" fill-opacity="0.10" stroke="{PLUM}" stroke-width="5" stroke-dasharray="22 14"/>'
            if seen: hours[limit] += 1
        (out / 'ours-night.svg').write_text(svg(zones))

        # police: the nearest station in a straight line from the gate, drawn if it stands on the map
        near = min(d['pol'], key=lambda f: math.hypot(f['geometry']['x'] - gate[0], f['geometry']['y'] - gate[1]))
        dist = math.hypot(near['geometry']['x'] - gate[0], near['geometry']['y'] - gate[1])
        marks = ''
        for f in d['pol']:
            x, y = to(f['geometry']['x'], f['geometry']['y'])
            if on_map((x, y)): marks += f'<rect x="{round(x - 13, 1)}" y="{round(y - 13, 1)}" width="26" height="26" rx="4" fill="{NAVY}" stroke="#fff" stroke-width="2.4"/>'
        (out / 'ours-police.svg').write_text(svg(marks))
        station_area = next((f['attributes']['shem_ezor'] for f in d['area'] if any(inside(gate, r) for r in f['geometry']['rings'])), None)

        # residents by age and police cases, for the statistical area the gate stands in
        st = next(f for f in d['stat'] if any(inside(gate, r) for r in f['geometry']['rings']))['attributes']
        key = str(st['ms_ezor'])
        if key not in d['crime']: d['crime'][key] = crime(st['ms_ezor'])
        cr = d['crime'][key]
        worlds[f'school-{slug}'] = dict(
            businesses=dict(open=n_open, closed=n_closed, top=uses.most_common(5)),
            night=dict(atGate=at_gate, onMap=sorted(hours)),
            police=dict(station=near['attributes']['shem_mitkan'].strip(), metres=int(round(dist, -1)), onMap=bool(marks), area=station_area),
            ages=dict(area=st['ms_ezor'], year=st['shana'], total=st['sum_pop_all'], bands=[[label, st[k]] for k, label in AGES]),
            # the police count by the statistics bureau's areas; the city has split some of them further (four-digit codes), and those have no match
            crime=dict(year=2025, total=cr['total'], groups=cr['groups'], name=cr['name']) if cr['total'] else None,
        )
        print(slug, json.dumps(worlds[f'school-{slug}'], ensure_ascii=False)[:420])
    json.dump(pulled, open(cache, 'w'), ensure_ascii=False)
    day = datetime.date.today().strftime('%-d.%-m.%Y')
    (ROOT / 'src/sheets/oursData.ts').write_text(
        '// Written by scripts/sheets/build_ours.py: our own layer for each school map (not Aya\'s). Counts as the sources give them.\n'
        f'export const OURS_PULLED = {json.dumps(day)}\n'
        'export type Ours = {\n  businesses: { open: number; closed: number; top: [string, number][] }\n  night: { atGate: string | null; onMap: string[] }\n'
        '  police: { station: string; metres: number; onMap: boolean; area: string | null }\n  ages: { area: number; year: number; total: number; bands: [string, number][] }\n'
        '  crime: { year: number; total: number; groups: [string, number][]; name: string } | null\n}\n'
        f'export const OURS: Record<string, Ours> = {json.dumps(worlds, ensure_ascii=False, indent=1)}\n')


if __name__ == '__main__':
    main()
