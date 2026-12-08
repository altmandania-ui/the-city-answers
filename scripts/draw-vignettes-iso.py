# Draws the board's vignettes in the catalog's language (public/catalog/*.svg, from the Figma frame "פרטים · קטלוג איזומטרי"):
# isometric, one thin warm-grey line, flat fills, white volumes; what the city adds is drawn in the catalog's accent colours,
# so the change reads at a glance. The child and adult figures are the catalog's own (scripts/iso/catalog-figure.json,
# taken from public/catalog/2.svg). Same file names and viewBoxes as before, so the board takes them as they are.
# Run: python3 scripts/draw-vignettes-iso.py   (replaces scripts/draw-vignettes.ts as the source of public/illustrations)
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'illustrations')
FIG = json.load(open(os.path.join(ROOT, 'scripts', 'iso', 'catalog-figure.json')))

DAY = dict(ink='#5B5752', top='#FBF9F4', front='#F2EEE7', side='#E7E1D7', ground='#F6F2EA', road=('#E2DED6', '#D3CEC4', '#C9C3B8'),
           stone=('#EEE9E0', '#E3DDD2', '#D8D1C4'), glass=('#E3ECEF', '#D5E2E7', '#C8D8DE'), dark='#8C877F', chalk='#FFFFFF')
NIGHT = dict(ink='#B7BCC6', top='#4B505C', front='#424753', side='#393E49', ground='#3A3F4A', road=('#30343D', '#2B2F37', '#262A31'),
             stone=('#4B505C', '#454A55', '#3F444E'), glass=('#3F4A55', '#3A444F', '#353E48'), dark='#22252B', chalk='#DADDE3')
YELLOW = ('#FBE58B', '#F0CF5A', '#D9B23E')
GREEN = ('#D0E1CE', '#BCD6BE', '#9FC2A4')
PINK = ('#F2C3C6', '#EAA3A8', '#DC7880')
LIT = ('#FFF2B3', '#FBE58B', '#F0CF5A')
RED = '#DC7880'

C30, S30 = math.cos(math.radians(30)), 0.5
THIN = 0.55  # line weight on the board, to sit with the catalog's own drawings


