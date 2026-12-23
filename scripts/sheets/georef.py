#!/usr/bin/env python3
"""Ties one of Aya's school maps to real-world coordinates (Israel TM grid, EPSG 2039).

Her map has no coordinates of its own. Her shelters, security cameras and defibrillators came from the city's GIS, so the same
city layers are fetched and matched to her marks; the fit is an affine map from grid metres to the knowledge map's units.
Her view is tilted: east-west is 7.4 units a metre, north-south is 0.74 of that. All six schools fit with every mark matched,
under half a metre.

  python3 scripts/sheets/georef.py            prints the fit of each school, writes scripts/sheets/sources/ours/calib.json
"""
import json, re, math, sys, subprocess, urllib.parse, pathlib, collections
ROOT = pathlib.Path(__file__).resolve().parents[2]
B = 'https://gisn.tel-aviv.gov.il/arcgis/rest/services/IView2/MapServer'
K = 1.164062 * 6533.9 / 4768  # layer path units -> world units
def fetch(layer, env, fields='OBJECTID'):
    out, off = [], 0
    while True:
        q = dict(where='1=1', geometry=','.join(map(str, env)), geometryType='esriGeometryEnvelope', inSR=2039, outSR=2039, spatialRel='esriSpatialRelIntersects', outFields=fields, returnGeometry='true', resultOffset=off, f='json')
        r = subprocess.run(['curl', '-s', '--compressed', '-m', '60', f'{B}/{layer}/query?' + urllib.parse.urlencode(q)], capture_output=True)
        d = json.loads(r.stdout)
        if 'error' in d: raise SystemExit(str(d['error'])[:300])
        out += d['features']
        if not d.get('exceededTransferLimit'): return out
        off += len(d['features'])
def aya(slug, key):
    p = ROOT / f'public/sheets/school-{slug}/layer-{key}.svg'
    if not p.exists(): return []
    pts = []
    for d in re.findall(r' d="([^"]*)"', p.read_text()):
        for sp in d.split('M')[1:]:
            n = [float(v) for v in re.findall(r'-?\d+\.?\d*', sp)]
            # H/V commands give single numbers: take the start point and the extent by scanning commands
            toks = re.findall(r'[LHVCZ]|-?\d+\.?\d*', sp)
            x, y = float(toks[0]), float(toks[1]); xs, ys = [x], [y]; i = 2; c = 'L'
            while i < len(toks):
                t = toks[i]
                if t in 'LHVCZ': c = t; i += 1; continue
                if c == 'H': x = float(t); i += 1
                elif c == 'V': y = float(t); i += 1
                else: x, y = float(t), float(toks[i + 1]); i += 2
                xs.append(x); ys.append(y)
            pts.append(((min(xs) + max(xs)) / 2 * K, (min(ys) + max(ys)) / 2 * K))
    return pts
# a point near each school, only to know where to look (the city's school layer; דיזנגוף's map is the same quarter as נופים)
SCHOOL = {'arnon': (179842, 666214), 'kochav-hatzafon': (179996, 667647), 'shapira': (179326, 662278), 'bialik': (178703, 662608), 'nofim': (179096, 661255), 'dizengoff': (179096, 661255)}
PAIRS = [('shelters', 592, 'oid_mitkan'), ('cameras', 506, 'oid_matzlema'), ('defib', 478, 'oid')]
def solve3(rows, rhs):
    # least squares for 3 unknowns
    A = [[sum(r[i] * r[j] for r in rows) for j in range(3)] for i in range(3)]; b = [sum(r[i] * v for r, v in zip(rows, rhs)) for i in range(3)]
    for i in range(3):
        p = A[i][i]
        for j in range(i + 1, 3):
            f = A[j][i] / p
            A[j] = [a - f * c for a, c in zip(A[j], A[i])]; b[j] -= f * b[i]
    x = [0, 0, 0]
    for i in (2, 1, 0): x[i] = (b[i] - sum(A[i][j] * x[j] for j in range(i + 1, 3))) / A[i][i]
    return x
def fit(slug, centre=None):
    cx, cy = centre or SCHOOL[slug]; env = (cx - 1300, cy - 1300, cx + 1300, cy + 1300)
    A, G = [], []
    for key, layer, fld in PAIRS:
        A += [(key, p) for p in aya(slug, key)]
        G += [(key, (f['geometry']['x'] - cx, f['geometry']['y'] - cy)) for f in fetch(layer, env, fld) if f.get('geometry')]
    best = None
    for ky in [k / 1000 for k in range(700, 781, 4)]:
        votes = collections.Counter()
        for ka, a in A:
            for kg, g in G:
                if ka == kg: votes[(round((a[0] - 7.4 * g[0]) / 15), round((a[1] + 7.4 * ky * g[1]) / 15))] += 1
        top = votes.most_common(2)
        if not best or top[0][1] > best[0]: best = (top[0][1], ky, top[0][0][0] * 15, top[0][0][1] * 15, top[1][1])
    n, turn, tx, ty, second = best
    M = [[7.4, 0, tx], [0, -7.4 * turn, ty]]  # world = M · (E, N, 1), E N relative to the centre
    ap = lambda g: (M[0][0] * g[0] + M[0][1] * g[1] + M[0][2], M[1][0] * g[0] + M[1][1] * g[1] + M[1][2])
    for cut in (30, 20, 12, 12):
        m = []
        for ka, a in A:
            cand = min(((math.hypot(a[0] - ap(g)[0], a[1] - ap(g)[1]), g) for kg, g in G if kg == ka), default=None)
            if cand and cand[0] < cut: m.append((ka, a, cand[1]))
        rows = [(g[0], g[1], 1) for _, a, g in m]
        M = [solve3(rows, [a[0] for _, a, g in m]), solve3(rows, [a[1] for _, a, g in m])]
    res = sorted(math.hypot(a[0] - ap(g)[0], a[1] - ap(g)[1]) / 7.4 for _, a, g in m)
    sx = math.hypot(M[0][0], M[1][0]); sy = math.hypot(M[0][1], M[1][1])
    by = collections.Counter(k for k, _, _ in m); tot = collections.Counter(k for k, _ in A)
    print(f"{slug}: first vote {n} (next {second}) at squash {turn}; matched {len(m)} of {len(A)} ({', '.join(f'{k} {by[k]}/{tot[k]}' for k in tot)}); scale east {sx:.3f} north {sy:.3f}; turn {math.degrees(math.atan2(M[1][0], M[0][0])):.2f} deg; error median {res[len(res)//2]:.2f} m, 90% {res[int(len(res)*.9)]:.2f} m, worst {res[-1]:.2f} m")
    return dict(centre=[cx, cy], M=M, matched=len(m), of=len(A), median=res[len(res)//2], worst=res[-1])


if __name__ == '__main__':
    out = {slug: fit(slug) for slug in sys.argv[1:] or SCHOOL}
    (ROOT / 'scripts/sheets/sources/ours').mkdir(parents=True, exist_ok=True)
    json.dump(out, open(ROOT / 'scripts/sheets/sources/ours/calib.json', 'w'), indent=1)
