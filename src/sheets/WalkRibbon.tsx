// The walk to the gate, pulled straight, and the places on it where a catalog answer has a reason to stand
// (scripts/sheets/build_ours.py): a crossing, a construction site, a shop, a long stretch with no business beside it.
// Drawn in the map's own signs. Every strip is at one scale and ends at the gate, so six schools can be read one under another.
// One rule for the eye: colour is something that is there, a broken ink line is a stretch with nothing (the map draws it the same way).
import { OURS, OURS_RULE, type Ask, type Ours } from './oursData'
import { itemImg, itemName, placeOf } from '../web/places'

const TEAL = '#1F7A7A'
const INK = '#2F2C2A'
const WALK = '#C96A35'
const RED = '#C4473A'
const PAPER = '#fbf7ea'
type Walk = Ours['walk']
const LONGEST = Math.max(...Object.values(OURS).map((o) => o.walk.metres))
const GATE_X = 16
const LENGTH = 318 // of the longest walk, in the drawing's units
const K = LENGTH / LONGEST

/** where a metre of the walk (counted from its far end) stands: the gate is at the left, as the walk is read in Hebrew */
const xOf = (w: Walk, m: number) => GATE_X + (w.metres - m) * K
const longestOf = (none: number[][]) => [...none].sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] as number[] | undefined

/** the stretches that have a business beside them, from the stretches that have none */
function having(w: Walk, none: number[][]) {
  const out: number[][] = []
  let at = 0
  for (const [a, b] of none) {
    if (a > at) out.push([at, a])
    at = b
  }
  if (at < w.metres) out.push([at, w.metres])
  return out
}

function Track({ w, y, h }: { w: Walk; y: number; h: number }) {
  return (
    <>
      {w.noDoor.map(([a, b]) => (
        <line key={`n${a}`} x1={xOf(w, b)} x2={xOf(w, a)} y1={y} y2={y} stroke={INK} strokeOpacity={0.7} strokeWidth={1.3} strokeDasharray="3 2.5" />
      ))}
      {having(w, w.noDoor).map(([a, b]) => (
        <rect key={a} x={xOf(w, b)} y={y - h / 2} width={(b - a) * K} height={h} fill={TEAL} />
      ))}
    </>
  )
}

/** the sign of each kind of place, as the map draws it */
function Sign({ kind, fast, x, y, s = 1 }: { kind: Ask['kind']; fast?: boolean; x: number; y: number; s?: number }) {
  if (kind === 'crossing')
    return (
      <g>
        {/* the walk's line stops under the sign, so a ring around it is read as a ring */}
        {fast ? <circle cx={x} cy={y} r={11 * s} fill={PAPER} stroke={RED} strokeWidth={2.2 * s} /> : <rect x={x - 6.5 * s} y={y - 5.5 * s} width={13 * s} height={11 * s} fill={PAPER} />}
        {[-4.5, -1.5, 1.5, 4.5].map((d) => (
          <rect key={d} x={x + (d - 0.9) * s} y={y - 5 * s} width={1.8 * s} height={10 * s} fill={INK} />
        ))}
      </g>
    )
  if (kind === 'site') return <rect x={x - 5.5 * s} y={y - 4.5 * s} width={11 * s} height={9 * s} fill="#F7D9D2" stroke={RED} strokeWidth={1.1 * s} strokeDasharray="2.4 1.6" />
  if (kind === 'shop')
    return <path d={`M${x - 5.5 * s},${y - 1 * s} H${x + 5.5 * s} V${y + 5.5 * s} H${x - 5.5 * s} Z M${x - 6.5 * s},${y - 1 * s} L${x - 4.5 * s},${y - 5.5 * s} H${x + 4.5 * s} L${x + 6.5 * s},${y - 1 * s}`} fill="#fff" stroke={INK} strokeWidth={1.2 * s} strokeLinejoin="round" />
  return (
    <g>
      <circle cx={x} cy={y} r={7 * s} fill="#fff" stroke={INK} strokeWidth={1.2 * s} />
      <line x1={x - 4.5 * s} x2={x + 4.5 * s} y1={y} y2={y} stroke={INK} strokeWidth={1.6 * s} strokeDasharray="2.4 1.8" />
    </g>
  )
}

/** one school's walk: the businesses beside it above the line, and on the line the places that ask for an answer */
export function WalkRibbon({ slug }: { slug: string }) {
  const w = OURS[slug]?.walk
  if (!w) return null
  const end = xOf(w, 0)
  const marks = []
  for (let m = 100; m < w.metres - 70; m += 100) marks.push(m)
  const on = (kind: Ask['kind']) => w.asks.filter((a) => a.kind === kind)
  return (
    <svg className="sch-ribbon" viewBox="0 0 350 86" role="img" aria-label={`הדרך לשער, ${w.metres} מ׳. ${w.doorShare}% ממנה ליד עסק או מוסד.`}>
      {on('shop').map((a) => <Sign key={a.id} kind="shop" x={xOf(w, a.m)} y={11} s={0.8} />)}
      <Track w={w} y={25} h={7} />
      <line x1={GATE_X} x2={end} y1={46} y2={46} stroke={WALK} strokeWidth={3.5} />
      {on('site').map((a) => <Sign key={a.id} kind="site" x={Math.max(Math.min(xOf(w, a.m), end - 6), GATE_X + 14)} y={46} />)}
      {on('crossing').map((a) => <Sign key={a.id} kind="crossing" fast={a.fast} x={Math.max(Math.min(xOf(w, a.m), end - 6.5), GATE_X + 16)} y={46} />)}
      <circle cx={GATE_X} cy={46} r={6.5} fill="#fff" stroke={WALK} strokeWidth={2.4} />
      {/* metres from the gate */}
      {marks.map((m) => (
        <g key={m}>
          <line x1={GATE_X + m * K} x2={GATE_X + m * K} y1={62} y2={66} stroke="#7a746b" strokeWidth={1} />
          <text x={GATE_X + m * K} y={78} textAnchor="middle" className="sch-ribbontick">{m}</text>
        </g>
      ))}
      <text x={GATE_X - 8} y={78} textAnchor="end" className="sch-ribbontick">השער</text>
      <text x={end} y={78} textAnchor="start" className="sch-ribbontick">תחילת הדרך</text>
    </svg>
  )
}