class Pic:
    def __init__(self, pal):
        self.pal = pal
        self.items = []  # (svg, [projected points])

    def P(self, x, y, z):
        return ((x - y) * C30, (x + y) * S30 - z)

    def _poly(self, pts, fill, stroke=True, dash=None, sw=1.0, op=1):
        sw = sw * THIN
        d = ' '.join(f'{a:.2f},{b:.2f}' for a, b in pts)
        st = f' stroke="{self.pal["ink"]}" stroke-width="{sw}" vector-effect="non-scaling-stroke" stroke-linejoin="round"' if stroke else ''
        if dash:
            st += f' stroke-dasharray="{dash}"'
        f = fill if fill else 'none'
        self.items.append((f'<polygon points="{d}" fill="{f}"{" fill-opacity=%s" % op if op != 1 else ""}{st}/>', pts))

    def box(self, x, y, z, w, d, h, tones=None, sw=1.0):
        t, fr, sd = tones or (self.pal['top'], self.pal['front'], self.pal['side'])
        P = self.P
        self._poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], fr, sw=sw)
        self._poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], sd, sw=sw)
        self._poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], t, sw=sw)

    def ground(self, x, y, w, d, z, fill, **k):
        P = self.P
        self._poly([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)], fill, **k)

    def front(self, x0, x1, z0, z1, y, fill, **k):  # a rectangle on a face that looks down-left (y = const)
        P = self.P
        self._poly([P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)], fill, **k)

    def side(self, y0, y1, z0, z1, x, fill, **k):  # a rectangle on a face that looks down-right (x = const)
        P = self.P
        self._poly([P(x, y0, z0), P(x, y1, z0), P(x, y1, z1), P(x, y0, z1)], fill, **k)

    def front_circle(self, cx, cz, r, y, fill, n=28, **k):
        self._poly([self.P(cx + r * math.cos(2 * math.pi * i / n), y, cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)], fill, **k)

    def ground_circle(self, cx, cy, r, z, fill, n=28, **k):
        self._poly([self.P(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n), z) for i in range(n)], fill, **k)

    def tree(self, x, y, h=14, r=6):
        # a trunk and a flat round crown, as a planted thing in the catalog would be drawn
        self.box(x - 0.6, y - 0.6, 0, 1.2, 1.2, h - r * 0.6, (self.pal['side'], self.pal['side'], self.pal['side']))
        cx, cy = self.P(x, y, h)
        rr = r * 1.15
        self.items.append((f'<ellipse cx="{cx:.2f}" cy="{cy:.2f}" rx="{rr:.2f}" ry="{rr * 0.86:.2f}" fill="{GREEN[1] if self.pal is DAY else "#4F6656"}" stroke="{self.pal["ink"]}" stroke-width="{0.55}" vector-effect="non-scaling-stroke"/>',
                           [(cx - rr, cy - rr), (cx + rr, cy + rr)]))

    def figure(self, x, y, z, h, adult=False):
        b = FIG['child']['bbox']
        k = h / (b[3] - b[1])
        fx, fy = self.P(x, y, z)
        g = FIG['child']['svg']
        if adult:
            g = g.replace('#E0A33A', '#BFB7AA')
        w = (b[2] - b[0]) * k
        self.items.append((f'<g transform="translate({fx - (b[0] + b[2]) / 2 * k:.2f} {fy - b[3] * k:.2f}) scale({k:.4f})">{g}</g>',
                           [(fx - w / 2, fy - h), (fx + w / 2, fy)]))

    def note(self, x, y, z, s=2.2):
        # a sung note, drawn as the catalog draws small marks: a filled head and a stem
        cx, cy = self.P(x, y, z)
        self.items.append((f'<g fill="{self.pal["ink"]}"><ellipse cx="{cx:.2f}" cy="{cy:.2f}" rx="{s:.2f}" ry="{s * 0.75:.2f}"/>'
                           f'<rect x="{cx + s * 0.8:.2f}" y="{cy - s * 4:.2f}" width="{s * 0.35:.2f}" height="{s * 4:.2f}"/></g>', [(cx - s, cy - 4 * s), (cx + s, cy + s)]))

    def line(self, pts, colour=None, sw=1.4, dash=None):
        sw = sw * THIN
        d = ' '.join(f'{a:.2f},{b:.2f}' for a, b in (self.P(*p) for p in pts))
        ds = f' stroke-dasharray="{dash}"' if dash else ''
        self.items.append((f'<polyline points="{d}" fill="none" stroke="{colour or self.pal["ink"]}" stroke-width="{sw}" vector-effect="non-scaling-stroke" stroke-linecap="round"{ds}/>',
                           [self.P(*p) for p in pts]))

    def svg(self, W, H, title, pad=6):
        xs = [p[0] for _, pts in self.items for p in pts]
        ys = [p[1] for _, pts in self.items for p in pts]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        k = min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0))
        tx = (W - (x1 - x0) * k) / 2 - x0 * k
        ty = (H - (y1 - y0) * k) / 2 - y0 * k
        body = ''.join(s for s, _ in self.items)
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">\n<!-- {title}. Drawn by scripts/draw-vignettes-iso.py '
                f'in the catalog\'s isometric language. Replace freely: keep the file name and the viewBox. -->\n'
                f'<g transform="translate({tx:.2f} {ty:.2f}) scale({k:.4f})">{body}</g>\n</svg>\n')


BIG, SMALL = (240, 180), (160, 120)


def sidewalk(p, x, y, w, d):
    p.box(x, y, 0, w, d, 1.2)


def road(p, x, y, w, d):
    p.ground(x, y, w, d, 0, p.pal['road'][0])


