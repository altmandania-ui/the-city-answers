import { DetailCard, DetailSheet } from './details/DetailSheet'
import { Key, SYM } from './components/Key'
import { detailsSheet } from './details/detailsData'
import { vignettesSheet } from './details/vignettesData'
import { DesignOptions } from './catalog/DesignOptions'
import { catalogItems } from './catalog/catalogData'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './board/Board'
import { builtInPaths, narrow, wide } from './board/layouts'
import { EditBar } from './components/EditBar'
import { Card } from './components/Card'
import { LayerCard, LayerChips } from './components/Layers'
import { History } from './components/History'
import { MapView } from './maps/MapView'
import { IsoCard, IsoCatalog } from './catalog/IsoCatalog'
import { Catalog, PlaceCard } from './components/Place'
import { cells, data, DIRECTIONS, MODES, type Board as BoardState, type Direction, type Mode } from './data'
import { Rich } from './components/Card'
import { Sources, tagsIn } from './components/Sources'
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
  const [catalogTab, setCatalogTab] = useState<'iso' | 'sheet' | 'vignettes' | 'places'>(() => (location.hash === '#details' ? 'sheet' : 'iso'))
  // "פרטים · 1:20": which of the three details, and which numbered part is marked
  const [sheetDetail, setSheetDetail] = useState(1)
  const [sheetMark, setSheetMark] = useState<number | null>(null)
  // "פרטים · הדמיה": which of the five moments, and which numbered part is marked
  const [vigDetail, setVigDetail] = useState(1)
  const [vigMark, setVigMark] = useState<number | null>(null)
  const [isoOpen, setIsoOpen] = useState<number | null>(null)
  const [isoOptions, setIsoOptions] = useState(false)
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

  const go = useCallback((i: number) => setCurrent(Math.max(0, Math.min(cells.length - 1, i))), [])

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
        <div className="mode-tabs" role="group" aria-label="מתי">
          {MODES.map((md) => (
            <button key={md.id} type="button" aria-pressed={shownMode === md.id && board === 'responsive'} onClick={() => setMode(md.id)}>
              {md.label}
            </button>
          ))}
        </div>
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
        <main className={`stage stage-catalog${catalogTab === 'iso' ? ' is-full' : ''}`}>
          <div className="catalog-main">
            <div className="map-tabs catalog-tabs" role="group" aria-label="איזה קטלוג">
              <button type="button" aria-pressed={catalogTab === 'iso'} onClick={() => setCatalogTab('iso')}>
                קטלוג הפרטים
              </button>
              <button type="button" aria-pressed={catalogTab === 'sheet'} onClick={() => setCatalogTab('sheet')}>
                פרטים 1:20
              </button>
              <button type="button" aria-pressed={catalogTab === 'vignettes'} onClick={() => setCatalogTab('vignettes')}>
                הדמיה וחומרים
              </button>
              <button type="button" aria-pressed={catalogTab === 'places'} onClick={() => setCatalogTab('places')}>
                המקומות בלוח
              </button>
            </div>
            {catalogTab === 'iso' && isoOptions && isoOpen ? (
              <DesignOptions item={catalogItems.find((i) => i.n === isoOpen)!} onPick={setIsoOpen} onBack={() => setIsoOptions(false)} />
            ) : catalogTab === 'sheet' ? (
              <DetailSheet sheet={detailsSheet} detail={sheetDetail} onDetail={setSheetDetail} mark={sheetMark} onMark={setSheetMark} />
            ) : catalogTab === 'vignettes' ? (
              <DetailSheet sheet={vignettesSheet} detail={vigDetail} onDetail={setVigDetail} mark={vigMark} onMark={setVigMark} />
            ) : catalogTab === 'iso' ? (
              isoOpen ? (
                <IsoCard
                  open={isoOpen}
                  onOpen={setIsoOpen}
                  onShowOnMap={(code) => {
                    setMapStart({ map: 'route', code })
                    setView('map')
                  }}
                  onOptions={() => setIsoOptions(!isoOptions)}
                  optionsOpen={isoOptions}
                  onOpenGate={() => {
                    setMapStart({ map: 'gate', code: null })
                    setView('map')
                  }}
                />
              ) : (
                <IsoCatalog open={isoOpen} onOpen={setIsoOpen} filter={isoFilter} onFilter={setIsoFilter} />
              )
            ) : (
              <Catalog active={place} onOpen={setPlace} />
            )}
          </div>
          {catalogTab === 'sheet' || catalogTab === 'vignettes' ? (
            <DetailCard
              sheet={catalogTab === 'sheet' ? detailsSheet : vignettesSheet}
              detail={catalogTab === 'sheet' ? sheetDetail : vigDetail}
              mark={catalogTab === 'sheet' ? sheetMark : vigMark}
              onMark={catalogTab === 'sheet' ? setSheetMark : setVigMark}
              onOpenCatalog={(n) => {
                setIsoOptions(false)
                setIsoFilter(null)
                setIsoOpen(n)
                setCatalogTab('iso')
              }}
            />
          ) : catalogTab === 'iso' ? null : place ? (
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
            <section className="card">
              <p className="muted">בחרו מקום מהקטלוג כדי לראות את הפרטים שלו.</p>
            </section>
          )}
        </main>
      ) : (
      <main className="stage">
        <div className="board-wrap">
          {editing && (
            <EditBar
              paths={paths}
              current={base.name}
              changed={paths[base.name] !== builtInPaths[base.name]}
              onReset={() => setPath(builtInPaths[base.name])}
            />
          )}
          <div className="direction-filter" role="group" aria-label="כיוון">
            <span className="row-label" aria-hidden="true">
              כיוון
            </span>
            {DIRECTIONS.map((d) => (
              <button key={d.id} type="button" aria-pressed={shownDirection === d.id} onClick={() => setDirection(d.id)}>
                {d.label}
              </button>
            ))}
          </div>
          <div className="layer-row">
            <span className="row-label" aria-hidden="true">
              שכבות
            </span>
            <LayerChips active={layer} onChange={setLayer} />
          </div>
          <Board layout={layout} board={board} current={current} onSelect={go} layer={layer} mode={shownMode} direction={shownDirection} onPathChange={editing ? setPath : undefined} onPlace={setPlace} />
          {shownDirection !== 'both' && (
            <div className="direction-note">
              <p>
                <Rich text={data.scenarios.find((s) => s.id === shownDirection)?.description ?? ''} />
              </p>
              <Sources tags={tagsIn(data.scenarios.find((s) => s.id === shownDirection)?.description ?? '')} />
            </div>
          )}
          <Key
            items={[
              {
                sym: (
                  <>
                    {SYM.band('var(--path)')}
                    <circle cx={22} cy={10} r={4} fill="var(--yellow)" stroke="#2f2c2a" strokeWidth={0.8} />
                  </>
                ),
                label: 'תחנה',
              },
              { sym: SYM.band('var(--path)', 0.6), label: 'צעד בדרך' },
              ...(shownMode === 'weekday'
                ? [{ sym: <text x={15} y={15} className="lgd-time">7:40</text>, label: 'שעה בדרך (להמחשה)' }]
                : []),
              { sym: <path d="M 4 10 H 26" stroke="#2f2c2a" strokeWidth={1.2} strokeDasharray="1.5 2.5" />, label: 'ציור של מקום, מחובר לצעד שלו' },
              { sym: <circle cx={15} cy={10} r={5} fill="var(--accent)" stroke="#2f2c2a" strokeWidth={0.8} />, label: 'שכבה: לחיצה צובעת את הצעדים שלה' },
            ]}
          />
          {shownMode === 'weekday' ? (
            <p className="time-note">השעות להמחשה: כ־{data.board.timing.routeMeters} מטר בקצב של {data.board.timing.metersPerMinute} מטר בדקה.</p>
          ) : (
            <div className="mode-note">
              <p>
                <Rich text={data.timeModes.rule} />
              </p>
              <details className="sources">
                <summary>למה ככה {shownMode === 'night' ? 'בלילה' : 'בשבת'}?</summary>
                <p>
                  <Rich text={data.timeModes[shownMode]} />
                </p>
                <Sources tags={[...tagsIn(data.timeModes.rule), ...tagsIn(data.timeModes[shownMode])]} />
              </details>
            </div>
          )}
        </div>
        {place ? (
          <PlaceCard id={place} onSelect={(i) => { go(i); setPlace(null) }} onClose={() => setPlace(null)} />
        ) : layer ? (
          <LayerCard layerId={layer} board={board} current={current} onSelect={go} onClose={() => setLayer(null)} />
        ) : (
          <Card index={current} board={board} mode={shownMode} direction={shownDirection} onStep={go} />
        )}
      </main>
      )}
    </div>
  )
}
