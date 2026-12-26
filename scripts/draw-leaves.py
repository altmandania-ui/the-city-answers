"""Draws the sprays of leaves that the trees of the 3D walk are made of: public/materials/trees/leaves.webp, the two upper rows.
The lower row (palms) is kept as it is. A square of the sheet is about a metre of branches, so a ficus leaf is 7 cm there, as it is
in the street.   python3 scripts/draw-leaves.py
"""
import math, random, colorsys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

FILE = Path(__file__).parent.parent / 'public/materials/trees/leaves.webp'
N, K = 512, 3
G = N * K
R = random.Random(7)

def rgb(h, s, l):
    r, g, b = colorsys.hls_to_rgb((h % 360) / 360, min(1, max(0, l)), min(1, max(0, s)))
    return int(r * 255), int(g * 255), int(b * 255)

def leaf(d, x, y, a, long, wide, col, point=1.0):
    """one leaf from its stalk outwards: two halves that take the light differently, and the rib between them"""
    h, s, l = col
    ca, sa = math.cos(a), math.sin(a)
    def side(k):
        out = [(0, 0)]
        for i in range(1, 8):
            t = i / 8
            w = math.sin(math.pi * t ** (0.72 * point)) ** 0.85 * wide / 2 * k
            out.append((t * long, w))
        return out + [(long, 0)]
    put = lambda ps: [(x + u * ca - v * sa, y + u * sa + v * ca) for u, v in ps]
    lit = math.sin(a) * 0.5 + 0.5
    d.polygon(put(side(1)), fill=rgb(h, s, l * (1.13 if lit < 0.5 else 0.88)) + (255,))
    d.polygon(put(side(-1)), fill=rgb(h, s, l * (0.88 if lit < 0.5 else 1.13)) + (255,))
    d.line(put([(0, 0), (long * 0.92, 0)]), fill=rgb(h - 6, s * 0.75, l * 1.4) + (255,), width=max(1, int(K * 0.7)))

def twigs(count, reach, bend=0.5):
    """branches from the middle, each with side shoots; the points come with their direction and how far out they are"""
    c, out = G / 2, []
    for i in range(count):
        a = i / count * math.tau + R.uniform(-0.45, 0.45)
        long = G / 2 * reach * R.uniform(0.5, 1.0)
        curve = R.uniform(-bend, bend)
        line, x, y = [], c, c
        for j in range(25):
            t = j / 24
            line.append((x, y, a + curve * t, t))
            x += math.cos(a + curve * t) * long / 24
            y += math.sin(a + curve * t) * long / 24
        out.append(line)
        for j in (7, 11, 15, 19):
            for k in (-1, 1):
                if R.random() < 0.38: continue
                x, y, b, t = line[j]
                b += k * R.uniform(0.55, 0.95)
                shoot, m = [], long * (1 - t) * R.uniform(0.45, 0.8) + G * 0.02
                for q in range(9):
                    shoot.append((x, y, b, t + (1 - t) * q / 8))
                    x += math.cos(b) * m / 8
                    y += math.sin(b) * m / 8
                out.append(shoot)
    return out

