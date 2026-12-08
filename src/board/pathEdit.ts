// Turns the board path into draggable points and back (for ?edit=1).
// Understands the commands the layouts use: M, L, C and S (S is turned into C, so every handle is explicit).

export type Pt = { x: number; y: number }
export type Seg = { cmd: 'M' | 'L' | 'C'; pts: Pt[] }
/** a draggable point: which segment, which point in it, and whether it is on the path (anchor) or a handle */
export type Handle = { seg: number; i: number; kind: 'anchor' | 'handle' }

export function parsePath(d: string): Seg[] {
  const tokens = d.match(/[MLCS]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []
  const segs: Seg[] = []
  let k = 0
  const num = () => Number(tokens[k++])
  const pt = () => ({ x: num(), y: num() })
  let cmd = ''
  while (k < tokens.length) {
    if (/[MLCS]/i.test(tokens[k])) cmd = tokens[k++].toUpperCase()
    const prev = segs[segs.length - 1]
    const end = prev ? prev.pts[prev.pts.length - 1] : { x: 0, y: 0 }
    if (cmd === 'M') segs.push({ cmd: 'M', pts: [pt()] })
    else if (cmd === 'L') segs.push({ cmd: 'L', pts: [pt()] })
    else if (cmd === 'C') segs.push({ cmd: 'C', pts: [pt(), pt(), pt()] })
    else if (cmd === 'S') {
      // the first handle mirrors the previous segment's second handle
      const c1 = prev?.cmd === 'C' ? { x: 2 * end.x - prev.pts[1].x, y: 2 * end.y - prev.pts[1].y } : end
      segs.push({ cmd: 'C', pts: [c1, pt(), pt()] })
    } else throw new Error(`path command not supported: ${cmd}`)
  }
  return segs
}

const r = (n: number) => Math.round(n)

export function serializePath(segs: Seg[]): string {
  return segs.map((s) => `${s.cmd} ${s.pts.map((p) => `${r(p.x)} ${r(p.y)}`).join(', ')}`).join(' ')
}

export function handlesOf(segs: Seg[]): Handle[] {
  const out: Handle[] = []
  segs.forEach((s, seg) => s.pts.forEach((_, i) => out.push({ seg, i, kind: i === s.pts.length - 1 ? 'anchor' : 'handle' })))
  return out
}

export function pointOf(segs: Seg[], h: Handle): Pt {
  return segs[h.seg].pts[h.i]
}

/** Moves one point. Moving an anchor carries the two handles beside it, so the curve keeps its shape around it. */
export function movePoint(segs: Seg[], h: Handle, to: Pt): Seg[] {
  const next = segs.map((s) => ({ ...s, pts: s.pts.map((p) => ({ ...p })) }))
  const p = next[h.seg].pts[h.i]
  const dx = to.x - p.x
  const dy = to.y - p.y
  p.x = to.x
  p.y = to.y
  if (h.kind === 'anchor') {
    const own = next[h.seg]
    if (own.cmd === 'C') {
      own.pts[1].x += dx
      own.pts[1].y += dy
    }
    const after = next[h.seg + 1]
    if (after?.cmd === 'C') {
      after.pts[0].x += dx
      after.pts[0].y += dy
    }
  }
  return next
}

/** The handle lines to draw: from each handle to the anchor it belongs to. */
export function handleLines(segs: Seg[]): [Pt, Pt][] {
  const lines: [Pt, Pt][] = []
  segs.forEach((s, i) => {
    if (s.cmd !== 'C') return
    const start = segs[i - 1]?.pts[segs[i - 1].pts.length - 1]
    if (start) lines.push([start, s.pts[0]])
    lines.push([s.pts[2], s.pts[1]])
  })
  return lines
}
