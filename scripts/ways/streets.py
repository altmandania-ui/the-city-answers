# The width of the sidewalk before every house of Tel Aviv that lies near a school: public/ways/streets.json, asked by street and number
# in "בדיקה ברחוב" (src/instreet).
#   python3 streets.py    in the working folder: asm.pkl (asm.py), c_lines.pkl (cityland.py), and the city's addresses (IView2, layer 527)
# Every measured stretch gets the name of the street line that it runs beside. A house gets the nearest stretch of its own street, up to
# 40 m away; a house with none is left out. Widths are tenths of a metre, 0: too covered to be measured.
#   {street: [house, width, house, width, ...]}
import json, math, os, pickle, subprocess, urllib.parse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from shapely import STRtree
from shapely.geometry import LineString, Point

LAYER = 'https://gisn.tel-aviv.gov.il/arcgis/rest/services/IView2/MapServer/527/query?'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/ways/streets.json')

def page(offset):
    q = dict(where='1=1', outSR=2039, outFields='t_rechov,ms_bayit', orderByFields='oid_ktovet', resultOffset=offset, resultRecordCount=1000, f='json')
    for _ in range(4):
        try:
            return json.loads(subprocess.run(['curl', '-s', '--compressed', '-m', '40', LAYER + urllib.parse.urlencode(q)], capture_output=True).stdout)['features']
        except (ValueError, KeyError):
            pass
    raise SystemExit(f'the city did not answer at {offset}')

if not os.path.exists('addr.pkl'):
    with ThreadPoolExecutor(6) as ex:
        found = [f for p in ex.map(page, range(0, 53000, 1000)) for f in p]
    pickle.dump([(f['attributes']['t_rechov'], f['attributes']['ms_bayit'], f['geometry']['x'], f['geometry']['y']) for f in found if isinstance(f.get('geometry', {}).get('x'), (int, float))], open('addr.pkl', 'wb'))
homes = pickle.load(open('addr.pkl', 'rb'))
lines = [(f['attributes']['t_rechov'], LineString(p)) for f in pickle.load(open('c_lines.pkl', 'rb')) for p in f['geometry']['paths'] if len(p) > 1]
walks = pickle.load(open('asm.pkl', 'rb'))[1]
near = STRtree([l for _, l in lines])

def way(line, at):
    a, b = line.interpolate(max(0, at - 4)), line.interpolate(min(line.length, at + 4))
    return math.atan2(b.y - a.y, b.x - a.x)
def name(walk):
    mid = walk.interpolate(0.5, normalized=True)
    dirw, best = way(walk, walk.length / 2), (28, None)
    for j in near.query(mid.buffer(28)):
        n, l = lines[j]
        if not n: continue
        turn = abs(math.sin(way(l, l.project(mid)) - dirw))  # 0: side by side
        d = mid.distance(l) + turn * 25
        if d < best[0]: best = (d, n)
    return best[1]
by = defaultdict(list)
for level, _, w, m in walks:
    n = name(m)
    if n: by[n].append((m, round(w * 10) if level else 0))
out = defaultdict(dict)
for street, house, x, y in homes:
    if not street or not house: continue
    p = Point(x, y)
    d, w = min(((m.distance(p), w) for m, w in by.get(street, [])), default=(99, 0), key=lambda v: v[0])
    if d <= 40 and (house not in out[street] or not out[street][house]): out[street][house] = w
data = {s: [c for h in sorted(v) for c in (h, v[h])] for s, v in sorted(out.items()) if v}
json.dump(data, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
n = sum(len(v) // 2 for v in data.values())
print(len(data), 'streets,', n, 'houses,', sum(1 for v in data.values() for w in v[1::2] if w), 'with a width;', os.path.getsize(OUT) // 1024, 'KB')
