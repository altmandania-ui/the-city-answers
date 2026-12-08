// One catalog item on one screen. A strip of all twelve items on top (jump between them, no going back and forth),
// then the item's name and the ways to look at it: the drawing, its rendering and materials, the 1:20 detail,
// and the design options. Every view of the item is here; none is a separate page.
import { useState } from 'react'
import { catalogItems } from './catalogData'
import { IsoCard, itemSrc } from './IsoCatalog'
import { DesignOptions } from './DesignOptions'
import { DetailCard, DetailSheet } from '../details/DetailSheet'
import { detailsSheet } from '../details/detailsData'
import { vignettesSheet } from '../details/vignettesData'

type Mode = 'item' | 'vig' | 'sheet' | 'options'

type Props = {
  open: number
  onOpen: (n: number | null) => void
  onShowOnMap: (code: string) => void
  onOpenGate: () => void
}

export function ItemView({ open, onOpen, onShowOnMap, onOpenGate }: Props) {
  const [mode, setMode] = useState<Mode>('item')
  const [mark, setMark] = useState<number | null>(null)
  const item = catalogItems.find((i) => i.n === open)!
  const vig = vignettesSheet.details.find((d) => d.catalog.includes(open))
  const sheet = detailsSheet.details.find((d) => d.catalog.includes(open))

  const modes: { id: Mode; label: string }[] = [
    { id: 'item', label: 'הפרט' },
    ...(vig ? [{ id: 'vig' as const, label: 'הדמיה וחומרים' }] : []),
    ...(sheet ? [{ id: 'sheet' as const, label: 'פרט 1:20' }] : []),
    { id: 'options', label: 'אפשרויות עיצוב' },
  ]
  const shown: Mode = modes.some((x) => x.id === mode) ? mode : 'item'
  const pick = (n: number) => {
    setMark(null)
    onOpen(n)
  }

  return (
    <section className="item-view" aria-labelledby="item-title">
      <nav className="item-strip" aria-label="כל הפרטים">
        <button type="button" className="item-strip-all" onClick={() => onOpen(null)}>
          כל הפרטים
        </button>
        <ul>
          {catalogItems.map((i) => (
            <li key={i.n}>
              <button type="button" aria-pressed={i.n === open} aria-label={`${i.n} ${i.name}`} title={i.name} onClick={() => pick(i.n)}>
                <img src={itemSrc(i)} alt="" />
                <span>{i.n}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <header className="item-head">
        <h2 id="item-title" className="display">
          <span className="item-n">{item.n}</span> {item.name}
        </h2>
        <div className="item-modes" role="group" aria-label="איך לראות את הפרט">
          {modes.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={shown === x.id}
              onClick={() => {
                setMark(null)
                setMode(x.id)
              }}
            >
              {x.label}
            </button>
          ))}
        </div>
      </header>

      <div className="item-body">
        {shown === 'item' && <IsoCard open={open} onOpen={onOpen} onShowOnMap={onShowOnMap} onOpenGate={onOpenGate} />}
        {(shown === 'vig' || shown === 'sheet') && (
          <div className="sheet-row">
            <DetailSheet compact sheet={shown === 'vig' ? vignettesSheet : detailsSheet} detail={(shown === 'vig' ? vig : sheet)!.id} onDetail={() => {}} mark={mark} onMark={setMark} />
            <DetailCard sheet={shown === 'vig' ? vignettesSheet : detailsSheet} detail={(shown === 'vig' ? vig : sheet)!.id} mark={mark} onMark={setMark} onOpenCatalog={pick} />
          </div>
        )}
        {shown === 'options' && <DesignOptions compact item={item} onPick={pick} onBack={() => setMode('item')} />}
      </div>
    </section>
  )
}
