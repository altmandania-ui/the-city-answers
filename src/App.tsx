import { ItemView } from './catalog/ItemView'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './board/Board'
import { builtInPaths, narrow, wide } from './board/layouts'
import { EditBar } from './components/EditBar'
import { NotePill } from './components/NotePill'
import { SourceList, tagsIn } from './components/Sources'
import { Note, firstSentence, untag } from './components/Note'
import { LayerChips } from './components/Layers'
import { History } from './components/History'
import { MapView } from './maps/MapView'
import { IsoCatalog } from './catalog/IsoCatalog'
import { Catalog, PlaceCard, placeById } from './components/Place'
import { cells, data, DIRECTIONS, MODES, type Board as BoardState, type Direction, type Mode } from './data'
import { applyPalette, day, night, shabbat } from './theme'

// ?edit=1: drag the path's points (see src/board/EditHandles.tsx)
const editing = new URLSearchParams(location.search).get('edit') === '1'

// ?mode=night or ?mode=shabbat opens the responsive board in that mode (for the crit, and for testing)
const startMode = ((): Mode => {
  const q = new URLSearchParams(location.search).get('mode')
  return q === 'night' || q === 'shabbat' ? q : 'weekday'
})()

const NARROW_QUERY = '(max-width: 760px)'

function useNarrow() {
  const [isNarrow, set] = useState(() => window.matchMedia(NARROW_QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia(NARROW_QUERY)
    const on = () => set(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return isNarrow
}

export default function App() {
  const [board, setBoardState] = useState<BoardState>(startMode === 'weekday' ? 'today' : 'responsive')
  const [mode, setModeState] = useState<Mode>(startMode)
  // modes belong to the responsive board: picking one shows that board, and the today board is always a weekday morning
  const [direction, setDirectionState] = useState<Direction>('both')
  const setBoard = (b: BoardState) => {
    setBoardState(b)
    if (b === 'today') {
      setModeState('weekday')
      setDirectionState('both')
    }
  }
  const setMode = (m: Mode) => {
    setModeState(m)
    setBoardState('responsive')
    // alternative C is a weekday school street; it has no night or Shabbat version
    if (m !== 'weekday' && direction === 'C') setDirectionState('both')
  }
  // the directions belong to the responsive board too
  const setDirection = (d: Direction) => {
    setDirectionState(d)
    if (d !== 'both') setBoardState('responsive')
    if (d === 'C') setModeState('weekday')
  }
  const shownDirection: Direction = board === 'today' ? 'both' : direction
  const shownMode: Mode = board === 'today' ? 'weekday' : mode
  useEffect(() => applyPalette(shownMode === 'night' ? night : shownMode === 'shabbat' ? shabbat : day), [shownMode])
  const [current, setCurrent] = useState(0)
  const [layer, setLayer] = useState<string | null>(null)
  const [view, setView] = useState<'board' | 'history' | 'catalog' | 'map'>(() =>
    location.hash === '#history' ? 'history' : location.hash === '#catalog' || location.hash === '#details' ? 'catalog' : location.hash === '#map' || location.hash === '#gate' ? 'map' : 'board',
  )
  // the place whose details are open (a drawing that was clicked)
  const [place, setPlace] = useState<string | null>(null)
  // the details catalog: which tab, which item is open, which map code it is filtered by
  const [catalogTab, setCatalogTab] = useState<'iso' | 'places'>('iso')
  // #details opens the first item, whose 1:20 detail is one click away
  const [isoOpen, setIsoOpen] = useState<number | null>(() => (location.hash === '#details' ? 1 : null))
  const [isoFilter, setIsoFilter] = useState<string | null>(null)
  // where the map opens when another view sends us there
  const [mapStart, setMapStart] = useState<{ map: 'route' | 'gate'; code: string | null } | null>(null)
  const openCodeInCatalog = (code: string) => {
    setIsoFilter(code)
    setIsoOpen(null)
    setCatalogTab('iso')
    setView('catalog')
  }
  const isNarrow = useNarrow()
  const base = isNarrow ? narrow : wide
  // in edit mode the path is live state; otherwise it is the one in layouts.ts (or saved in paths.json)
  const [paths, setPaths] = useState({ wide: wide.d, narrow: narrow.d })
  const layout = useMemo(() => (editing ? { ...base, d: paths[base.name] } : base), [base, paths])
  const setPath = useCallback((d: string) => setPaths((p) => ({ ...p, [base.name]: d })), [base.name])

  const timer = useRef<number | undefined>(undefined)
  const pos = useRef(0)
  const boardNow = useRef(board)
  boardNow.current = board
  const go = useCallback((i: number) => {
    window.clearTimeout(timer.current)
    pos.current = Math.max(0, Math.min(cells.length - 1, i))
    setCurrent(pos.current)
  }, [])
  // The rule happens: the child walks square by square. Today, a square that stops the child (penalty) holds it and leaves
  // a red mark; the one that says "חזרו משבצת" sends it back a square first. Where the city answers, it walks straight through.
  const [marks, setMarks] = useState<Set<number>>(() => new Set())
  const [held, setHeld] = useState(false)
  const walkTo = useCallback((target: number) => {
    window.clearTimeout(timer.current)
    setHeld(false)
    const passed = new Set<number>()
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = () => {
      if (pos.current === target) return
      const forward = target > pos.current
      pos.current += forward ? 1 : -1
      setCurrent(pos.current)
      const c = cells[pos.current]
      if (forward && boardNow.current === 'today' && c.kind === 'square' && c.penalty && !passed.has(pos.current)) {
        passed.add(pos.current)
        const at = pos.current
        setMarks((m) => new Set(m).add(at))
        setHeld(true)
        timer.current = window.setTimeout(() => {
          setHeld(false)
          if (c.today?.includes('חזרו')) {
            pos.current -= 1
            setCurrent(pos.current)
            timer.current = window.setTimeout(step, 450)
          } else step()
        }, 750)
        return
      }
      timer.current = window.setTimeout(step, reduce ? 0 : 170)
    }
    step()
  }, [])
  // a new board starts clean
  useEffect(() => setMarks(new Set()), [board])
  // the first time the board is seen, the child walks to the first square that stops it, and stops there. Any click cancels.
  useEffect(() => {
    if (view !== 'board' || board !== 'today' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const first = cells.findIndex((c) => c.kind === 'square' && c.penalty)
    const t = window.setTimeout(() => walkTo(first), 900)
    const cancel = () => {
      window.clearTimeout(t)
      window.removeEventListener('pointerdown', cancel)
    }
    window.addEventListener('pointerdown', cancel)
    return cancel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Arrow keys walk the token. Hebrew reads right to left, so the left arrow is "next".
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      if (view !== 'board') return
      if (e.key === 'Escape' && place) setPlace(null)
      else if (e.key === 'Escape' && layer) setLayer(null)
      else if (e.key === 'ArrowLeft') go(current + 1)
      else if (e.key === 'ArrowRight') go(current - 1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, go, layer, place, view])

  // On the phone the board scrolls: keep the token in view.
  const lastScrolled = useRef(current)
  useEffect(() => {
    // only when the token moves, not on first load
    if (lastScrolled.current === current) return
    lastScrolled.current = current
    if (!isNarrow) return
    const el = document.querySelector('.cell.is-current')
    if (!el) return
    // centre the square in the part of the screen above the card
    const r = el.getBoundingClientRect()
    const cardTop = document.querySelector('.card')?.getBoundingClientRect().top ?? window.innerHeight
    const top = window.scrollY + r.top + r.height / 2 - cardTop / 2
    window.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [current, isNarrow])

  return (
    <div className={`app is-${board} mode-${shownMode}`}>
      <header className="top">
        <h1 className="display title">{data.intro.title}</h1>
        <nav className="main-nav" aria-label="חלקי האתר">
          {(
            [
              ['board', 'הלוח'],
              ['map', 'מפה'],
              ['catalog', 'פרטים'],
              ['history', 'איך הגענו לכאן'],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              className="history-link"
              aria-current={view === v ? 'page' : undefined}
              onClick={() => {
                if (v === 'map') setMapStart(null)
                setView(v)
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        {view === 'board' && (
          <div className="board-controls">
        <div className="board-toggle" role="group" aria-label="איזה לוח">
          <button type="button" aria-pressed={board === 'today'} onClick={() => setBoard('today')}>
            היום
          </button>
          <button type="button" aria-pressed={board === 'responsive'} onClick={() => setBoard('responsive')}>
            העיר עונה
          </button>
        </div>
        {board === 'responsive' && <div className="mode-tabs" role="group" aria-label="מתי">
          {MODES.map((md) => (
            <button key={md.id} type="button" title={md.id === 'weekday' ? undefined : plain(data.timeModes[md.id])} aria-pressed={shownMode === md.id && board === 'responsive'} onClick={() => setMode(md.id)}>
              {md.label}
            </button>
          ))}
          {shownMode !== 'weekday' && (
            <NotePill label="למה?">
              <Note
                title={MODES.find((md) => md.id === shownMode)!.label}
                lead={[untag(data.timeModes.rule.split(':')[1]?.split('.')[0] ?? '') + '.', firstSentence(data.timeModes[shownMode])]}
                full={[data.timeModes.rule, data.timeModes[shownMode]]}
                tags={[]}
              />
            </NotePill>
          )}
        </div>}
          </div>
        )}
      </header>

      {view === 'map' ? (
        <MapView
          start={mapStart}
          onOpenStation={(i) => {
            go(i)
            setView('board')
          }}
          onOpenCode={openCodeInCatalog}
        />
      ) : view === 'history' ? (
        <main className="stage stage-history">
          <History onBack={() => setView('board')} />
        </main>
      ) : view === 'catalog' ? (
        <main className="stage stage-catalog is-full">
          <div className="catalog-main">
            <div className="map-tabs catalog-tabs" role="group" aria-label="איזה קטלוג">
              <button type="button" aria-pressed={catalogTab !== 'places'} onClick={() => setCatalogTab('iso')}>
                קטלוג הפרטים
              </button>
              <button type="button" aria-pressed={catalogTab === 'places'} onClick={() => setCatalogTab('places')}>
                המקומות בלוח
              </button>
            </div>
            {catalogTab !== 'places' ? (
              isoOpen ? (
                <ItemView
                  open={isoOpen}
                  onOpen={setIsoOpen}
                  onShowOnMap={(code) => {
                    setMapStart({ map: 'route', code })
                    setView('map')
                  }}
                  onOpenGate={() => {
                    setMapStart({ map: 'gate', code: null })
                    setView('map')
                  }}
                />
              ) : (
                <IsoCatalog open={isoOpen} onOpen={setIsoOpen} filter={isoFilter} onFilter={setIsoFilter} />
              )
            ) : place ? (
              <PlaceCard
                id={place}
                onSelect={(i) => {
                  go(i)
                  setPlace(null)
                  setView('board')
                }}
                onClose={() => setPlace(null)}
              />
            ) : (
              <Catalog active={place} onOpen={setPlace} />
            )}
          </div>
        </main>
      ) : (
      <main className="stage is-full stage-board">
        <div className="board-wrap">
          {editing && (
            <EditBar
              paths={paths}
              current={base.name}
              changed={paths[base.name] !== builtInPaths[base.name]}
              onReset={() => setPath(builtInPaths[base.name])}
            />
          )}
          {board === 'responsive' && <div className="direction-filter" role="group" aria-label="כיוון">
            <span className="row-label" aria-hidden="true">
              כיוון
            </span>
            {DIRECTIONS.map((d) => (
              <button key={d.id} type="button" title={plain(data.scenarios.find((s) => s.id === d.id)?.description)} aria-pressed={shownDirection === d.id} onClick={() => setDirection(d.id)}>
                {d.label}
              </button>
            ))}
            {shownDirection !== 'both' && (
              <NotePill label="למה?">
                {(() => {
                  const sc = data.scenarios.find((x) => x.id === shownDirection)!
                  const [body, ideas] = sc.description.split('הרעיונות:')
                  return (
                    <Note
                      title={sc.name}
                      lead={[firstSentence(body)]}
                      pills={ideas ? untag(ideas).replace(/\.$/, '').split(/,\s*/).map((x) => x.replace(/^ו(?=ה)/, '').trim()) : undefined}
                      full={[sc.description]}
                      tags={[]}
                    />
                  )
                })()}
              </NotePill>
            )}
          </div>}
          <div className="layer-row">
            <span className="row-label" aria-hidden="true">
              שכבות
            </span>
            <LayerChips active={layer} onChange={setLayer} />
            {layer && (() => {
              const l = data.layers.find((x) => x.id === layer)!
              return (
                <NotePill label="למה?">
                  <Note
                    title={l.name}
                    lead={l.whatCityDoes.includes(';') ? [] : [l.whatCityDoes]}
                    pills={l.whatCityDoes.includes(';') ? l.whatCityDoes.split(/;\s*/) : l.ideas.split(/,\s*/)}
                    full={l.whatCityDoes.includes(';') ? [`רעיונות: ${l.ideas}`] : []}
                    tags={l.basis.map((b) => b.source)}
                  />
                </NotePill>
              )
            })()}
          </div>
          <Board layout={layout} board={board} current={current} onSelect={walkTo} marks={marks} held={held} layer={layer} mode={shownMode} direction={shownDirection} onPathChange={editing ? setPath : undefined} onPlace={(id) => go(placeById.get(id)!.cellIndex)}
            more={(i) => {
              const c = cells[i]
              const st = c.kind === 'walk' ? null : data.stations.find((x) => x.id === c.stationId)
              const tags = c.kind === 'square' ? c.sources : c.kind === 'station' && st ? [...st.sources, ...tagsIn(st.sourceNote ?? '')] : []
              const placeId = c.kind !== 'walk' ? c.vignette : null
              return (
                <>
                  {tags.length > 0 && (
                    <NotePill label={`מקורות (${tags.length})`}>
                      <SourceList tags={tags} />
                    </NotePill>
                  )}
                  {placeId && (
                    <button type="button" className="pill" onClick={() => { setCatalogTab('places'); setView('catalog') }}>
                      המקום בפרטים
                    </button>
                  )}
                </>
              )
            }}
          />
        </div>
      </main>
      )}
    </div>
  )
}

/** a text for a tooltip: the same words, without the source tags in square brackets */
function plain(t?: string) {
  return t ? t.replace(/\s*\[[^\]]*\]/g, '').trim() : undefined
}
