# The lamp posts around every school, from the city's own layer of them (IView2, layer 543 "עמודי מאור").
#   python3 lamps.py pos.pkl   pos.pkl: the schools' points on the grid, as for exp.py
# Writes public/lamps/<school>.json: tenths of a metre from the school's point, x to the east and y to the north, one after the other.
#   posts: poles that carry a lamp.  wall: lamps that the city lists as fixed to a wall ("בתוך קיר").
# A pole that the city lists with no lamp on it (an electricity pole) is left out.
import datetime, json, os, pickle, subprocess, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor
LAYER = 'https://gisn.tel-aviv.gov.il/arcgis/rest/services/IView2/MapServer/543/query?'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/lamps')

def page(offset):
    q = dict(where='1=1', outSR=2039, outFields='oid_amud,t_sug,ms_panasim', orderByFields='oid_amud', resultOffset=offset, resultRecordCount=2000, f='json')
    for _ in range(3):
        try:
            return json.loads(subprocess.run(['curl', '-s', '--compressed', '-m', '40', LAYER + urllib.parse.urlencode(q)], capture_output=True).stdout)['features']
        except (ValueError, KeyError):
            pass
    raise SystemExit(f'the city did not answer at {offset}')

with ThreadPoolExecutor(6) as ex:
    found = [f for p in ex.map(page, range(0, 60000, 2000)) for f in p]
lamps = [(f['geometry']['x'], f['geometry']['y'], f['attributes']['t_sug'] == 'בתוך קיר') for f in found
         if isinstance(f.get('geometry', {}).get('x'), (int, float)) and f['attributes']['ms_panasim'] != 0]
schools = pickle.load(open(sys.argv[1], 'rb'))
today = datetime.date.today().isoformat()
os.makedirs(OUT, exist_ok=True)
few = []
for i, (x, y) in schools.items():
    # ארנון's own maps reach further than the 330 m of the others
    w, e, s, n = (-380, 560, -395, 415) if i == '30015' else (-332, 332, -332, 332)
    near = [(round((a - x) * 10), round((b - y) * 10), wall) for a, b, wall in lamps if w <= a - x <= e and s <= b - y <= n]
    d = dict(pulled=today, posts=[c for a, b, wall in near if not wall for c in (a, b)], wall=[c for a, b, wall in near if wall for c in (a, b)])
    json.dump(d, open(f'{OUT}/{i}.json', 'w'), separators=(',', ':'))
    if len(near) < 40: few.append((i, len(near)))
print(len(found), 'poles,', len(lamps), 'with a lamp;', len(schools), 'schools; few lamps:', few)
