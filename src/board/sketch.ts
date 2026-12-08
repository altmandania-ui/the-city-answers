// Hand-drawn shapes for the board, made with rough.js.
// Each shape gives two SVG paths: a wobbly fill and a wobbly outline, drawn separately so the fill
// can sit a little off the line, like a misregistered print. Seeds keep every shape the same between renders.
import rough from 'roughjs'

const gen = rough.generator()

type Pt = { x: number; y: number }
export type Sketch = { fill: string; line: string }

/** How rough the lines are. The brief asks for low roughness (about 0.6–1). */
export const ROUGH = { line: 0.75, fill: 0.9, bowing: 0.7 }

const paths = (drawable: ReturnType<typeof gen.polygon>) => gen.toPaths(drawable)

function split(fillDrawable: ReturnType<typeof gen.polygon>, lineDrawable: ReturnType<typeof gen.polygon>): Sketch {
  const fill = paths(fillDrawable)
    .filter((p) => p.fill && p.fill !== 'none')
    .map((p) => p.d)
    .join(' ')
  const line = paths(lineDrawable)
    .filter((p) => p.stroke && p.stroke !== 'none')
    .map((p) => p.d)
    .join(' ')
  return { fill, line }
}

const fillOpts = (seed: number) => ({
  seed,
  roughness: ROUGH.fill,
  bowing: ROUGH.bowing,
  fill: '#000',
  fillStyle: 'solid' as const,
  stroke: 'none',
})
const lineOpts = (seed: number) => ({
  seed: seed + 101,
  roughness: ROUGH.line,
  bowing: ROUGH.bowing,
  stroke: '#000',
  strokeWidth: 1,
  disableMultiStroke: true,
  preserveVertices: false,
})

export function sketchPolygon(points: Pt[], seed: number): Sketch {
  const pts = points.map((p) => [p.x, p.y] as [number, number])
  return split(gen.polygon(pts, fillOpts(seed)), gen.polygon(pts, lineOpts(seed)))
}

export function sketchRect(x: number, y: number, w: number, h: number, seed: number): Sketch {
  return split(gen.rectangle(x, y, w, h, fillOpts(seed)), gen.rectangle(x, y, w, h, lineOpts(seed)))
}

/** A chalk doodle for the Shabbat path: kind 0 sun, 1 spiral, 2 star, 3 flower. */
export function chalkDoodle(c: Pt, r: number, seed: number, kind: number): string {
  const o = { seed, roughness: 1.6, bowing: 1.2, stroke: '#000', strokeWidth: 1, disableMultiStroke: false }
  const ds: ReturnType<typeof gen.circle>[] = []
  if (kind === 0) {
    ds.push(gen.circle(c.x, c.y, r, o))
    for (let a = 0; a < 8; a++) {
      const t = (a / 8) * Math.PI * 2
      ds.push(gen.line(c.x + Math.cos(t) * r * 0.7, c.y + Math.sin(t) * r * 0.7, c.x + Math.cos(t) * r * 1.1, c.y + Math.sin(t) * r * 1.1, o))
    }
  } else if (kind === 1) {
    let d = `M ${c.x} ${c.y}`
    for (let k = 1; k < 40; k++) {
      const t = k * 0.45
      d += ` L ${c.x + Math.cos(t) * t * r * 0.05} ${c.y + Math.sin(t) * t * r * 0.05}`
    }
    ds.push(gen.path(d, o))
  } else if (kind === 2) {
    const pts: [number, number][] = []
    for (let k = 0; k < 10; k++) {
      const t = (k / 10) * Math.PI * 2 - Math.PI / 2
      const rr = k % 2 ? r * 0.25 : r * 0.6
      pts.push([c.x + Math.cos(t) * rr, c.y + Math.sin(t) * rr])
    }
    ds.push(gen.polygon(pts, o))
  } else {
    for (let k = 0; k < 5; k++) {
      const t = (k / 5) * Math.PI * 2
      ds.push(gen.circle(c.x + Math.cos(t) * r * 0.3, c.y + Math.sin(t) * r * 0.3, r * 0.4, o))
    }
  }
  return ds
    .flatMap((d) => paths(d))
    .map((p) => p.d)
    .join(' ')
}

export function sketchLine(a: Pt, b: Pt, seed: number): string {
  return paths(gen.line(a.x, a.y, b.x, b.y, { ...lineOpts(seed), roughness: 1.1, bowing: 2 }))
    .map((p) => p.d)
    .join(' ')
}
