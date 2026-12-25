// Small pictures for the new items: a sign for every kind of play, and the sheet's reasons as things that can be counted.
const INK = '#5B5752'
const KID = '#E0A33A'
const PALE = '#DED6C8'
const RED = '#DC7880'
const YEL = '#F0CF5A'
const GREEN = '#BCD6BE'

/** the catalog's child, small: 0,0 is between the feet, 26 high */
function Kid({ x, y, on = true, flip, k = 1 }: { x: number; y: number; on?: boolean; flip?: boolean; k?: number }) {
  const c = on ? KID : PALE
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -k : k} ${k})`} fill={c} stroke={c} strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx={0.8} cy={-23.4} rx={1.8} ry={2.2} stroke="none" />
      <ellipse cx={-1.2} cy={-23.6} rx={0.9} ry={1.4} stroke="none" />
      <path d="M-1.4,-20.4 L0.8,-20.6 V-13 H-1.4 Z" strokeWidth={1.1} />
      <path d="M-1,-13 L-1.2,-0.8 L0.6,0 M0.6,-13 L0.5,-0.8 L2.2,0" fill="none" strokeWidth={1.7} />
      <rect x={-3.4} y={-20.4} width={2} height={4.2} rx={0.6} stroke="none" />
      <path d="M0.8,-20.4 L2.3,-16 L2.4,-12.6" fill="none" strokeWidth={1.1} />
    </g>
  )
}

/** the five kinds of play the sheets name */
export function KindSign({ kind }: { kind: string }) {
  return (
    <svg className="new-kindsign" viewBox="0 0 48 48" aria-hidden="true">
      {kind === 'חיקוי' && (
        <>
          <Kid x={16} y={38} />
          <Kid x={33} y={38} flip />
          <path d="M24.5,10 V41" stroke={INK} strokeWidth={1.4} strokeDasharray="3 3" />
        </>
      )}
      {kind === 'גילוי וליקוט' && (
        <>
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse key={a} cx={21} cy={14.5} rx={3} ry={4.6} transform={`rotate(${a} 21 21)`} fill={RED} stroke={INK} strokeWidth={0.9} />
          ))}
          <circle cx={21} cy={21} r={2.6} fill={YEL} stroke={INK} strokeWidth={0.9} />
          <circle cx={21} cy={21} r={14} fill="none" stroke={INK} strokeWidth={2} />
          <path d="M31.5,31.5 L42,42" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
        </>
      )}
      {kind === 'תחרות' && (
        <>
          <Kid x={12} y={40} />
          <Kid x={24} y={33} />
          <path d="M38,42 V8" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
          <path d="M38,8 L46,12 L38,16 Z" fill={RED} stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
        </>
      )}
      {kind === 'מזל' && (
        <g stroke={INK} strokeWidth={1.4} strokeLinejoin="round">
          <path d="M24,8 L39,16.5 L24,25 L9,16.5 Z" fill="#FBF9F4" />
          <path d="M9,16.5 L24,25 V42 L9,33.5 Z" fill="#F2EEE7" />
          <path d="M39,16.5 L24,25 V42 L39,33.5 Z" fill="#E7E1D7" />
          <g fill={INK} stroke="none">
            <ellipse cx={24} cy={16.5} rx={2.6} ry={1.6} />
            <ellipse cx={13} cy={24} rx={1.5} ry={2} />
            <ellipse cx={20} cy={34} rx={1.5} ry={2} />
            <ellipse cx={28} cy={35} rx={1.5} ry={2} />
            <ellipse cx={31.5} cy={29} rx={1.5} ry={2} />
            <ellipse cx={35} cy={23} rx={1.5} ry={2} />
          </g>
        </g>
      )}
      {kind === 'סחרחורת' && (
        <>
          <path d="M24,38 C12,38 5,34.5 5,31 C5,27 14,24.5 24,24.5 C34,24.5 42,27 42,30.6 C42,33.6 35,35.6 26,35.4" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
          <path d="M29.5,32 L25.5,35.4 L30,38.6" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
          <Kid x={23} y={33} />
        </>
      )}
    </svg>
  )
}

/** `on` of `all` children (or games), in rows */
function Count({ on, all, row, kids }: { on: number; all: number; row: number; kids?: boolean }) {
  const [w, h] = kids ? [15, 30] : [15, 15]
  return (
    <svg className="new-count" viewBox={`0 0 ${row * w} ${Math.ceil(all / row) * h}`} style={{ width: `${row * w * 1.25}px` }} aria-hidden="true">
      {Array.from({ length: all }, (_, i) => {
        // counted from the right, as the page reads
        const x = (row - 1 - (i % row)) * w + w / 2
        const y = Math.floor(i / row) * h
        return kids ? <Kid key={i} x={x} y={y + 28} on={i < on} /> : <circle key={i} cx={x} cy={y + h / 2} r={5.4} fill={i < on ? RED : '#F2EEE7'} stroke={INK} strokeWidth={1.1} />
      })}
    </svg>
  )
}

const cog = (x: number, y: number, k = 1) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <ellipse key={a} cx={0} cy={-6} rx={2.8} ry={4.4} transform={`rotate(${a})`} fill={RED} stroke={INK} strokeWidth={0.9} />
    ))}
    <circle r={3} fill={YEL} stroke={INK} strokeWidth={0.9} />
  </g>
)

/** the picture of one reason, by its place on the sheet */
export function WhyPicture({ item, i }: { item: number; i: number }) {
  if (item === 207 && i === 1)
    return (
      <span className="new-two">
        <Count on={8} all={14} row={7} kids />
        <span>
          <span className="new-whyhead">
            <b>1 מ־8</b> באוטובוס
          </span>
          <Count on={1} all={8} row={4} kids />
        </span>
      </span>
    )
  if (item === 208 && i === 1) return <Count on={9} all={24} row={12} />
  if (item === 209 && i === 1) return <Count on={5} all={24} row={12} />
  if (item === 214 && i === 1)
    return (
      <svg className="new-wide" viewBox="0 0 224 26" aria-hidden="true">
        {Array.from({ length: 11 }, (_, k) => (
          <g key={k} transform={`translate(${213 - k * 20} 13)`}>
            <circle r={8} fill={YEL} stroke={INK} strokeWidth={1.2} />
            <circle r={3.4} fill="#FBE58B" stroke={INK} strokeWidth={1} />
          </g>
        ))}
      </svg>
    )
  if (item === 207)
    return (
      // a tap, an answer, a tap, an answer
      <svg className="new-wide" viewBox="0 0 224 62" aria-hidden="true">
        <Kid x={206} y={58} k={1.9} flip />
        <rect x={10} y={4} width={10} height={54} fill="#FBF9F4" stroke={INK} strokeWidth={1.3} />
        <rect x={5} y={24} width={20} height={18} rx={2} fill={RED} stroke={INK} strokeWidth={1.3} />
        {[12, 24, 36, 48].map((y, k) => (
          <g key={y}>
            <path d={k % 2 ? `M40,${y} H176 M168,${y - 4} L177,${y} L168,${y + 4}` : `M180,${y} H42 M50,${y - 4} L41,${y} L50,${y + 4}`} fill="none" stroke={k % 2 ? '#C2626B' : KID} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}
      </svg>
    )
  if (item === 208) {
    const a = (5.3 / 24) * 2 * Math.PI
    return (
      // 5.3 hours of the day's 24
      <svg className="new-clock" viewBox="-34 -34 68 68" aria-hidden="true">
        <circle r={30} fill="#FBF9F4" stroke={INK} strokeWidth={1.4} />
        <path d={`M0,0 V-30 A30,30 0 0 1 ${30 * Math.sin(a)},${-30 * Math.cos(a)} Z`} fill={YEL} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
        {Array.from({ length: 24 }, (_, k) => (
          <path key={k} d={`M0,-30 V${k % 6 ? -27 : -24}`} transform={`rotate(${k * 15})`} stroke={INK} strokeWidth={1.1} />
        ))}
      </svg>
    )
  }
  if (item === 209)
    return (
      // the painted table and bench
      <svg className="new-wide" viewBox="0 0 224 62" aria-hidden="true">
        <g fill="#463F38">
          <rect x={98} y={8} width={104} height={8} rx={1} />
          <rect x={108} y={16} width={7} height={42} />
          <rect x={185} y={16} width={7} height={42} />
          <rect x={22} y={32} width={62} height={7} rx={1} />
          <rect x={29} y={39} width={6} height={19} />
          <rect x={71} y={39} width={6} height={19} />
        </g>
        <path d="M130,8 h30 v5 q-15,4 -30,0 Z M38,32 h28 v4 q-14,3.4 -28,0 Z" fill="#EAA3A8" />
        <path d="M8,58.5 H216" stroke={INK} strokeWidth={1.4} strokeLinecap="round" />
      </svg>
    )
  return (
    // a card held to a box on a lamp post
    <svg className="new-wide" viewBox="0 0 224 62" aria-hidden="true">
      <rect x={62} y={2} width={9} height={57} fill="#FBF9F4" stroke={INK} strokeWidth={1.3} />
      <rect x={53} y={14} width={27} height={24} rx={3} fill={GREEN} stroke={INK} strokeWidth={1.3} />
      {[7, 13, 19].map((r) => (
        <path key={r} d={`M${86 + r * 0.7},${26 - r * 0.7} A${r},${r} 0 0 1 ${86 + r * 0.7},${26 + r * 0.7}`} fill="none" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
      ))}
      <rect x={112} y={17} width={28} height={18} rx={2.5} fill="#FBE58B" stroke={INK} strokeWidth={1.3} transform="rotate(-8 126 26)" />
      <Kid x={158} y={58} k={1.9} flip />
      <path d="M154,24 L143,27" stroke={KID} strokeWidth={2.6} strokeLinecap="round" />
    </svg>
  )
}

/** the walks as a path of flowers, and what waits at 10, 20, 50 and 100; the words are the drawing's own */
export function Rewards({ words }: { words: string[] }) {
  const from = words.indexOf('10')
  const stops = [0, 1, 2, 3].map((i) => ({ n: words[from + i * 2], what: words[from + i * 2 + 1] }))
  return (
    <section className="new-rewards" aria-label={words[words.length - 1]}>
      <h3 className="new-h">{words[words.length - 1]}</h3>
      <ol>
        {stops.map((s, i) => (
          <li key={s.n}>
            <svg viewBox="0 0 60 44" aria-hidden="true">
              <path d={i === 3 ? 'M60,22 H30' : 'M60,22 H0'} stroke={INK} strokeWidth={1.4} strokeDasharray="1 5" strokeLinecap="round" />
              {i === 0 && (
                <>
                  <circle cx={30} cy={22} r={11} fill={YEL} stroke={INK} strokeWidth={1.4} />
                  {cog(30, 22, 0.62)}
                </>
              )}
              {i === 1 && (
                <g stroke={INK} strokeWidth={1.4}>
                  <rect x={15} y={11} width={30} height={22} rx={1.5} fill="#FBF9F4" />
                  <path d="M20,18 H40 M24,23 H36" strokeLinecap="round" />
                  <circle cx={39} cy={31} r={4.4} fill={RED} />
                </g>
              )}
              {i === 2 && cog(30, 22, 1.5)}
              {i === 3 && (
                <g stroke={INK} strokeWidth={1.4} strokeLinejoin="round">
                  <path d="M22,30 H38 L36,41 H24 Z" fill="#F2EEE7" />
                  <path d="M30,30 V12" stroke="#5F7F58" strokeWidth={2.2} strokeLinecap="round" />
                  <path d="M30,18 C22,18 18,13 17,7 C25,7 30,11 30,18 Z M30,21 C38,21 42,16 43,10 C35,10 30,14 30,21 Z" fill={GREEN} />
                </g>
              )}
            </svg>
            <b>{s.n}</b>
            <span>{s.what}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