/** the strip's two marks, with the rule they were counted by */
export function WalkKey({ slug }: { slug: string }) {
  const w = OURS[slug]?.walk
  if (!w) return null
  return (
    <ul className="sch-ribbonkey">
      <li><i style={{ background: TEAL, height: 7 }} /><span>עסק או מוסד עד {OURS_RULE.door} מ׳ מהדרך</span><b>{w.doorShare}% מהדרך</b></li>
      {w.noDoor.length ? <li><i className="is-none" /><span>קטע בלי עסק</span></li> : null}
    </ul>
  )
}

/** the places on the walk that ask for an answer, kind by kind: the kind's sign, what the catalog can put at such a place (drawn
    once), and each place of that kind as a small button that opens it on the map. The answers are the map's own (places.ts). */
const KIND_NAME: Record<Ask['kind'], string> = { crossing: 'מעבר חצייה', site: 'אתר בנייה', shop: 'חנות', gap: 'קטע בלי עסק' }
export function WalkAsks({ slug }: { slug: string }) {
  const w = OURS[slug]?.walk
  if (!w) return null
  const groups = (['crossing', 'site', 'shop', 'gap'] as const)
    .map((kind) => ({ kind, rows: w.asks.filter((a) => a.kind === kind).map((a) => ({ a, pl: placeOf(a.id)! })).filter((r) => r.pl) }))
    .filter((g) => g.rows.length)
  if (!groups.length) return null
  const fromGate = (a: Ask) => `${Math.max(w.metres - a.m, 0)} מ׳ מהשער`
  return (
    <ul className="sch-asks">
      {groups.map(({ kind, rows }) => {
        const items = [...new Set(rows.flatMap(({ pl }) => [...pl.items, ...pl.maybe]))]
        return (
          <li key={kind}>
            <div className="sch-askhead">
              <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
                <Sign kind={kind} x={13} y={13} />
              </svg>
              <b>{KIND_NAME[kind]}</b>
              <span className="sch-askitems">
                {items.map((n) => (
                  <figure key={n}>
                    <img src={itemImg(n)} alt="" />
                    <figcaption>{itemName(n)}</figcaption>
                  </figure>
                ))}
              </span>
            </div>
            <div className="sch-askplaces">
              {rows.map(({ a, pl }) => (
                <button key={a.id} type="button" className={a.fast ? 'is-fast' : undefined} onClick={() => (location.hash = `#web/${slug}/place/${encodeURIComponent(a.id)}`)}>
                  {kind === 'shop' ? pl.body : kind === 'gap' ? `${a.span![1] - a.span![0]} מ׳ · ${fromGate(a)}` : kind === 'crossing' ? `${pl.title.replace('מעבר חצייה', 'מעבר')}${a.fast ? ' · רחוב מהיר, בלי רמזור' : ''} · ${fromGate(a)}` : fromGate(a)}
                </button>
              ))}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** the six walks one under another, at one scale, each ending at its gate: only what the rows are sorted by */
export function WalkCompare({ current, names, onSchool }: { current: string; names: { slug: string; title: string }[]; /** the search page keeps the reader on it */ onSchool?: (slug: string) => void }) {
  const rows = names.filter((n) => OURS[n.slug]).sort((a, b) => OURS[b.slug].walk.longestNoDoor - OURS[a.slug].walk.longestNoDoor)
  return (
    <ul className="sch-compare">
      {rows.map((n) => {
        const w = OURS[n.slug].walk
        const gap = longestOf(w.noDoor)
        return (
          <li key={n.slug} className={n.slug === current ? 'is-here' : undefined}>
            <button type="button" onClick={() => (onSchool ? onSchool(n.slug) : (location.hash = `#web/${n.slug}`))} aria-current={n.slug === current ? 'page' : undefined}>
              <span>{n.title}</span>
              <svg viewBox="0 0 350 30" aria-hidden="true">
                {gap && gap[1] - gap[0] >= 20 && <path d={`M${xOf(w, gap[1])} 7 v-4 H${xOf(w, gap[0])} v4`} fill="none" stroke={INK} strokeWidth={1.2} />}
                <Track w={w} y={11} h={5} />
                <line x1={GATE_X} x2={xOf(w, 0)} y1={22} y2={22} stroke={WALK} strokeWidth={2.4} />
                {w.asks.filter((a) => a.fast).map((a) => <Sign key={a.id} kind="crossing" fast x={xOf(w, a.m)} y={22} s={0.62} />)}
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
