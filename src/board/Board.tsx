import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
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
  /** the rest of what is said about a square, opened by clicking the child's square again */
  more?: (i: number) => React.ReactNode
  onSelect: (i: number) => void
  /** squares where today stopped the child on this walk: a red chalk mark stays */
  marks?: Set<number>
  /** the child is being held on a square that stops it */
  held?: boolean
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

export function Board({ layout, board, current, onSelect, layer = null, mode = 'weekday', direction = 'both', onPathChange, onPlace, more, marks, held }: Props) {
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
  // where the city answers on a weekday, a place shows the catalog's own drawing of its detail (public/catalog/<n>.svg)
  const CATALOG_FOR: Record<string, number> = { door: 2, 'character-corner': 4, 'tama-fence': 7, 'hopscotch-crossing': 1, 'school-gate': 12 }
  const vignetteHref = (id: string, file: string) =>
    board === 'responsive' && m === 'weekday' && dir !== 'C' && CATALOG_FOR[id] ? `${import.meta.env.BASE_URL}catalog/${CATALOG_FOR[id]}.svg` : `${ILLUSTRATIONS}${file}.svg`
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
  // the square under the pointer lifts so its words can be read; a click on the child's square opens the rest
  const [hover, setHover] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const isOpen = open && !!more
  const focus = isOpen ? current : hover ?? current
  // the square that was clicked opens when the child gets there
  const [want, setWant] = useState<number | null>(null)
  useEffect(() => {
    if (want !== null && current === want) {
      setOpen(true)
      setWant(null)
    } else setOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])
  useEffect(() => setOpen(false), [board])
  useEffect(() => {
    const k = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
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
  const tokenSize = layout.name === 'wide' ? 92 : 72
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
      className={`board board-${layout.name} is-${board} mode-${m} dir-${dir}${layer ? ' has-layer' : ''}${isOpen ? ' has-focus' : ''}`}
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

      {/* the squares as the catalog draws a slab: a side under every face */}
      <g className="slabs" aria-hidden="true">
        {placed.cells.map((pc) => (
          <polygon key={pc.index} className={`slab${pc.cell.kind === 'station' ? ' is-station' : ''}`} points={pc.points.map((p) => `${p.x},${p.y + 9}`).join(' ')} />
        ))}
      </g>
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
          const cls = ['cell', `cell-${cell.kind}`, isCurrent && 'is-current', cell.kind === 'square' && !text && 'is-empty', sideBySide && 'is-side', inLayer(pc.index) && 'in-layer', faded(pc.index) && 'is-faded', m === 'night' && Math.abs(pc.index - current) <= 1 && 'is-lit', m !== 'weekday' && SILENT[m](cell) && 'is-silent', cell.kind === 'square' && `chalk-${cell.number % 4}`, marks?.has(pc.index) && 'is-marked', focus === pc.index && 'is-focus']
            .filter(Boolean)
            .join(' ')
          const fs = cell.kind === 'station' ? (sideBySide ? fitFont(text, pc.text.w - 50, pc.text.h - 8, 40, 0.62, 0) : fitFont(text, pc.text.w - 10, pc.text.h - 34, layout.name === 'wide' ? 32 : 40, 0.62, 0)) : fitFont(text, pc.text.w - 4, pc.text.h - 14, 23)
          return (
            <g
              key={`${board}-${cell.id}`}
              className={cls}
              role="button"
              tabIndex={0}
              aria-current={isCurrent ? 'step' : undefined}
              style={{ ['--d' as string]: `${pc.index * 28}ms` }}
              onClick={() => {
                if (pc.index === current) setOpen((o) => !o)
                else {
                  setOpen(false)
                  setWant(pc.index)
                  onSelect(pc.index)
                }
              }}
              onMouseEnter={() => setHover(pc.index)}
              onMouseLeave={() => setHover((h) => (h === pc.index ? null : h))}
              onKeyDown={onKey(pc.index)}
            >
              {/* invisible exact shape for clicks and the focus ring; the drawn shape is wobbly */}
              <polygon className="hit" points={pc.points.map((p) => `${p.x},${p.y}`).join(' ')} />
              <polygon className="face" points={pc.points.map((p) => `${p.x},${p.y}`).join(' ')} />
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
                      {cell.kind === 'walk' || !text ? (
                        <>
                          <span className="visually-hidden">{cell.number}</span>
                          <svg className="cell-steps" viewBox="0 0 40 40" aria-hidden="true">
                            <path d="M 14 30 c -3 0 -4 -4 -3 -8 c 1 -3 5 -3 5 1 c 0 4 0 7 -2 7 Z M 26 18 c -3 0 -4 -4 -3 -8 c 1 -3 5 -3 5 1 c 0 4 0 7 -2 7 Z" />
                            <circle cx={11.5} cy={33.5} r={1.4} />
                            <circle cx={23.5} cy={21.5} r={1.4} />
                          </svg>
                        </>
                      ) : (
                        <span className="cell-n">{cell.number}</span>
                      )}
                      {text && <span className="visually-hidden">: </span>}
                      {text && (
                        <span className="visually-hidden">{text}</span>
                      )}
                      {/* pictures instead of words: a back arrow where today sends the child back, the layer colours where the city answers */}
                      {board === 'today' && cell.kind === 'square' && cell.penalty && (
                        <svg className="cell-penalty" viewBox="0 0 24 24" aria-label="עצירה">
                          <path d="M 5 12 A 7 7 0 1 0 8 6.5 M 8 2 V 6.5 H 12.5" />
                        </svg>
                      )}
                      {board === 'responsive' && cell.kind === 'square' && text && cell.layerIds.length > 0 && (
                        <span className="cell-dots" aria-hidden="true">
                          {cell.layerIds.map((id) => (
                            <i key={id} style={{ background: `var(--${data.layers.find((l) => l.id === id)?.colour})` }} />
                          ))}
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

      {/* today's red marks: where the street stopped the child */}
      <g className="marks" aria-hidden="true">
        {[...(marks ?? [])].map((i) => (
          <path key={i} className="mark" d={sketches.cells[i].line} />
        ))}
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
              className={`vignette vignette-${v.size}${focus === v.cellIndex ? ' is-focus' : ''}${inLayer(v.cellIndex) ? ' in-layer' : ''}${faded(v.cellIndex) ? ' is-faded' : ''}${onPlace ? ' is-link' : ''}`}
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
                href={vignetteHref(v.id, file)}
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
            opacity={Math.hypot(t.box.x + t.box.w / 2 - tokenAt.x, t.box.y + t.box.h / 2 - tokenAt.y) < 90 ? 0.15 : undefined}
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
        <g className={`token${held ? ' is-held' : ''}`} style={{ transform: `translate(${tokenAt.x}px, ${tokenAt.y}px)` }} aria-hidden="true">
          <image
            href={`${ILLUSTRATIONS}child-catalog.svg`}
            x={-tokenSize * 0.3}
            y={-tokenSize * 1.25}
            width={tokenSize * 0.6}
            height={tokenSize * 1.35}
          />
        </g>
      )}

      {/* the square in focus says its sentence on a paper pill, like a name on a map; opened, it adds its sources and its place */}
      {focus !== null && !dragging && (() => {
        const pc = placed.cells[focus]
        const c = pc.cell
        const st = c.kind === 'walk' ? null : stationById.get(c.stationId)
        const words = c.kind === 'square' ? cellText(c, board, dir) : c.kind === 'station' && board === 'today' ? st?.childExperience : ''
        if (!isOpen && !words) return null
        const W = 620
        const H = 300
        const anchor = focus === current ? { x: tokenAt.x, y: tokenAt.y - tokenSize * 0.95 } : { x: pc.center.x, y: pc.center.y - layout.band * 0.5 }
        const x = Math.max(4, Math.min(layout.width - W - 4, anchor.x - W / 2))
        const y = Math.max(-40, anchor.y - H)
        return (
          <foreignObject x={x} y={y} width={W} height={H} className="say-fo">
            <div className={`say${isOpen ? ' is-open' : ''}${focus === current ? ' is-child' : ''}`} style={{ ['--tip' as string]: `${anchor.x - x}px` }}>
              {isOpen && <span className="say-more">{more!(focus)}</span>}
              {words && <span className="say-words">{words}</span>}
              {words && <span className="say-tip" aria-hidden="true" />}
            </div>
          </foreignObject>
        )
      })()}
    </svg>
  )
}
