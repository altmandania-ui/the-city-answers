#!/usr/bin/env python3
"""Leaves only the map in a school's base drawing, and gives every family of lines its own file, so that each can be
switched on and off on its own.

  python3 scripts/sheets/split_layers.py <slug>

After build_school.py has cut Aya's map into public/sheets/<slug>/, this takes out of
  ground.svg     the fills of the construction sites         -> layer-sites.svg
                 the tree canopies and their outline         -> layer-canopies.svg
  buildings.svg  the cranes she drew on the sites            -> layer-sites.svg
  layer-gate.svg the plot boundary                           -> layer-boundary.svg
                 the 100/200/300 m rings (and their labels,
                 from layer-gate-labels.svg)                 -> layer-rings.svg
Nothing is redrawn: every shape is moved as it is. Running it twice changes nothing.
"""
import copy, pathlib, sys
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[2]
SVG = 'http://www.w3.org/2000/svg'
ET.register_namespace('', SVG)
has = lambda e, *colours: any((e.get('fill') or '').upper() == c or (e.get('stroke') or '').upper() == c for c in colours)


def prune(e, keep):
    """keeps the leaves that `keep` accepts, with the groups that hold them; returns how many are left"""
    n = 0
    for c in list(e):
        if len(c):
            m = prune(c, keep)
            if not m: e.remove(c)
            n += m
        elif c.tag.endswith('}defs') or keep(c): n += 1
        else: e.remove(c)
    return n


def split(path, rules):
    """rules: name -> test of a leaf. Returns {name: tree with those leaves only}; the file keeps the rest."""
    root = ET.parse(path).getroot()
    out = {}
    for name, test in rules.items():
        part = copy.deepcopy(root)
        out[name] = (part, prune(part, test))
    left = prune(root, lambda c: not any(t(c) for t in rules.values()))
    path.write_text(ET.tostring(root, encoding='unicode'))
    return out, left


def join(path, trees):
    """one file of several cut trees (the same frame, so their own groups lie one over the other)"""
    first = trees[0]
    for t in trees[1:]:
        for c in list(t): first.append(c)
    path.write_text(ET.tostring(first, encoding='unicode'))


def main(slug):
    d = ROOT / 'public' / 'sheets' / slug
    if (d / 'layer-rings.svg').exists():
        print(slug, 'already split'); return
    # two green outlines lie in the ground: the thinner is of the tree canopies, the wider of the gardens (it stays)
    edges = sorted({e.get('stroke-width') for e in ET.parse(d / 'ground.svg').getroot().iter() if has(e, '#B9C8BE') and e.get('stroke-width')}, key=float)
    assert len(edges) == 2, edges
    CANOPY_EDGE = edges[0]
    g, left = split(d / 'ground.svg', {'sites': lambda c: has(c, '#F7D9D2', '#C4473A'), 'canopies': lambda c: has(c, '#DCE7DA') or (has(c, '#B9C8BE') and c.get('stroke-width') == CANOPY_EDGE)})
    b, _ = split(d / 'buildings.svg', {'cranes': lambda c: has(c, '#C96A35')})
    join(d / 'layer-sites.svg', [g['sites'][0], b['cranes'][0]])
    join(d / 'layer-canopies.svg', [g['canopies'][0]])
    t, gate_left = split(d / 'layer-gate.svg', {'boundary': lambda c: has(c, '#2F3A4A'), 'rings': lambda c: has(c, '#6F7F98')})
    # a label is a white plate and the words on it: the ring labels are the grey ones
    lab = ET.parse(d / 'layer-gate-labels.svg').getroot()
    ring_lab = copy.deepcopy(lab)
    for tree, grey in ((lab, False), (ring_lab, True)):
        for parent in tree.iter():
            kids = list(parent)
            for plate, words in zip(kids, kids[1:]):
                if plate.tag.endswith('}rect') and words.tag.endswith('}path') and (has(words, '#56657D') != grey):
                    parent.remove(plate); parent.remove(words)
    (d / 'layer-gate-labels.svg').write_text(ET.tostring(lab, encoding='unicode'))
    join(d / 'layer-boundary.svg', [t['boundary'][0]])
    join(d / 'layer-rings.svg', [t['rings'][0], ring_lab])
    print(slug, 'sites', g['sites'][1], 'cranes', b['cranes'][1], 'canopies', g['canopies'][1], 'boundary', t['boundary'][1], 'rings', t['rings'][1],
          'ring labels', sum(1 for e in ring_lab.iter() if e.tag.endswith('}rect')), 'gate labels', sum(1 for e in lab.iter() if e.tag.endswith('}rect')), 'gate shapes left', gate_left)
    assert t['rings'][1] == 3 and t['boundary'][1] == 2 and g['canopies'][1] == 2, 'the canopies are a fill and its outline'


if __name__ == '__main__':
    main(sys.argv[1])