# ------------------------------------------------------------------------------------------------------------------
def door(p, s):
    road(p, -14, 40, 88, 14)
    sidewalk(p, -14, 24, 88, 16)
    p.box(0, 0, 0, 60, 24, 44)
    for x in (8, 44):
        p.front(x, x + 8, 24, 34, 24, p.pal['glass'][1])
    p.front(26, 35, 1.2, 21, 24, p.pal['glass'][0] if s != 'night' else LIT[1])
    if s in ('responsive', 'night'):
        tone = YELLOW if s == 'responsive' else LIT
        p.ground(-14, 31, 88, 1.6, 1.25, tone[1])
        if s == 'responsive':
            for i in range(6):
                p.ground(-10 + i * 14, 30, 5, 3.6, 1.3, tone[2])
    if s == 'shabbat':
        p.box(52, 33, 1.2, 9, 4, 1.4)  # bench seat
        p.box(-8, 30, 1.2, 6, 5, 4, YELLOW)  # the open toy box
        p.line([(4, 34, 1.3), (8, 31, 1.3), (12, 35, 1.3), (16, 32, 1.3)], p.pal['chalk'], 2.2)
    if s == 'today':
        p.figure(37, 29, 1.2, 22, adult=True)
        p.figure(33, 31, 1.2, 14)
    if s == 'responsive':
        p.figure(4, 32, 1.2, 14)
        p.figure(40, 28, 1.2, 22, adult=True)
        for x in (0, 10):
            p.note(x, 30, 14)


def character_corner(p, s):
    sidewalk(p, -6, 30, 52, 12)
    sidewalk(p, 40, -6, 12, 36)
    p.box(0, 0, 0, 40, 30, 30)
    p.front(16, 24, 14, 22, 30, p.pal['glass'][1])  # the same window on both walls: every corner looks alike
    p.side(11, 19, 14, 22, 40, p.pal['glass'][1])
    if s != 'today':
        p.box(42, 32, 1.2, 5, 5, 12, YELLOW)  # the figure waiting at a child's height
        p.front_circle(44.5, 17.5, 3.8, 37, PINK[1])
        p.front(42.6, 46.4, 7, 9.4, 37.01, p.pal['chalk'])  # its name plate (the name is not in the material)
    if s == 'today':
        p.figure(47, 36, 1.2, 14)
    if s == 'responsive':
        p.figure(42, 40, 1.2, 14)


def tama_fence(p, s):
    road(p, -10, 16, 100, 18)
    sidewalk(p, -10, 2, 100, 14)
    p.box(56, -26, 0, 3, 3, 54)  # crane
    p.box(14, -26, 54, 70, 3, 2.4, YELLOW)
    p.box(26, -25, 40, 1, 1, 14)
    p.box(0, 0, 0, 80, 2, 22)  # the fence: tall opaque panels
    for x in (20, 40, 60):
        p.front(x - 0.2, x + 0.2, 0, 22, 2, p.pal['ink'])
    if s == 'today':
        p.box(8, 4, 1.2, 1.6, 11, 5, PINK)  # the sidewalk is closed
        p.figure(14, 22, 0, 22, adult=True)
        p.figure(10, 24, 0, 14)
    else:
        p.ground(-10, 3, 100, 10, 1.25, YELLOW[0] if s != 'night' else p.pal['top'])  # a protected walkway along the fence
        for x in range(-6, 90, 12):
            p.box(x, 12, 1.2, 1, 1, 5, YELLOW if s != 'night' else None)
        if s != 'c':
            p.front_circle(34, 11, 5.5, 2.01, GREEN[0])  # the round window at a child's height
        if s == 'responsive':
            p.figure(34, 6, 1.2, 14)
        if s == 'shabbat':
            for x, tone in ((8, YELLOW[1]), (52, PINK[1]), (66, GREEN[1])):
                p.front(x, x + 8, 9, 15, 2, tone)  # the children's drawings on the fence
        if s == 'night':
            p.ground_circle(84, 8, 2.4, 1.3, LIT[1])  # one quiet presence sound at the dark point
            p.line([(86, 5, 6), (88, 8, 8), (86, 11, 6)], LIT[1], 1.4)


