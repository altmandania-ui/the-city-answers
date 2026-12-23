// The walk to the gate, pulled straight: what stands beside each metre of it. Our own crossing of layers (scripts/sheets/build_ours.py),
// drawn in the map's own signs: the walk's orange line, the gate's ring, the crossing's four bars.
// Every strip is at one scale and ends at the gate, so six schools can be read one under another.
// One rule for the eye: colour is something that is there, a broken ink line is a stretch with nothing (the map draws it the same way).
import { OURS, OURS_RULE, type Ours } from './oursData'

const TEAL = '#1F7A7A'
const LAMP = '#C28A12'
const INK = '#2F2C2A'
const WALK = '#C96A35'
const RED = '#C4473A'
const PAPER = '#fbf7ea'
const LONGEST = Math.max(...Object.values(OURS).map((o) => o.walk.metres))
const GATE_X = 16
const LENGTH = 318 // of the longest walk, in the drawing's units
const K = LENGTH / LONGEST

/** where a metre of the walk (counted from its far end) stands: the gate is at the left, as the walk is read in Hebrew */
const xOf = (w: Ours['walk'], m: number) => GATE_X + (w.metres - m) * K
const longestOf = (none: number[][]) => [...none].sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] as number[] | undefined

/** the stretches that have something, from the stretches that have nothing */
function having(w: Ours['walk'], none: number[][]) {
  const out: number[][] = []
  let at = 0
  for (const [a, b] of none) {
    if (a > at) out.push([at, a])
    at = b
  }
  if (at < w.metres) out.push([at, w.metres])
  return out
}

function Track({ w, none, y, h, colour }: { w: Ours['walk']; none: number[][]; y: number; h: number; colour: string }) {
  return (
    <>
      {none.map(([a, b]) => (
        <line key={`n${a}`} x1={xOf(w, b)} x2={xOf(w, a)} y1={y} y2={y} stroke={INK} strokeOpacity={0.7} strokeWidth={1.3} strokeDasharray="3 2.5" />
      ))}
      {having(w, none).map(([a, b]) => (
        <rect key={a} x={xOf(w, b)} y={y - h / 2} width={(b - a) * K} height={h} fill={colour} />
      ))}
    </>
  )
}

/** crossings of one junction stand a few metres apart: one sign a junction */
function junctions(w: Ours['walk']) {
  const spots: Ours['walk']['crossings'] = []
  for (const c of w.crossings) {
    const last = spots[spots.length - 1]
    if (last && c.m - last.m < 14) spots[spots.length - 1] = { ...last, kmh: Math.max(last.kmh ?? 0, c.kmh ?? 0) || null, light: last.light && c.light }
    else spots.push(c)
  }
  return spots.map((c) => ({ ...c, fast: (c.kmh ?? 0) >= OURS_RULE.fast && !c.light }))
}

function Crossing({ x, y, fast, s = 1 }: { x: number; y: number; fast: boolean; s?: number }) {
  return (
    <g>
      {/* the walk's line stops under the sign, so a ring around it is read as a ring */}
      {fast ? <circle cx={x} cy={y} r={11 * s} fill={PAPER} stroke={RED} strokeWidth={2.2 * s} /> : <rect x={x - 6.5 * s} y={y - 5.5 * s} width={13 * s} height={11 * s} fill={PAPER} />}
      {[-4.5, -1.5, 1.5, 4.5].map((d) => (
        <rect key={d} x={x + (d - 0.9) * s} y={y - 5 * s} width={1.8 * s} height={10 * s} fill={INK} />
      ))}
    </g>
  )
}