def spray(kind):
    im = Image.new('RGBA', (G, G), (0, 0, 0, 0))
    spec = dict(
        ficus=(7, 0.96, 34, 0.50, (96, 0.30, 0.215), 1.0),
        broad=(6, 0.92, 46, 0.66, (93, 0.31, 0.25), 0.9),
        heart=(6, 0.94, 42, 0.70, (84, 0.36, 0.30), 0.72),
        olive=(7, 0.95, 36, 0.24, (92, 0.12, 0.36), 1.0),
    )
    if kind in spec:
        count, reach, long, ratio, (h, s, l), point = spec[kind]
        # the ones behind are dark, the ones in front have the light
        for depth in (0, 1, 2):
            layer = Image.new('RGBA', (G, G), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            for line in twigs(count - depth, reach * (1 - depth * 0.08)):
                d.line([(p[0], p[1]) for p in line], fill=rgb(32, 0.18, 0.2 + depth * 0.04) + (255,), width=K * 2 if len(line) > 10 else K)
                step = 1 if len(line) < 10 else 2
                for j in range(2, len(line), step):
                    x, y, a, t = line[j]
                    if t < 0.1: continue
                    for k in (-1, 1):
                        if R.random() < 0.34: continue
                        young = max(0, t - 0.72) * 2.4 if R.random() < 0.55 else 0
                        hue = h + R.uniform(-9, 9) - young * 16
                        lum = l * (0.58 + depth * 0.21) * R.uniform(0.82, 1.2) * (1 + young * 0.55)
                        if kind == 'olive' and R.random() < 0.35: lum *= 1.35
                        leaf(d, x, y, a + k * R.uniform(0.35, 1.0), long * K * R.uniform(0.72, 1.08), long * K * ratio * R.uniform(0.8, 1.1), (hue, s * R.uniform(0.8, 1.15), lum), point)
                x, y, a, t = line[-1]
                leaf(d, x, y, a, long * K, long * K * ratio, (h - 8, s, l * (0.7 + depth * 0.25)), point)
            im.alpha_composite(layer)
        return im
    # feathered leaves: a rib, smaller ribs along it, and on them rows of leaflets a centimetre long; needles are the same, thinner
    needle = kind == 'needle'
    for depth in (0, 1, 2):
        layer = Image.new('RGBA', (G, G), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        n = 6 - depth
        for i in range(n):
            a = i / n * math.tau + R.uniform(-0.3, 0.3) + depth
            long, c, curve = G * 0.45 * R.uniform(0.6, 1.05), G / 2, R.uniform(-0.5, 0.5)
            x, y = c, c
            h, s, l = (112, 0.2, 0.2) if needle else (86 + R.uniform(-8, 8), 0.34, 0.27)
            l *= (0.62 + depth * 0.2) * R.uniform(0.85, 1.15)
            for j in range(23):
                t, b = j / 22, a + curve * j / 22
                nx, ny = x + math.cos(b) * long / 22, y + math.sin(b) * long / 22
                d.line([(x, y), (nx, ny)], fill=rgb(50, 0.25, 0.24) + (255,), width=K * 2)
                x, y = nx, ny
                if t < 0.1 or R.random() < 0.08: continue
                pinna = long * 0.27 * math.sin(math.pi * min(1, 0.16 + t * 0.8)) * R.uniform(0.85, 1.1)
                for k in (-1, 1):
                    e = b + k * R.uniform(0.85, 1.1)
                    ce, se = math.cos(e), math.sin(e)
                    m = max(5, int(pinna / (K * (3.2 if needle else 6.4))))
                    for q in range(1, m):
                        u, v = x + ce * pinna * q / m, y + se * pinna * q / m
                        z = K * (17 if needle else 8.6) * (1 - 0.45 * q / m)
                        for o in (-1, 1):
                            f = e + o * (0.5 if needle else 1.1)
                            tone = rgb(h + R.uniform(-5, 5), s, l * R.uniform(0.82, 1.24)) + (255,)
                            if needle: d.line([(u, v), (u + math.cos(f) * z, v + math.sin(f) * z)], fill=tone, width=K)
                            else: d.ellipse([u + math.cos(f) * z * 0.5 - z * 0.42, v + math.sin(f) * z * 0.5 - z * 0.42, u + math.cos(f) * z * 0.5 + z * 0.42, v + math.sin(f) * z * 0.5 + z * 0.42], fill=tone)
        im.alpha_composite(layer)
    # in September little is left of the bloom
    if kind in ('jacaranda', 'flame'):
        d = ImageDraw.Draw(im)
        h, s, l = (264, 0.42, 0.56) if kind == 'jacaranda' else (8, 0.78, 0.45)
        for _ in range(5):
            a, r = R.uniform(0, math.tau), G * R.uniform(0.2, 0.4)
            cx, cy = G / 2 + math.cos(a) * r, G / 2 + math.sin(a) * r
            for _ in range(15):
                x, y, z = cx + R.gauss(0, G * 0.022), cy + R.gauss(0, G * 0.022), K * R.uniform(5, 9)
                d.ellipse([x - z, y - z * 0.8, x + z, y + z * 0.8], fill=rgb(h + R.uniform(-8, 8), s, l * R.uniform(0.72, 1.25)) + (255,))
    return im

def bled(im):
    """small, and with the colour of the leaves carried on under what is clear, so that no edge is pale or black"""
    a = np.asarray(im.resize((N, N), Image.LANCZOS).convert('RGBA')).astype(np.float32)
    big = np.asarray(im).astype(np.float32)
    w = big[..., 3:] / 255
    small = (big[..., :3] * w).reshape(N, K, N, K, 3).sum((1, 3)) / np.maximum(w.reshape(N, K, N, K, 1).sum((1, 3)), 1e-3)
    al = w.reshape(N, K, N, K, 1).mean((1, 3))
    col, cov = small * al, al.copy()
    out, have = small.copy(), al[..., 0] > 0.02
    for r in (4, 8, 16, 32, 64, 128):
        q = N // r
        c, v = col.reshape(q, r, q, r, 3).sum((1, 3)), cov.reshape(q, r, q, r, 1).sum((1, 3))
        wide = np.repeat(np.repeat(c / np.maximum(v, 1e-4), r, 0), r, 1)
        fill = (~have) & (np.repeat(np.repeat(v[..., 0], r, 0), r, 1) > 0.2)
        out[fill] = wide[fill]
        have |= fill
    out[~have] = col.sum((0, 1)) / cov.sum()
    return np.concatenate([out, al * 255], -1).clip(0, 255).astype(np.uint8)

sheet = np.asarray(Image.open(FILE).convert('RGBA')).copy()
for i, kind in enumerate(['ficus', 'broad', 'heart', 'olive', 'fern', 'jacaranda', 'flame', 'needle']):
    x, y = i % 4 * N, i // 4 * N
    was = sheet[y:y + N, x:x + N]
    new = bled(spray(kind))
    m = lambda s: (s[..., :3] * (s[..., 3:] / 255.0)).sum((0, 1)) / (s[..., 3].sum() / 255.0)
    print(kind, 'was', m(was).round(), 'cover', round(was[..., 3].mean() / 255, 2), 'now', m(new).round(), round(new[..., 3].mean() / 255, 2))
    sheet[y:y + N, x:x + N] = new
Image.fromarray(sheet).save(FILE, 'WEBP', quality=88, method=6, exact=True, alpha_quality=95)
print(FILE.stat().st_size)
