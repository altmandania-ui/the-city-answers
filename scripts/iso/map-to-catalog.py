# Re-colours the route map's vector (public/maps/route.svg, exported from Figma) in the catalog's language:
# white volumes in three tones, one warm-grey ink line, no window hatching, catalog green for planted ground.
# The original stays untouched; the results are public/maps/route-iso.svg.
import re, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
INK = '#5B5752'
FILL = {
    '#fbfaf6': '#F7F2E8',   # paper
    '#ECEFF3': '#FBF9F4',   # lit face
    '#D9DFE7': '#E7E1D7',   # shaded face
    '#E9EDF1': '#FBF9F4', '#D5DCE4': '#E7E1D7', '#AAB6C6': '#D8D1C4', '#9AA6B6': '#D8D1C4',
    '#EEF1F5': '#F2EEE7',   # school yard
    '#E6EDE8': '#D0E1CE',   # planted ground
    '#8492A6': INK,
}
STROKE = {'#8492A6': INK, '#6F7F98': INK, '#56657D': INK, '#6F675E': '#E2DCD1', '#EEF0F4': '#FBF9F4', '#D7E6DC': '#BCD6BE'}
def path(m):
    t = m.group(0)
    sw = re.search(r'stroke-width="([\d.]+)"', t)
    # window and floor hatching: thin stroke-only lines with many segments on the facades
    if 'fill=' not in t and 'stroke="#8492A6"' in t and (not sw or float(sw.group(1)) <= 0.6) and ('data-layer' not in t):
        return ''
    # facade seams: short single vertical strokes
    if 'fill=' not in t and 'stroke="#6F7F98"' in t and t.count('M') == 1:
        return ''
    t = re.sub(r'fill="(#[0-9A-Fa-f]{6})"', lambda f: f'fill="{FILL.get(f.group(1), f.group(1))}"', t)
    t = re.sub(r'stroke="(#[0-9A-Fa-f]{6})"', lambda f: f'stroke="{STROKE.get(f.group(1), f.group(1))}"', t)
    return t
for name in ('route',):
    src = open(os.path.join(ROOT, f'public/maps/{name}.svg')).read()
    out = re.sub(r'<(path|rect) [^>]*>', path, src)
    open(os.path.join(ROOT, f'public/maps/{name}-iso.svg'), 'w').write(out)
    print(name, len(src), len(out))
