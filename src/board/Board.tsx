import { useMemo, useState, type KeyboardEvent } from 'react'
import { cells, data, stationById, type Board as BoardState, type Cell, type Direction, type Mode } from '../data'
import { grain, misregistration } from '../theme'
import { EditHandles } from './EditHandles'
import { placeBoard } from './geometry'
import type { Layout } from './layouts'
import { chalkDoodle, sketchLine, sketchPolygon, sketchRect } from './sketch'

const ILLUSTRATIONS = `${import.meta.env.BASE_URL}illustrations/`

// Squares that go quiet outside a weekday morning. Our reading of the time-mode table in project.md:
// night: sound only at the one dark point by the building site, and feedback "אין";
// Shabbat: sound "שקט: אין התקן שמופעל בידי עוברים".
const SILENT: Record<'night' | 'shabbat', (c: Cell) => boolean> = {
  night: (c) => c.kind === 'square' && (c.layerIds.includes('voice') || (c.layerIds.includes('sound') && c.stationId !== 'tama')),
  shabbat: (c) => c.kind === 'square' && c.layerIds.includes('sound'),
}
const MODE_STAMP = { night: 'לילה', shabbat: 'שבת וחג' } as const

/** Text written on a square for the board being shown. Empty when that thing does not exist today. */
export function cellText(cell: Cell, board: BoardState, direction: Direction = 'both'): string {
  // alternative C keeps only the base squares; the rest are empty
  if (cell.kind === 'square' && board === 'responsive' && direction === 'C' && cell.direction !== 'base') return ''
  if (cell.kind === 'square') return (board === 'today' ? cell.today : cell.responsive) ?? ''
  if (cell.kind === 'station') return stationById.get(cell.stationId)?.name ?? ''
  return ''
}

/** Hebrew label for the square's button. */
export function cellLabel(cell: Cell, board: BoardState): string {
  if (cell.kind === 'station') {
    const s = stationById.get(cell.stationId)!
    return `תחנה ${s.n}: ${s.name}`
  }
  const text = cellText(cell, board)
  return `משבצת ${cell.number}${text ? `: ${text}` : ''}`
}

/** Rough font size so the text fits its box. charW: average character width in em for the font. */
function fitFont(text: string, w: number, h: number, max: number, charW = 0.6, extra = 0.4) {
  for (let fs = max; fs >= 9; fs -= 0.5) {
    const perLine = Math.max(1, Math.floor(w / (fs * charW)))
    const lines = Math.ceil(text.length / perLine) + extra
    if (lines * fs * 1.22 <= h) return fs
  }
  return 9
}

type Props = {
  layout: Layout
  board: BoardState
  current: number
  /** what is said about the current square, shown on the board beside the child, like a label on a map */
  popup?: React.ReactNode
  onSelect: (i: number) => void
  /** the layer that is turned on: its squares are filled with the layer colour, the rest dim */
  layer?: string | null
  /** time mode; only the responsive board has modes */
  mode?: Mode
  /** direction filter: the other direction's squares fade; C empties every square that is not base */
  direction?: Direction
  /** edit mode: draggable path points; called with the new path while dragging */
  onPathChange?: (d: string) => void
  /** clicking a drawing opens its details */
  onPlace?: (id: string) => void
}

