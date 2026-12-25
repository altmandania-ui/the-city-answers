// The strip of all sixteen items above an open one.
import { useLayoutEffect, useRef } from 'react'
import { catalogItems } from './catalogData'
import { newItems, type NewItem } from './newItems'

/** a new item's isometric drawing */
export const isoSrc = (i: NewItem, part = 'iso') => `${import.meta.env.BASE_URL}${i.image.replace(/\.svg$/, `-${part}.svg`)}`

const all = [
  ...catalogItems.map((i) => ({ n: i.n, shown: i.n, name: i.name, src: `${import.meta.env.BASE_URL}${i.image}` })),
  ...newItems.map((i) => ({ n: i.n, shown: i.shown, name: i.name, src: isoSrc(i) })),
]

export function ItemStrip({ open, onOpen }: { open: number; onOpen: (n: number | null) => void }) {
  const list = useRef<HTMLUListElement>(null)
  // the open item is in view when the strip is longer than the screen
  useLayoutEffect(() => {
    const ul = list.current
    const on = ul?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!ul || !on || ul.scrollWidth <= ul.clientWidth) return
    const a = ul.getBoundingClientRect()
    const b = on.getBoundingClientRect()
    if (b.left < a.left || b.right > a.right) ul.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2)
  }, [open])
  return (
    <nav className="item-strip" aria-label="כל הפרטים">
      <button type="button" className="item-strip-all" onClick={() => onOpen(null)}>
        כל הפרטים
      </button>
      <ul ref={list}>
        {all.map((i) => (
          <li key={i.n}>
            <button type="button" aria-pressed={i.n === open} aria-label={`${i.shown} ${i.name}`} title={i.name} onClick={() => onOpen(i.n)}>
              <img src={i.src} alt="" />
              <span>{i.shown}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
