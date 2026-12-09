import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { untag } from '../components/Note'
import { SourceList, tagsIn } from '../components/Sources'
import { cells, data, stationById, type Board as BoardState, type Cell, type Direction, type Mode } from '../data'
import { grain, misregistration } from '../theme'
import { EditHandles } from './EditHandles'
import { placeBoard } from './geometry'
import type { Layout } from './layouts'
import { chalkDoodle, sketchLine, sketchPolygon, sketchRect } from './sketch'
import { GoMark, MoreMark, SayMark, SwapMark } from './signs'
import { catalogItems } from '../catalog/catalogData'
import { SPECS } from '../catalog/designSpecs'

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
  /** what is said about a square when "למה?" is asked: Aya's sentence, then her full text and sources; null when nothing */
  why?: (i: number) => { title: string; lead: string[]; full: string[]; tags: string[]; items?: number[] } | null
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
  /** the walk button in the child's bubble: on to the next square that has something to read */
  onNext?: () => void
  /** where that walk goes: a square's index, or -1 for back to the start */
  nextIndex?: number
  /** show this same square on the other board */
  onSwap?: () => void
  /** at the gate, the walk's ending: the project's own sentence, as written (without its tags) */
  ending?: string
}

export function Board({ layout, board, current, onSelect, layer = null, mode = 'weekday', direction = 'both', onPathChange, why, marks, held, onNext, nextIndex = -1, onSwap, ending }: Props) {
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
  // hover (and keyboard focus) only lifts a square; only the child speaks, on her own square
  const [hover, setHover] = useState<number | null>(null)
  const focus = current
  // the drawing she is at: the one of her own square, else the nearest drawing of the place she is walking through
  // (a walk square belongs to the place before it). It wakes when she arrives and answers her state; the others rest.
  const here = useMemo(() => {
    const placeOf = (i: number) => { const c = cells[i]; return c.kind === 'walk' ? null : c.stationId }
    let at = current
    while (at > 0 && !placeOf(at)) at--
    const place = placeOf(at)
    const mine = placed.vignettes.filter((v) => placeOf(v.cellIndex) === place)
    if (mine.length === 0) return -1
    return mine.reduce((a, b) => (Math.abs(b.cellIndex - current) < Math.abs(a.cellIndex - current) ? b : a)).cellIndex
  }, [current, placed])
  // the square whose "למה?" is open: the child's (in her bubble) or a drawing's (beside the drawing)
  const [whyAt, setWhyAt] = useState<number | null>(null)
  const [whyMore, setWhyMore] = useState(false)
  useEffect(() => {
    setWhyAt(null)
    setWhyMore(false)
  }, [current, board, dir])
  useEffect(() => setWhyMore(false), [whyAt])
  useEffect(() => {
    if (whyAt === null) return
    const k = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        setWhyAt(null)
      }
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [whyAt])
  const toggleWhy = (i: number) => setWhyAt((w) => (w === i ? null : i))
  // the path is one tab stop: the child's square; when she moves, keyboard focus moves with her
  const svgRef = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const el = svgRef.current
    if (!el || !el.contains(document.activeElement)) return
    el.querySelector<SVGGElement>(`.cell[data-index="${current}"]`)?.focus()
  }, [current])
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
  const FIG_H = layout.name === 'wide' ? 108 : 90
  // the token stands on the upper edge of its square, so the square's text stays readable
  const tokenAt = token
    ? (() => {
        const n = token.normal.y > 0 ? { x: -token.normal.x, y: -token.normal.y } : token.normal
        // her feet on the upper part of her slab, clear of the station's name
        const k = layout.band * 0.2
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
      ref={svgRef}
      className={`board board-${layout.name} is-${board} mode-${m} dir-${dir}${layer ? ' has-layer' : ''}${here !== -1 ? ' has-here' : ''}`}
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
          <path key={v.id} className={v.cellIndex === here ? 'is-here' : undefined} d={sketches.ties[i]} />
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
          const cls = ['cell', `cell-${cell.kind}`, isCurrent && 'is-current', cell.kind === 'square' && !text && 'is-empty', sideBySide && 'is-side', inLayer(pc.index) && 'in-layer', faded(pc.index) && 'is-faded', m === 'night' && Math.abs(pc.index - current) <= 1 && 'is-lit', m !== 'weekday' && SILENT[m](cell) && 'is-silent', cell.kind === 'square' && `chalk-${cell.number % 4}`, marks?.has(pc.index) && 'is-marked', hover === pc.index && 'is-hover']
            .filter(Boolean)
            .join(' ')
          const fs = cell.kind === 'station' ? (sideBySide ? fitFont(text, pc.text.w - 50, pc.text.h - 8, 40, 0.62, 0) : fitFont(text, pc.text.w - 10, pc.text.h - 34, layout.name === 'wide' ? 32 : 40, 0.62, 0)) : fitFont(text, pc.text.w - 4, pc.text.h - 14, 23)
          return (
            <g
              key={`${board}-${cell.id}`}
              className={cls}
              role="button"
              tabIndex={pc.index === current ? 0 : -1}
              data-index={pc.index}
              aria-current={isCurrent ? 'step' : undefined}
              style={{ ['--d' as string]: `${pc.index * 28}ms` }}
              onClick={() => onSelect(pc.index)}
              onMouseEnter={() => setHover(pc.index)}
              onFocus={() => setHover(pc.index)}
              onBlur={() => setHover((h) => (h === pc.index ? null : h))}
              onMouseLeave={() => setHover((h) => (h === pc.index ? null : h))}
              onKeyDown={onKey(pc.index)}
            >
              {/* invisible exact shape for clicks and the focus ring; the drawn shape is wobbly */}
              <polygon className="hit" points={pc.points.map((p) => `${p.x},${p.y}`).join(' ')} />
              <polygon className="face" points={pc.points.map((p) => `${p.x},${p.y}`).join(' ')} />
              {isCurrent && (
                <polygon
                  className="face-ring"
                  points={pc.points.map((p) => `${pc.center.x + (p.x - pc.center.x) * 0.9},${pc.center.y + (p.y - pc.center.y) * 0.88}`).join(' ')}
                />
              )}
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
                        <span className="visually-hidden">{cell.number}</span>
                      )}
                      {text && <span className="visually-hidden">: </span>}
                      {text && (
                        <span className="visually-hidden">{text}</span>
                      )}
                      {/* pictures instead of words: a back arrow where today sends the child back, the layer colours where the city answers */}
                      {board === 'today' && cell.kind === 'square' && cell.penalty && (
                        <svg className="cell-penalty" viewBox="0 0 24 24" role="img" aria-label="עצירה">
                          <path d="M 5 12 A 7 7 0 1 0 8 6.5 M 8 2 V 6.5 H 12.5" />
                        </svg>
                      )}
                      {/* one quiet sign per square that has something to read: today a small paper bubble (or the stop arrow); where the city answers, its layers' colours */}
                      {cell.kind === 'square' && text && (board === 'today' ? !cell.penalty : cell.layerIds.length === 0 && !layer) && <SayMark />}
                      {/* where the city answers, the square wears its layers' colours; the list beside the board names them */}
                      {board === 'responsive' && !layer && cell.kind === 'square' && text && cell.layerIds.length > 0 && (
                        <span className="cell-layers" aria-hidden="true">
                          {cell.layerIds.map((id) => (
                            <i key={id} style={{ background: `var(--${data.layers.find((l) => l.id === id)?.colour})` }} />
                          ))}
                        </span>
                      )}
                      {/* the chosen layer: one disc on each of its squares; nothing by default */}
                      {board === 'responsive' && layer && inLayer(pc.index) && <span className="cell-disc" aria-hidden="true" />}
                      {board === 'responsive' && cell.kind === 'square' && cell.layerIds.length > 0 && (
                        <span className="visually-hidden">{cell.layerIds.map((id) => data.layers.find((l) => l.id === id)?.name).join(', ')}</span>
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
              className={`vignette vignette-${v.size}${v.cellIndex === here ? ` is-here${held ? ' is-stopped' : ''}` : ''}${focus === v.cellIndex ? ' is-focus' : ''}${inLayer(v.cellIndex) ? ' in-layer' : ''}${faded(v.cellIndex) ? ' is-faded' : ''}${why ? ' is-link' : ''}`}
              role={why ? 'button' : undefined}
              tabIndex={why ? 0 : undefined}
              aria-label={why ? `למה: ${placeLabel(v.cellIndex)}` : undefined}
              aria-expanded={why ? whyAt === v.cellIndex : undefined}
              aria-hidden={why ? undefined : true}
              onClick={why ? () => toggleWhy(v.cellIndex) : undefined}
              onKeyDown={
                why
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        toggleWhy(v.cellIndex)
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
        {placed.times.map((t, i) => (i !== 0 && i !== placed.times.length - 1) ? null : (
          <text
            key={t.time}
            style={Math.hypot(t.box.x + t.box.w / 2 - tokenAt.x, t.box.y + t.box.h / 2 - tokenAt.y) < 120 ? { opacity: 0 } : undefined}
            x={t.box.x + t.box.w / 2}
            y={t.box.y + t.box.h * 0.78}
            textAnchor="middle"
            className="time"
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
            x={-FIG_H * 0.16}
            y={-FIG_H * 0.92}
            width={FIG_H * 0.32}
            height={FIG_H}
          />
        </g>
      )}

      {/* the child's bubble: her square's sentence and "למה?"; asked, the answer opens in the same bubble */}
      {!dragging && (() => {
        const pc = placed.cells[current]
        const c = pc.cell
        const st = c.kind === 'walk' ? null : stationById.get(c.stationId)
        // a station where the city answers has no sentence of its own in the material: she says its name, and "+" opens its answers
        const words = c.kind === 'square' ? cellText(c, board, dir) : c.kind === 'station' ? (board === 'today' ? st?.childExperience : st?.name) : ''
        const w = why?.(current) ?? null
        if (!words && !w && !onNext && !onSwap) return null
        const open = whyAt === current && w
        const hasText = !!w && (w.lead.length > 0 || w.full.length > 0 || (w.items?.length ?? 0) > 0)
        // night and Shabbat: what the project's own time table says each of this square's layers does then, in place of the morning sentence
        const timeRows = m !== 'weekday' && c.kind === 'square' && words ? c.layerIds.flatMap((id) => { const r = data.timeModes.table.find((t) => t.layerId === id); const l = data.layers.find((x) => x.id === id); return r && l ? [{ id, layer: r.layer, colour: l.colour, text: r[m] }] : [] }) : []
        const goTo = placed.cells[nextIndex === -1 ? 0 : nextIndex].center
        const goDx = goTo.x - pc.center.x
        const goAngle = Math.round((Math.atan2(goTo.y - pc.center.y, goDx) * 180) / Math.PI)
        // the board is the frame: her bubble never leaves it. Where there is no room above her, it opens under her square;
        // its height is cut to the room there is, and a long text scrolls inside it
        // the walk ends at the gate: there, today, the turn to the other board leads; where the city answers, the ending is said
        const atEnd = current === placed.cells.length - 1
        // the same square on the other board, as a quiet second line: the problem and its answer are read together,
        // and the line itself is the way across (it takes the place of the small swap sign)
        const other = board === 'today' ? 'responsive' : 'today'
        const pair = onSwap && c.kind === 'square' && words && timeRows.length === 0 ? cellText(c, other, dir) : ''
        const PAD = layout.name === 'wide' ? 40 : 6
        const anchor = { x: tokenAt.x, y: tokenAt.y - FIG_H * 0.95 }
        const under = tokenAt.y + layout.band * 0.8
        // closed, the note is small and steps aside from the drawing that is answering her; open, it takes the room it needs
        const W = Math.min(open ? 680 : 480, layout.width - PAD * 2)
        const clampX = (v: number) => Math.max(PAD, Math.min(layout.width - W - PAD, v))
        const hv = placed.vignettes.find((v) => v.cellIndex === here)
        const hits = (bx: number, y0: number, y1: number) => !!hv && bx < hv.box.x + hv.box.w + 10 && bx + W > hv.box.x - 10 && y0 < hv.box.y + hv.box.h && y1 > hv.box.y
        const zone = (isBelow: boolean): [number, number] => (isBelow ? [under, under + 150] : [anchor.y - 150, anchor.y])
        const fits = (isBelow: boolean) => (isBelow ? layout.height - under - 8 : anchor.y - 8) >= 150
        const first = anchor.y < 330
        let below = first
        let drop = under
        let x = clampX(anchor.x - W / 2)
        if (!open && hv && hits(x, ...zone(below))) {
          // beside the drawing, with her still under the note; else on her other side
          const sides = [hv.box.x - 10 - W, hv.box.x + hv.box.w + 10].map(clampX).filter((bx) => !hits(bx, ...zone(below)) && anchor.x > bx - 280 && anchor.x < bx + W + 280)
          if (sides.length > 0) x = sides.reduce((p, q) => (Math.abs(q - (anchor.x - W / 2)) < Math.abs(p - (anchor.x - W / 2)) ? q : p))
          else if (fits(!below) && !hits(x, ...zone(!below))) below = !below
          // no room beside it or on her other side: the note opens just under the drawing
          else if (below && layout.height - (hv.box.y + hv.box.h + 8) - 8 >= 150) drop = hv.box.y + hv.box.h + 8
        }
        // beside her, not over her: the little tail would point at nothing, so it is left out
        const aside = anchor.x < x + 30 || anchor.x > x + W - 30
        const top = below ? drop : 0
        const H = Math.max(120, below ? Math.min(720, layout.height - top - 8) : Math.min(720, anchor.y - 8))
        const y = below ? top : anchor.y - H
        return (
          <foreignObject x={x} y={y} width={W} height={H} className="say-fo">
            <div className={`say is-child${below ? ' is-below' : ''}${atEnd ? ' is-end' : ''}${aside ? ` is-aside is-aside-${anchor.x > x + W / 2 ? 'r' : 'l'}` : ''}`} style={{ ['--tip' as string]: `${anchor.x - x}px` }}>
              <span className={`say-words${open ? ' is-open' : ''}`} style={{ maxHeight: H - 24 }} aria-live="polite">
                <span className="say-line">
                  {timeRows.length > 0 ? (
                    <span className="say-time">
                      {timeRows.map((r) => (
                        <span key={r.id} className="say-time-row">
                          <span className="say-time-layer">
                            <i style={{ background: `var(--${r.colour})` }} />
                            {r.layer}
                          </span>
                          {r.text}
                        </span>
                      ))}
                    </span>
                  ) : (
                    words
                  )}
                  {w && (
                    <button
                      type="button"
                      className="sign-btn is-quiet"
                      aria-expanded={!!open}
                      aria-label={open ? 'סגירה' : hasText ? 'עוד על המשבצת' : 'מקורות'}
                      title={open ? 'סגירה' : hasText ? 'עוד' : 'מקורות'}
                      onClick={() => toggleWhy(current)}
                    >
                      <MoreMark open={!!open} sources={!hasText} />
                    </button>
                  )}
                  {onSwap && !pair && (
                    <button type="button" className="sign-btn is-swap" aria-label={atEnd && board === 'today' ? 'אותה דרך, כשהעיר עונה' : board === 'today' ? 'אותה משבצת, כשהעיר עונה' : 'אותה משבצת, היום'} title={board === 'today' ? 'כשהעיר עונה' : 'היום'} onClick={onSwap}>
                      <SwapMark />
                    </button>
                  )}
                </span>
                {atEnd && ending && !open && <span className="say-end">{ending}</span>}
                {pair && !open && (
                  <button type="button" className={`say-pair is-${other}`} aria-label={other === 'responsive' ? `כשהעיר עונה: ${pair}` : `היום: ${pair}`} onClick={onSwap}>
                    <i aria-hidden="true" />
                    {pair}
                  </button>
                )}
                {open && <WhyText w={w} more={whyMore || !hasText} setMore={setWhyMore} />}
                {/* the walk button sits on the bubble's edge, on the side she walks to, and its arrow points along the path */}
                {onNext && (
                  <button
                    type="button"
                    className={`sign-btn is-go say-go is-${goDx < 0 ? 'left' : 'right'}${!words && !w ? ' is-bare' : ''}`}
                    aria-label={nextIndex === -1 ? 'חזרה להתחלה' : 'הלאה, למשבצת הבאה שיש בה מה לקרוא'}
                    title={nextIndex === -1 ? 'מההתחלה' : 'הלאה'}
                    onClick={onNext}
                  >
                    <GoMark toStart={nextIndex === -1} angle={goAngle} />
                  </button>
                )}
              </span>
              <span className="say-tip" aria-hidden="true" />
            </div>
          </foreignObject>
        )
      })()}

      {/* a drawing asked "למה?": its answer opens on a paper note right above the drawing */}
      {!dragging && whyAt !== null && whyAt !== current && (() => {
        const w = why?.(whyAt)
        const v = placed.vignettes.find((pv) => pv.cellIndex === whyAt)
        if (!w || !v) return null
        const c = placed.cells[whyAt].cell
        const words = c.kind === 'square' ? cellText(c, board, dir) : ''
        // the board is the frame here too: with no room above the drawing, the note opens under it; a long text scrolls inside
        const W = Math.min(620, layout.width - 8)
        const ax = v.box.x + v.box.w / 2
        const x = Math.max(4, Math.min(layout.width - W - 4, ax - W / 2))
        const below = v.box.y < 400
        const top = v.box.y + v.box.h - 6
        const H = Math.max(160, below ? Math.min(720, layout.height - top - 8) : Math.min(720, v.box.y - 2))
        const y = below ? top : v.box.y + 6 - H
        return (
          <foreignObject x={x} y={y} width={W} height={H} className="say-fo">
            <div className={`say is-place${below ? ' is-below' : ''}`} style={{ ['--tip' as string]: `${ax - x}px` }}>
              <span className="say-words is-open" style={{ maxHeight: H - 24 }} role="dialog" aria-label={w.title}>
                <span className="say-line">
                  <strong className="say-title">{w.title}</strong>
                  <button type="button" className="sign-btn is-quiet" aria-label="סגירה" title="סגירה" onClick={() => setWhyAt(null)}>
                    <MoreMark open />
                  </button>
                </span>
                {words && <span className="say-sub">{words}</span>}
                <WhyText w={w} more={whyMore} setMore={setWhyMore} />
              </span>
              <span className="say-tip" aria-hidden="true" />
            </div>
          </foreignObject>
        )
      })()}
    </svg>
  )
}

/** the answer to "למה?": Aya's leading sentence; her full text and sources wait behind a quiet link */
function WhyText({ w, more, setMore }: { w: { lead: string[]; full: string[]; tags: string[]; items?: number[] }; more: boolean; setMore: (m: boolean) => void }) {
  const tags = [...new Set([...w.tags, ...w.full.flatMap(tagsIn)])]
  const items = (w.items ?? []).flatMap((n) => catalogItems.find((i) => i.n === n) ?? [])
  // the items' real parts, sizes and materials (designSpecs.ts, copied from the Figma sheet); items of one moment share one list
  const specs = [...new Map(items.flatMap((i) => (SPECS[i.n] ? [[SPECS[i.n].from, SPECS[i.n]] as const] : []))).values()]
  return (
    <span className="say-why-text">
      {items.length > 0 && (
        <span className="say-items">
          {items.map((i) => (
            <span key={i.n} className="say-item">
              <img src={`${import.meta.env.BASE_URL}${i.image}`} alt="" />
              <span className="say-item-name">{i.name}</span>
            </span>
          ))}
        </span>
      )}
      {specs.map((sp) => (
        <span key={sp.from} className="say-spec">
          {sp.lines.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </span>
      ))}
      {w.lead.filter(Boolean).map((l) => (
        <span key={l} className="say-lead">
          {l}
        </span>
      ))}
      {more &&
        w.full.map((f) => (
          <span key={f} className="say-full">
            {untag(f)}
          </span>
        ))}
      {more && tags.length > 0 && <SourceList tags={tags} />}
      {(w.full.length > 0 || tags.length > 0) && (
        <button type="button" className="say-more-link" aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? 'פחות' : 'המלא ומקורות'}
        </button>
      )}
    </span>
  )
}