/** one school's walk, with its measures written on it */
export function WalkRibbon({ slug }: { slug: string }) {
  const w = OURS[slug]?.walk
  if (!w) return null
  const gap = longestOf(w.noDoor)
  const named = gap && gap[1] - gap[0] >= 20
  const end = xOf(w, 0)
  const marks = []
  for (let m = 100; m < w.metres - 70; m += 100) marks.push(m)
  return (
    <svg className="sch-ribbon" viewBox={named ? '0 0 350 104' : '0 22 350 82'} role="img" aria-label={`הדרך לשער, ${w.metres} מ׳: ${w.doorShare}% ממנה ליד עסק או מוסד`}>
      {/* the longest stretch with no business beside it, named on the strip */}
      {named && (
        <g>
          <path d={`M${xOf(w, gap[1])} 28 v-6 H${xOf(w, gap[0])} v6`} fill="none" stroke={INK} strokeWidth={1} />
          {/* the words stay inside the strip when the stretch is short and at its end */}
          <text x={Math.min(Math.max((xOf(w, gap[0]) + xOf(w, gap[1])) / 2, 46), 300)} y={15} textAnchor="middle" className="sch-ribbonnote">
            {gap[1] - gap[0]} מ׳ בלי עסק
          </text>
        </g>
      )}
      <Track w={w} none={w.noDoor} y={35} h={7} colour={TEAL} />
      <line x1={GATE_X} x2={end} y1={52} y2={52} stroke={WALK} strokeWidth={3.5} />
      {junctions(w).map((c) => <Crossing key={c.m} x={Math.min(xOf(w, c.m), end - 6.5)} y={52} fast={c.fast} />)}
      <circle cx={GATE_X} cy={52} r={6.5} fill="#fff" stroke={WALK} strokeWidth={2.4} />
      <Track w={w} none={w.noLamp} y={68} h={3} colour={LAMP} />
      {/* metres from the gate */}
      {marks.map((m) => (
        <g key={m}>
          <line x1={GATE_X + m * K} x2={GATE_X + m * K} y1={80} y2={84} stroke="#7a746b" strokeWidth={1} />
          <text x={GATE_X + m * K} y={96} textAnchor="middle" className="sch-ribbontick">{m}</text>
        </g>
      ))}
      <text x={GATE_X - 8} y={96} textAnchor="end" className="sch-ribbontick">השער</text>
      <text x={end} y={96} textAnchor="start" className="sch-ribbontick">תחילת הדרך</text>
    </svg>
  )
}

/** the six walks one under another, at one scale, each ending at its gate: only what the rows are sorted by */
export function WalkCompare({ current, names }: { current: string; names: { slug: string; title: string }[] }) {
  const rows = names.filter((n) => OURS[n.slug]).sort((a, b) => OURS[b.slug].walk.longestNoDoor - OURS[a.slug].walk.longestNoDoor)
  return (
    <ul className="sch-compare">
      {rows.map((n) => {
        const w = OURS[n.slug].walk
        const gap = longestOf(w.noDoor)
        return (
          <li key={n.slug} className={n.slug === current ? 'is-here' : undefined}>
            <button type="button" onClick={() => (location.hash = `#web/${n.slug}`)} aria-current={n.slug === current ? 'page' : undefined}>
              <span>{n.title}</span>
              <svg viewBox="0 0 350 30" aria-hidden="true">
                {gap && gap[1] - gap[0] >= 20 && <path d={`M${xOf(w, gap[1])} 7 v-4 H${xOf(w, gap[0])} v4`} fill="none" stroke={INK} strokeWidth={1.2} />}
                <Track w={w} none={w.noDoor} y={11} h={5} colour={TEAL} />
                <line x1={GATE_X} x2={xOf(w, 0)} y1={22} y2={22} stroke={WALK} strokeWidth={2.4} />
                {junctions(w).filter((c) => c.fast).map((c) => <Crossing key={c.m} x={xOf(w, c.m)} y={22} fast s={0.62} />)}
                <circle cx={GATE_X} cy={22} r={4.6} fill="#fff" stroke={WALK} strokeWidth={1.8} />
              </svg>
              <b>{w.longestNoDoor} מ׳</b>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** the strip's own key: each sign with the rule it was counted by and what it came to on this walk */
export function WalkKey({ slug }: { slug: string }) {
  const w = OURS[slug]?.walk
  if (!w) return null
  const crossings = junctions(w)
  const sign = (fast: boolean) => (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <Crossing x={12} y={12} fast={fast} />
    </svg>
  )
  return (
    <ul className="sch-ribbonkey">
      <li><i style={{ background: TEAL, height: 7 }} /><span>עסק או מוסד עד {OURS_RULE.door} מ׳ מהדרך</span><b>{w.doorShare}% מהדרך</b></li>
      <li><i style={{ background: LAMP, height: 3 }} /><span>עמוד תאורה עד {OURS_RULE.lamp} מ׳ מהדרך</span><b>{w.lampShare}% מהדרך</b></li>
      <li><i className="is-none" /><span>קטע בלי עסק, או בלי תאורה</span></li>
      {crossings.length ? <li>{sign(false)}<span>מעבר חצייה בדרך</span><b>{crossings.length}</b></li> : null}
      {w.fast ? <li>{sign(true)}<span>מעבר ברחוב של {OURS_RULE.fast} קמ״ש ומעלה, בלי רמזור</span><b>{crossings.filter((c) => c.fast).length}</b></li> : null}
    </ul>
  )
}
