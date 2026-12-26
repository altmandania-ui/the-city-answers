// "שכבות": Aya's layers and marks, laid on the same map every other square uses. Any number of them lie together.
import { useMemo } from 'react'
import { OBJECTS } from '../sheets/SchoolView'
import { OURS } from '../sheets/oursData'
import { worldOf } from '../sheets/worlds'
import type { School } from '../sheets/schoolTypes'
import { AyaSign, MOVED, asksOf } from './aya'
import type { P2 } from './api'

export const FIRST_ON = ['walk', 'k:crossing', 'k:site']
export const layersOfSchool = (school: School) => worldOf(school)?.switches ?? []
const K = 6533.9 / 4768 // as in aya.tsx
const TOP = 410
const path = (line: number[][]) => line.map((p) => p.join(',')).join(' ')

export function LayersGround({ school, on }: { school: School; on: Set<string> }) {
  const world = worldOf(school)
  if (!world) return null
  const [dx, dy] = MOVED[school.slug]
  const box = world.base[0]
  const files = world.switches.filter((w) => on.has(w.key)).flatMap((w) => w.files).sort((a, b) => Number(!!b.under) - Number(!!a.under))
  return (
    <g className="fy">
      {files.map((f) => <image key={f.href} href={`${import.meta.env.BASE_URL}${f.href}`} x={dx + box.x} y={dy + box.y} width={box.w} height={box.h} style={f.under ? { mixBlendMode: 'multiply' } : undefined} />)}
      {on.has('walk') && (
        <g transform={`translate(${dx} ${dy})`} fill="none" strokeLinejoin="round" strokeLinecap="round">
          <polyline points={path(world.walk)} stroke="#fdfaeb" strokeWidth={9} />
          <polyline points={path(world.walk)} stroke="#C96A35" strokeWidth={5} />
        </g>
      )}
    </g>
  )
}

export type Said = { id: string; title: string; body?: string }
/** the marks of the kinds that are on. A press says what one is, on the map itself */
export function LayersMarks({ school, on, s, narrow, still, said, onSay }: { school: School; on: Set<string>; s: number; narrow: boolean; still: () => boolean; said: Said | null; onSay: (x: Said | null) => void }) {
  const marks = useMemo(() => {
    const [dx, dy] = MOVED[school.slug]
    const places = worldOf(school)?.places ?? []
    const names = OBJECTS[school.slug].names
    const hers = (OBJECTS[school.slug]?.list ?? []).map((o, i) => {
      const at: P2 = [o.at[0] * K, (o.at[1] - TOP) * K]
      const p = places.filter((q) => q.kind === o.kind).map((q) => ({ q, gap: Math.hypot(q.at[0] - at[0], q.at[1] - at[1]) })).sort((a, b) => a.gap - b.gap)[0]
      const same = p && p.gap < 20 ? p.q : null
      return { id: `h${i}`, kind: o.kind as string, at: [at[0] + dx, at[1] + dy] as P2, title: same?.title ?? names[o.kind] ?? '', body: same?.body }
    })
    const walk = OURS[school.slug] ? asksOf(school).filter((a) => a.kind === 'shop' || a.kind === 'gap').map((a) => ({ id: a.id, kind: a.kind as string, at: a.at, title: a.title, body: a.body })) : []
    return [...hers, ...walk]
  }, [school])
  const shown = marks.filter((m) => on.has(`k:${m.kind}`))
  const press = (e: React.MouseEvent<SVGGElement>) => {
    if (!still()) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.ownerSVGElement!.getScreenCTM()!.inverse())
    const near = shown.map((m) => ({ m, gap: Math.hypot(m.at[0] - p.x, m.at[1] - p.y) / s })).sort((a, b) => a.gap - b.gap)[0]
    if (near && near.gap < 24) onSay(near.m.id === said?.id ? null : near.m)
  }
  return (
    <g className="fy-marks" onClick={press}>
      {[...shown].sort((a, b) => Number(a.id === said?.id) - Number(b.id === said?.id)).map((m) => {
        const hot = m.id === said?.id
        return (
          <g key={m.id} transform={`translate(${m.at[0]} ${m.at[1]}) scale(${s})`}>
            <circle r={13} fill="transparent" />
            <g transform={`scale(${hot ? 1 : narrow ? 0.62 : 0.8})`}>
              <circle r={13} fill={hot ? '#FFE84F' : '#fdfaeb'} stroke={hot ? '#2F2C2A' : '#A8A196'} strokeWidth={hot ? 1.8 : 1} />
              <AyaSign kind={m.kind} />
            </g>
          </g>
        )
      })}
    </g>
  )
}