export function Board({ layout, board, current, onSelect, layer = null, mode = 'weekday', direction = 'both', onPathChange, onPlace, popup }: Props) {
  const placeLabel = (i: number) => {
    const c = cells[i]
    return c.kind === 'station' ? stationById.get(c.stationId)?.name : c.kind === 'square' ? `משבצת ${c.number}` : ''
  }
  const dir: Direction = board === 'today' ? 'both' : direction
  const faded = (i: number) => {
    const c = cells[i]
    return c.kind === 'square' && ((dir === 'A' && c.direction === 'B') || (dir === 'B' && c.direction === 'A'))
  }
  const m: Mode = board === 'today' ? 'weekday' : mode
  // which drawing file a vignette shows: its state, then the weekday responsive one, then a grey box
  const vignetteFile = (id: string) => {
    const want = board === 'today' ? ['today'] : dir === 'C' ? ['c', 'today'] : m === 'weekday' ? ['responsive'] : [m, 'responsive']
    return want.map((st) => `${id}.${st}`).find((f) => !missing.has(f)) ?? null
  }
  const inLayer = (i: number) => {
    const c = cells[i]
    return !!layer && c.kind === 'square' && c.layerIds.includes(layer)
  }
  const layerColour = layer ? `var(--${data.layers.find((l) => l.id === layer)?.colour})` : undefined
  const [dragging, setDragging] = useState(false)
  const placed = useMemo(() => placeBoard(layout, cells, dragging), [layout, dragging])
  const [missing, setMissing] = useState<Set<string>>(() => new Set())
  // hand-drawn versions of every shape, computed once per layout
  const sketches = useMemo(
    () => ({
      cells: placed.cells.map((pc, i) => sketchPolygon(pc.sketchPoints, 11 + i * 17)),
      // Shabbat: chalk drawings on the walking squares
      chalk: placed.cells.map((pc, i) => (pc.cell.kind === 'walk' ? chalkDoodle(pc.center, layout.band * 0.32, 300 + i, i % 4) : null)),
      vignettes: placed.vignettes.map((v, i) => sketchRect(v.box.x, v.box.y, v.box.w, v.box.h, 501 + i * 13)),
      ties: placed.vignettes.map((v, i) =>
        sketchLine({ x: v.box.x + v.box.w / 2, y: v.box.y + v.box.h / 2 }, placed.cells[v.cellIndex].center, 901 + i * 7),
      ),
    }),
    [placed],
  )
  const riso = grain.opacity > 0 ? `url(#riso-${layout.name})` : undefined
  const shift = (k: keyof typeof misregistration) => `translate(${misregistration[k][0]} ${misregistration[k][1]})`
  const token = placed.cells[current]
  const tokenSize = layout.name === 'wide' ? 64 : 58
  // the token stands on the upper edge of its square, so the square's text stays readable
  const tokenAt = token
    ? (() => {
        const n = token.normal.y > 0 ? { x: -token.normal.x, y: -token.normal.y } : token.normal
        const k = layout.band * 0.42
        return { x: token.center.x + n.x * k, y: token.center.y + n.y * k }
      })()
    : { x: 0, y: 0 }

  const onKey = (i: number) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelect(i)
    }
  }

  return (
    <svg
      className={`board board-${layout.name} is-${board} mode-${m} dir-${dir}${layer ? ' has-layer' : ''}`}
      style={layerColour ? { ['--lc' as string]: layerColour } : undefined}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="group"
      aria-label={board === 'today' ? 'הלוח של היום' : 'הלוח שבו העיר עונה'}
    >
      <defs>
        {/* riso texture inside the colour: ink specks that only land on the fill */}
        <filter id={`riso-${layout.name}`} x="-3%" y="-3%" width="106%" height="106%">
          <feTurbulence type="fractalNoise" baseFrequency={grain.frequency} numOctaves={2} seed={7} result="noise" />
          {/* dark specks where the noise is high, light paper specks where it is low */}
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.17  0 0 0 0 0.15  0 0 0 0 0.14  1.9 0 0 0 -0.82" result="dark" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.99  0 0 0 0 0.98  0 0 0 0 0.92  -1.9 0 0 0 0.62" result="light" />
          <feComposite in="dark" in2="SourceGraphic" operator="in" result="darkIn" />
          <feComposite in="light" in2="SourceGraphic" operator="in" result="lightIn" />
          <feComponentTransfer in="darkIn" result="darkSoft">
            <feFuncA type="linear" slope={grain.opacity} />
          </feComponentTransfer>
          <feComponentTransfer in="lightIn" result="lightSoft">
            <feFuncA type="linear" slope={grain.opacity} />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="lightSoft" />
            <feMergeNode in="darkSoft" />
          </feMerge>
        </filter>
      </defs>

      {/* dashed ties from each vignette to its square, under everything */}
      <g className="ties" aria-hidden="true">
        {placed.vignettes.map((v, i) => (
          <path key={v.id} d={sketches.ties[i]} />
        ))}
      </g>

      {/* the path: one polygon per square, so the dividing lines come for free */}
      <g className="squares">
        {placed.cells.map((pc) => {
          const { cell } = pc
          const text = cellText(cell, board, dir)
          const isCurrent = pc.index === current
          // station squares on a straight horizontal run put the badge beside the name; elsewhere above it
          const sideBySide = layout.name === 'wide' && Math.abs(pc.tangent.x) > 0.8
          const cls = ['cell', `cell-${cell.kind}`, isCurrent && 'is-current', cell.kind === 'square' && !text && 'is-empty', sideBySide && 'is-side', inLayer(pc.index) && 'in-layer', faded(pc.index) && 'is-faded', m === 'night' && Math.abs(pc.index - current) <= 1 && 'is-lit', m !== 'weekday' && SILENT[m](cell) && 'is-silent', cell.kind === 'square' && `chalk-${cell.number % 4}`]
            .filter(Boolean)
            .join(' ')
          const fs = cell.kind === 'station' ? (sideBySide ? fitFont(text, pc.text.w - 50, pc.text.h - 8, 40, 0.62, 0) : fitFont(text, pc.text.w - 10, pc.text.h - 34, layout.name === 'wide' ? 32 : 40, 0.62, 0)) : fitFont(text, pc.text.w, pc.text.h - 18, 19)
          return (
            <g
              key={cell.id}
              className={cls}
              role="button"
              tabIndex={0}
              aria-current={isCurrent ? 'step' : undefined}
              onClick={() => onSelect(pc.index)}
              onKeyDown={onKey(pc.index)}
            >
              {/* invisible exact shape for clicks and the focus ring; the drawn shape is wobbly */}
              <polygon className="hit" points={pc.points.map((p) => `${p.x},${p.y}`).join(' ')} />
              <path className="fill" d={sketches.cells[pc.index].fill} transform={shift(cell.kind === 'station' ? 'station' : 'path')} filter={riso} />
              {m === 'shabbat' && sketches.chalk[pc.index] && <path className="chalk" d={sketches.chalk[pc.index]!} aria-hidden="true" />}
              <path className="line" d={sketches.cells[pc.index].line} style={{ ['--lw' as string]: 1.5 + ((pc.index * 7) % 5) * 0.15 }} />
              <foreignObject x={pc.text.x} y={pc.text.y} width={pc.text.w} height={pc.text.h}>
                <div className="cell-inner">
                  {cell.kind === 'station' ? (
                    <>
                      <span className="visually-hidden">תחנה </span>
                      <span className="station-n">{stationById.get(cell.stationId)?.n}</span>
                      <span className="visually-hidden">: </span>
                      <span className="station-name" style={{ fontSize: fs }}>
                        {text}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="visually-hidden">משבצת </span>
                      <span className="cell-n">{cell.number}</span>
                      {text && <span className="visually-hidden">: </span>}
                      {text && (
                        <span className="cell-text" style={{ fontSize: fs }}>
                          {text}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </foreignObject>
            </g>
          )
        })}
      </g>

      {/* vignettes: one SVG file per state in public/illustrations/; a grey box if a file is missing */}
      <g className="vignettes">
        {placed.vignettes.map((v, i) => {
          const file = vignetteFile(v.id)
          return !file ? (
            <g key={v.id} className={`vignette vignette-${v.size}`}>
              <path className="fill" d={sketches.vignettes[i].fill} transform={shift('placeholder')} filter={riso} />
              <path className="line" d={sketches.vignettes[i].line} />
              <text x={v.box.x + v.box.w / 2} y={v.box.y + v.box.h / 2} textAnchor="middle">
                {v.id}
              </text>
            </g>
          ) : (
            <g
              key={file}
              className={`vignette vignette-${v.size}${inLayer(v.cellIndex) ? ' in-layer' : ''}${faded(v.cellIndex) ? ' is-faded' : ''}${onPlace ? ' is-link' : ''}`}
              role={onPlace ? 'button' : undefined}
              tabIndex={onPlace ? 0 : undefined}
              aria-label={onPlace ? `פרטים: ${placeLabel(v.cellIndex)}` : undefined}
              aria-hidden={onPlace ? undefined : true}
              onClick={onPlace ? () => onPlace(v.id) : undefined}
              onKeyDown={
                onPlace
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onPlace(v.id)
                      }
                    }
                  : undefined
              }
            >
              <rect className="vignette-hit" x={v.box.x - 4} y={v.box.y - 4} width={v.box.w + 8} height={v.box.h + 8} rx={8} />
              <image
                href={`${ILLUSTRATIONS}${file}.svg`}
                x={v.box.x}
                y={v.box.y}
                width={v.box.w}
                height={v.box.h}
                preserveAspectRatio="xMidYMid meet"
                onError={() => setMissing((ms) => new Set(ms).add(file))}
              />
            </g>
          )
        })}
      </g>

      {/* clock times beside the stations (illustrative) */}
      {/* night and Shabbat: a big stamp in the corner, in place of the morning clock times */}
      {m !== 'weekday' && layout.name === 'wide' && (
        <text className="mode-stamp" x={1225} y={92} textAnchor="middle" transform="rotate(-5 1225 70)" aria-hidden="true">
          {MODE_STAMP[m]}
        </text>
      )}

      {/* the clock times are a weekday morning; other modes hide them */}
      <g className="times" aria-hidden="true" display={m === 'weekday' ? undefined : 'none'}>
        {placed.times.map((t, i) => (
          <text
            key={t.time}
            x={t.box.x + t.box.w / 2}
            y={t.box.y + t.box.h * 0.78}
            textAnchor="middle"
            className="time"
            transform={`rotate(${[-4, 3, -2, 4, -3][i % 5]} ${t.box.x + t.box.w / 2} ${t.box.y + t.box.h / 2})`}
          >
            {t.time}
          </text>
        ))}
      </g>

      {onPathChange && <EditHandles d={layout.d} onChange={onPathChange} onDragging={setDragging} />}

      {/* the child token stands on the current square */}
      {token && (
        <g className="token" style={{ transform: `translate(${tokenAt.x}px, ${tokenAt.y}px)` }} aria-hidden="true">
          <image
            href={`${ILLUSTRATIONS}child-token.svg`}
            x={-tokenSize / 2}
            y={-tokenSize * 0.92}
            width={tokenSize}
            height={tokenSize}
          />
        </g>
      )}

      {/* the card of the current square: on the open side of the child, kept inside the board */}
      {token && popup && (() => {
        const W = layout.width * 0.3
        const H = layout.height * 0.62
        const left = token.center.x > layout.width / 2
        const x = left ? Math.max(0, token.center.x - layout.band * 0.8 - W) : Math.min(layout.width - W, token.center.x + layout.band * 0.8)
        const y = Math.max(0, Math.min(layout.height - H, token.center.y - H * 0.35))
        return (
          <foreignObject x={x} y={y} width={W} height={H} className="board-pop-fo">
            <div className={`board-pop${left ? ' is-left' : ''}`}>{popup}</div>
          </foreignObject>
        )
      })()}
    </svg>
  )
}