def shop_station(p, s):
    sidewalk(p, -6, 20, 52, 12)
    p.box(0, 0, 0, 40, 20, 24)
    p.box(-2, 20, 16, 44, 4, 1.2, PINK if s != 'night' else None)  # awning
    p.front(4, 18, 4, 14, 20, LIT[1] if s == 'night' else p.pal['glass'][1])  # shop window (lit at night: someone is awake)
    if s == 'today':
        p.front(24, 34, 1.2, 15, 20, p.pal['side'])
        for z in range(3, 15, 2):
            p.line([(24, 20, z), (34, 20, z)], None, 0.8)
    else:
        p.front(24, 34, 1.2, 15, 20, p.pal['glass'][0])
        p.front_circle(29, 11, 2.4, 20.01, YELLOW[1])  # the sticker: a known stop
    if s == 'responsive':
        p.figure(30, 26, 1.2, 14)


def stone_fence(p, s):
    sidewalk(p, -6, 12, 96, 14)
    for x, y in ((12, -10), (44, -14), (70, -8)):
        p.tree(x, y, 18, 7)
    lifted = {2, 3, 5} if s == 'responsive' else set()
    for i in range(12):
        tone = p.pal['stone']
        p.box(i * 7, 4, 0, 6.6, 5, 4, tone)
    for i in range(12):
        up = 1.6 if i in lifted else 0
        p.box(i * 7 + 3.5 if i < 11 else i * 7, 4.6, 4 + up, 6.6, 4.4, 4, YELLOW if i in lifted else p.pal['stone'])
    if s == 'responsive':
        for x in (20, 26, 40):
            p.note(x, 8, 14)
        p.figure(24, 16, 1.2, 14)
    if s == 'today':
        p.figure(30, 18, 1.2, 22, adult=True)
        p.figure(25, 20, 1.2, 14)


def marble_mail(p, s):
    sidewalk(p, -4, 10, 52, 12)
    p.tree(12, -8, 16, 6)
    p.tree(36, -10, 16, 6)
    for i in range(6):
        p.box(i * 7.5, 2, 0, 7.2, 6, 4, p.pal['stone'])
        p.box(i * 7.5 + 3.7 if i < 5 else i * 7.5, 2.6, 4, 7.2, 5.4, 4, p.pal['stone'])
    if s != 'today':
        p.front(10, 15, 5.6, 7, 8, p.pal['dark'])  # the slot
        p.box(22, 8.4, 1.2, 1.4, 1.4, 4.6, PINK)  # the chute down to the resident's box
        p.box(30, 8, 1.2, 9, 5, 5, PINK)
        if s != 'night':
            p.ground_circle(14, 14, 1.3, 1.3, '#9FC2D9')  # marbles with drawings
            p.ground_circle(18, 16, 1.3, 1.3, YELLOW[1])
    if s == 'responsive':
        p.figure(10, 16, 1.2, 14)


