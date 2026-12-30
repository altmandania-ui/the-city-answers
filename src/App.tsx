import { SchoolHead, SchoolMaps, Tabs } from './components/SchoolHead'
import { foundOf, openTab, type Tab, bringWalk, openWalk } from './find/back'
import { child } from './find/child.json'
import { canThink } from './find/api'
import { catalogItems } from './catalog/catalogData'
import { ItemView } from './catalog/ItemView'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board, cellText } from './board/Board'
import { builtInPaths, narrow, wide } from './board/layouts'
import { EditBar } from './components/EditBar'
import { tagsIn } from './components/Sources'
import { Note, firstSentence, untag } from './components/Note'
import { Lost } from './components/Lost'
import { Opening } from './components/Opening'
import { Fold } from './components/Fold'
import { STATION_LINKS } from './web/links'
import { LayerChips } from './components/Layers'
import { History } from './components/History'
import { MapView } from './maps/MapView'
import { KnowledgeMap, setWorld } from './web/KnowledgeMap'
import { SheetView } from './sheets/SheetView'
import { SchoolFacts, SchoolView, schools } from './sheets/SchoolView'
import { worldOf } from './sheets/worlds'
import { IsoCatalog } from './catalog/IsoCatalog'
import { NewItemView } from './catalog/NewInstallations'
import { newItem } from './catalog/newItems'
import { cameFrom, setFrom } from './find/back'
import { FindSchool } from './find/FindSchool'
import { CityPage } from './city/CityPage'
import { Catalog, PlaceCard } from './components/Place'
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
  const [current, setCurrent] = useState(0)
  const [layer, setLayer] = useState<string | null>(null)
  const [view, setView] = useState<'board' | 'history' | 'catalog' | 'map' | 'web' | 'hoods' | 'schools' | 'find' | 'city' | 'lost'>(() => viewOf(location.hash))
  // the place whose details are open (a drawing that was clicked)
  // night and Shabbat colour only the board; every other page keeps the day paper
  useEffect(() => applyPalette(view === 'board' && shownMode === 'night' ? night : view === 'board' && shownMode === 'shabbat' ? shabbat : day), [shownMode, view])
  // one note at a time, in one place: the time mode, the direction, the layer, or the child's square
  // the knowledge map of another school: #web/school-…
  const [mapSchool, setMapSchool] = useState<string | null>(() => schoolOf(location.hash))
  // the school of the project that is open on the search page's map: it belongs to the maps of the research, any other school to a new analysis
  const [found, setFound] = useState<string | null>(() => foundOf(location.hash))
  // the other pages read the knowledge map's places and trees as ארנון's: outside the map, the world is ארנון's again
  if (view !== 'web') setWorld(null)
  const [note, setNote] = useState<'mode' | 'dir' | 'layer' | null>(null)
  const [place, setPlace] = useState<string | null>(null)
  // the details catalog: which tab, which item is open, which map code it is filtered by
  const [catalogTab, setCatalogTab] = useState<'iso' | 'places'>(() => (location.hash === '#catalog/places' ? 'places' : 'iso'))
  // #details opens the first item, whose 1:20 detail is one click away; #catalog/7 opens item 7
  const [isoOpen, setIsoOpen] = useState<number | null>(() => itemOf(location.hash))
  // every page and every catalog item has its own address, to send a specific thing (the knowledge map keeps its own part after #web)
  useEffect(() => {
    const h = location.hash
    const want =
      view === 'catalog' ? `#catalog${isoOpen ? `/${isoOpen}` : catalogTab === 'places' ? '/places' : ''}`
      : view === 'web' ? (h.startsWith('#web') ? h : '#web')
      : view === 'map' ? (h === '#gate' ? h : '#map')
      : view === 'schools' ? (h.startsWith('#schools') ? h : '#schools')
      : view === 'find' ? (h.startsWith('#find') ? h : '#find')
      : view === 'city' ? (h.startsWith('#city') ? h : '#city')
      : view === 'lost' ? h
      : `#${view}`
    if (h !== want) history.replaceState(null, '', want)
  }, [view, isoOpen, catalogTab])
  useEffect(() => {
    const on = () => {
      setView(viewOf(location.hash))
      setMapSchool(schoolOf(location.hash))
      setFound(foundOf(location.hash))
      if (location.hash.startsWith('#catalog') || location.hash === '#details') {
        setIsoOpen(itemOf(location.hash))
        setCatalogTab(location.hash === '#catalog/places' ? 'places' : 'iso')
      }
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const [isoFilter, setIsoFilter] = useState<string | null>(null)
  // a sheet opened from a school leads back to it, for as long as the catalog is open
  useEffect(() => {
    if (view !== 'catalog') setFrom(null)
  }, [view])
  // where the map opens when another view sends us there
  const [mapStart, setMapStart] = useState<{ map: 'route' | 'gate'; code: string | null } | null>(null)
  useEffect(() => {
    if (view !== 'map') setMapStart(null)
  }, [view])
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
  // nothing moves on load: the child waits at the door, and "הלאה" in her bubble walks her to the next square with something to read
  const nextStop = cells.findIndex((c, i) => i > current && (c.kind === 'station' || (c.kind === 'square' && !!cellText(c, board, shownDirection))))

  // Arrow keys walk the token. Hebrew reads right to left, so the left arrow is "next".
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      if (view !== 'board') return
      if (e.key === 'Escape' && note) setNote(null)
      else if (e.key === 'Escape' && place) setPlace(null)
      else if (e.key === 'Escape' && layer) setLayer(null)
      else if (e.key === 'ArrowLeft') go(current + 1)
      else if (e.key === 'ArrowRight') go(current - 1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, go, layer, note, place, view])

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

  useEffect(() => setNote(null), [board, shownMode, shownDirection, layer, current, view])
  const noteContent = (() => {
    if (note === 'mode' && shownMode !== 'weekday')
      return (
        <Note
          title={MODES.find((md) => md.id === shownMode)!.label}
          lead={[untag(data.timeModes.rule.split(':')[1]?.split('.')[0] ?? '') + '.', firstSentence(data.timeModes[shownMode])]}
          full={[data.timeModes.rule, data.timeModes[shownMode]]}
          tags={[]}
        />
      )
    if (note === 'dir' && shownDirection !== 'both') {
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
    }
    if (note === 'layer' && layer) {
      const l = data.layers.find((x) => x.id === layer)!
      const list = l.whatCityDoes.includes(';')
      return (
        <Note
          title={l.name}
          lead={list ? [] : [l.whatCityDoes]}
          pills={list ? l.whatCityDoes.split(/;\s*/) : l.ideas.split(/,\s*/)}
          full={list ? [`רעיונות: ${l.ideas}`] : []}
          tags={l.basis.map((b) => b.source)}
        />
      )
    }
    return null
  })()

  // the answer to "למה?" for a square, read where it was asked (in the child's bubble or beside a drawing)
  const whyFor = (i: number) => {
    const c = cells[i]
    if (c.kind === 'walk') return null
    const st = data.stations.find((x) => x.id === c.stationId)
    const step = c.kind === 'square' ? data.scenarios.find((x) => x.id === c.step?.[0])?.steps.find((x) => x.n === Number(c.step?.slice(1))) : undefined
    const tags = c.kind === 'square' ? c.sources : st ? [...st.sources, ...tagsIn(st.sourceNote ?? '')] : []
    const title = st?.name ?? ''
    if (c.kind === 'station' && st) {
      if (board === 'today') return { title, lead: [st.today].filter(Boolean), full: st.sourceNote ? [st.sourceNote] : [], tags }
      // the city's answers at this station: its squares' own sentences, as written
      const sq = cells.filter((x) => x.kind === 'square' && x.stationId === st.id)
      const lead = [...new Set(sq.map((x) => cellText(x, 'responsive', shownDirection)).filter(Boolean))]
      const steps = sq.flatMap((x) => (x.kind === 'square' && x.step ? [data.scenarios.find((y) => y.id === x.step![0])?.steps.find((y) => y.n === Number(x.step!.slice(1)))] : []))
      const full = [...new Set(steps.flatMap((y) => y?.why.map((w) => w.text) ?? []))]
      // the station's catalog items: those stated for its squares (web/links.ts)
      const stItems = shownDirection === 'C' ? [] : [...new Set((STATION_LINKS.find((l) => l.stationId === st.id)?.bySquare ?? []).flatMap((b) => b.items))]
      return { title, lead, full, tags: [...tags, ...sq.flatMap((x) => (x.kind === 'square' ? x.sources : []))], items: stItems }
    }
    // the catalog items that are this square's answer, where the project's own material states the link (web/links.ts)
    const items = board === 'responsive' && shownDirection !== 'C' ? (STATION_LINKS.flatMap((l) => l.bySquare).find((b) => b.square === c.id)?.items ?? []) : []
    if (board === 'responsive' && step) return { title: untag(step.title).replace(/\.$/, ''), lead: [firstSentence(step.whatHappens)], full: step.why.map((w) => w.text), tags, items }
    if (tags.length === 0 && items.length === 0) return null
    return { title, lead: [], full: [], tags, items }
  }

  return (
    <div className={`app is-${board} mode-${shownMode}`}>
      <header className="top">
        <h1 className="display title">{data.intro.title}</h1>
        <nav className="main-nav" aria-label="חלקי האתר">
          {(
            [
              ['board', 'הלוח'],
              ['maps', 'מפות החקירה'],
              ['catalog', 'פרטים'],
              ['new', 'ניתוח מפה חדשה'],
              ['history', 'איך הגענו לכאן'],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              className="history-link"
              aria-current={(view === 'map' || view === 'web' || view === 'schools' || (view === 'find' && found) ? 'maps' : view === 'find' || view === 'city' ? 'new' : view) === v ? 'page' : undefined}
              onClick={() => {
                // the maps of the research open on the school that is open already, else on ארנון
                if (v === 'maps') return openTab(found ?? mapSchool ?? 'school-arnon', 'layers')
                if (v === 'new') return void (location.hash = '#city')
                setView(v)
              }}
            >
              {label}
            </button>
          ))}
          <button type="button" className="history-link to-street" onPointerEnter={() => bringWalk(found ?? mapSchool ?? 'school-arnon')} onFocus={() => bringWalk(found ?? mapSchool ?? 'school-arnon')} onClick={() => openWalk(found ?? mapSchool ?? 'school-arnon')}>
            <svg viewBox="1100 742 44 138" aria-hidden="true" dangerouslySetInnerHTML={{ __html: child.svg }} />
            הליכה בתלת־ממד
          </button>
        </nav>
        {view === 'board' && (
          <div className="board-toggle" role="group" aria-label="איזה לוח">
            <button type="button" aria-pressed={board === 'today'} onClick={() => setBoard('today')}>
              היום
            </button>
            <button type="button" aria-pressed={board === 'responsive'} onClick={() => setBoard('responsive')}>
              העיר עונה
            </button>
          </div>
        )}
      </header>

      {view === 'lost' ? (
        <Lost />
      ) : view === 'web' ? (
        <main className="stage stage-web is-full">
          {/* the knowledge map of each school: ארנון is the first, the others open in the same section */}
          <KnowledgeMap schools={<MapHead slug={mapSchool} />} world={mapSchool ? worldOf(schools.find((x) => x.slug === mapSchool)!) : null}
            extra={mapSchool ? (api) => <SchoolFacts school={schools.find((x) => x.slug === mapSchool)!} {...api} /> : undefined}
          />
        </main>
      ) : view === 'find' ? (
        <FindSchool />
      ) : view === 'city' ? (
        <CityPage />
      ) : view === 'schools' ? (
        <SchoolView />
      ) : view === 'hoods' ? (
        <SheetView />
      ) : view === 'map' ? (
        <MapView
          onOpenCode={openCodeInCatalog}
          start={mapStart}
          onOpenStation={(i) => {
            go(i)
            setView('board')
          }}
        />
      ) : view === 'history' ? (
        <main className="stage stage-history">
          <History />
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
            {isoOpen && cameFrom() && (
              <p className="fs-backline">
                <a href={cameFrom()!.hash}>חזרה ל{cameFrom()!.name}</a>
              </p>
            )}
            {catalogTab !== 'places' ? (
              isoOpen && newItem(isoOpen) ? (
                <NewItemView open={isoOpen} onOpen={setIsoOpen} />
              ) : isoOpen ? (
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
          <div className="controls" aria-hidden={board === 'today' || undefined} {...(board === 'today' ? { inert: true } : {})}>
            <Fold icon="when" label="מתי" peek={shownMode !== 'weekday' ? MODES.find((md) => md.id === shownMode)!.label : undefined}>
              <div className="mode-tabs" role="group" aria-label="מתי">
                {MODES.map((md) => (
                  <button key={md.id} type="button" aria-pressed={shownMode === md.id} onClick={() => setMode(md.id)}>
                    {md.label}
                  </button>
                ))}
                {shownMode !== 'weekday' && <Why on={note === 'mode'} onClick={() => setNote(note === 'mode' ? null : 'mode')} />}
              </div>
            </Fold>
            <Fold icon="direction" label="כיוון" peek={shownDirection !== 'both' ? DIRECTIONS.find((d) => d.id === shownDirection)!.label : undefined}>
              <div className="direction-filter" role="group" aria-label="כיוון">
                {DIRECTIONS.map((d) => (
                  <button key={d.id} type="button" aria-pressed={shownDirection === d.id} onClick={() => setDirection(d.id)}>
                    {d.label}
                  </button>
                ))}
                {shownDirection !== 'both' && <Why on={note === 'dir'} onClick={() => setNote(note === 'dir' ? null : 'dir')} />}
              </div>
            </Fold>
            <Fold
              icon="layers"
              label="שכבות"
              peek={
                <span className="fold-dots" aria-hidden="true">
                  {data.layers.map((l) => (
                    <i key={l.id} className={layer && layer !== l.id ? 'is-off' : undefined} style={{ background: `var(--${l.colour})` }} />
                  ))}
                </span>
              }
            >
              <LayerChips active={layer} onChange={setLayer} />
              {layer && <Why on={note === 'layer'} onClick={() => setNote(note === 'layer' ? null : 'layer')} />}
            </Fold>
          </div>
          {/* one note line, the same place for every "למה?" */}
          <div className="note-line" aria-live="polite">
            {noteContent}
            <Opening board={board} mode={shownMode} />
          </div>
          <Board layout={layout} board={board} current={current} onSelect={walkTo} marks={marks} held={held} layer={layer} mode={shownMode} direction={shownDirection} onPathChange={editing ? setPath : undefined}
            why={whyFor}
            onNext={editing ? undefined : () => (nextStop === -1 ? go(0) : walkTo(nextStop))}
            nextIndex={nextStop}
            onSwap={
              editing
                ? undefined
                : () => {
                    // at the gate, today's walk is over: the turn starts the same way again, where the city answers
                    if (board === 'today' && current === cells.length - 1) go(0)
                    setBoard(board === 'today' ? 'responsive' : 'today')
                  }
            }
            ending={board === 'responsive' && shownMode === 'weekday' && shownDirection !== 'C' ? firstSentence(data.gradualIndependence) : undefined}
          />
        </div>
      </main>
      )}
    </div>
  )
}

/** the knowledge map's head: the search page's own, on the square of the layers */
function MapHead({ slug }: { slug: string | null }) {
  const now = slug ?? 'school-arnon'
  return (
    <div className="km-head">
      <SchoolHead current={now} name={schools.find((x) => x.slug === now)!.title} onSchool={(s) => openTab(s, 'layers')} />
      <Tabs has={['layers', 'think', 'data', 'around', 'all'].filter((t) => t !== 'think' || canThink) as Tab[]} tab="layers" onTab={(t) => openTab(now, t)} />
      <SchoolMaps slug={now} now={slug ? 'way' : 'stations'} />
    </div>
  )
}

/** the one "למה?" button: the same pill everywhere */
function Why({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button type="button" className="why" aria-expanded={on} onClick={onClick}>
      למה?
    </button>
  )
}

/** the page an address opens: #board, #map (#gate), #catalog (#details, #catalog/7), #web (and its own parts), #history, #city (#city/haifa) */
function viewOf(hash: string): 'board' | 'history' | 'catalog' | 'map' | 'web' | 'hoods' | 'schools' | 'find' | 'city' | 'lost' {
  const first = hash.replace(/^#/, '').split('/')[0]
  return first === 'find' ? 'find' : first === 'city' ? 'city' : first === 'web' || first === 'schools' ? 'web' : first === 'hoods' ? 'hoods' : first === 'history' ? 'history' : first === 'catalog' || first === 'details' ? 'catalog' : first === 'map' || first === 'gate' ? 'map' : first === '' || first === 'board' ? 'board' : 'lost'
}
function schoolOf(hash: string): string | null {
  const [first, second] = hash.replace(/^#/, '').split('/')
  return first === 'web' && schools.some((x) => x.slug === second) ? second : null
}
function itemOf(hash: string): number | null {
  if (hash === '#details') return 1
  const m = /^#(?:catalog|details)\/(\d+)$/.exec(hash)
  // #catalog/13 to /16 are the four new ones, by their number in the catalog
  return m ? (newItem(Number(m[1]))?.n ?? catalogItems.find((c) => c.n === Number(m[1]))?.n ?? null) : null
}