def hopscotch_crossing(p, s):
    road(p, 40, -10, 44, 60)
    for y in range(-6, 50, 8):
        p.ground(52, y, 24, 4, 0.05, p.pal['chalk'] if s != 'night' else p.pal['top'], sw=0.8)
    sidewalk(p, -10, -10, 50, 60)
    p.box(37, 2, 1.2, 1.2, 1.2, 26)  # traffic light pole and head
    p.box(36, 1, 24, 3, 3, 9, (p.pal['dark'], p.pal['dark'], p.pal['dark']))
    p.front_circle(37.5, 30.5, 0.9, 4.01, RED if s == 'today' else '#6F7A72')
    p.front_circle(37.5, 26.5, 0.9, 4.01, '#6F7A72' if s == 'today' else '#7DB384')
    cells = [(2, 18), (10, 14), (10, 22), (18, 18), (26, 14), (26, 22)]
    if s == 'responsive':
        for x, y in cells:
            p.ground(x, y, 7, 7, 1.25, YELLOW[0])
        p.ground(34, 16, 5, 12, 1.3, PINK[1])  # the last square: a pressure pad
        p.figure(14, 24, 1.2, 14)
    if s == 'night':
        for x, y in cells:
            p.ground(x, y, 7, 7, 1.25, None, dash='3 3')
        p.ground(34, 16, 5, 12, 1.3, LIT[1])
    if s == 'shabbat':
        for x, y in cells:
            p.ground(x, y, 7, 7, 1.25, None, sw=1.6)
    if s == 'today':
        p.figure(32, 26, 1.2, 22, adult=True)
        p.figure(28, 28, 1.2, 14)


def school_gate(p, s):
    road(p, -10, 14, 110, 26)
    sidewalk(p, -10, 6, 110, 8)
    p.box(0, 0, 0, 90, 6, 22)
    p.front(34, 56, 0, 18, 6, GREEN[1] if s != 'night' else '#4F6656')  # the gate
    for x in range(36, 56, 3):
        p.front(x, x + 0.3, 0, 18, 6.01, p.pal['ink'])
    if s == 'today':
        for x in (6, 58):  # cars stopping right at the gate
            p.box(x, 18, 0, 22, 9, 5, (p.pal['side'], p.pal['front'], p.pal['side']))
            p.box(x + 5, 18.5, 5, 11, 8, 4, p.pal['glass'])
        p.figure(46, 16, 0, 22, adult=True)
        p.figure(42, 17, 0, 14)
    else:
        for x in (2, 26, 50, 74):  # planters close the street
            p.box(x, 22, 0, 14, 6, 4, p.pal['stone'] if s != 'night' else None)
            p.box(x + 1, 22.5, 4, 12, 5, 2.5, GREEN if s != 'night' else None)
        if s != 'c':
            p.front(64, 80, 6, 16, 6.01, p.pal['chalk'])  # the board with red and yellow stickers
            for (cx, cz, tone) in ((67, 13, RED), (71, 9, YELLOW[1]), (75, 14, YELLOW[1]), (78, 8, RED)):
                p.front_circle(cx, cz, 1.2, 6.02, tone, n=16)
        if s == 'responsive':
            p.figure(44, 12, 1.2, 14)


SCENES = [
    ('door', BIG, door, 'The door: a building entrance on a narrow inner street', False),
    ('character-corner', SMALL, character_corner, 'A street corner; where the city answers, a figure at a child\'s height waits there', False),
    ('tama-fence', BIG, tama_fence, 'The building site: a fence and a crane; a protected walkway and a round window', True),
    ('shop-station', SMALL, shop_station, 'A small shop; where the city answers, its door is open and marked as a known stop', False),
    ('stone-fence', BIG, stone_fence, 'A low stone garden fence; where the city answers, some stones are lifted and play', False),
    ('marble-mail', SMALL, marble_mail, 'Part of the stone fence; a slot, a chute and a box for a marble with a drawing', False),
    ('hopscotch-crossing', BIG, hopscotch_crossing, 'A crossing with a traffic light; hopscotch squares up to the curb, the last one a pressure pad', False),
    ('school-gate', BIG, school_gate, 'The school gate; today cars stop at it, where the city answers planters close the street', True),
]

for vid, (W, H), draw, title, alt_c in SCENES:
    for state in ['today', 'responsive', 'night', 'shabbat'] + (['c'] if alt_c else []):
        p = Pic(NIGHT if state == 'night' else DAY)
        draw(p, state)
        open(os.path.join(OUT, f'{vid}.{state}.svg'), 'w').write(p.svg(W, H, f'{title} ({state})'))
print('drawn')
