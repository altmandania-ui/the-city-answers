// The maps that were saved, on the first page of "ניתוח מפה חדשה".
import { useState } from 'react'
import { savedMaps, setSaved, type Shelf } from './variants'
import './variants.css'

const day = (iso: string) => new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' })
export function SavedMaps() {
  const [maps, setMaps] = useState<Shelf>(savedMaps)
  const [gone, setGone] = useState<Shelf[number] | null>(null)
  if (!maps.length && !gone) return null
  return (
    <section className="sm" aria-labelledby="sm-title">
      <h2 id="sm-title">המפות ששמרתם</h2>
      <ul>
        {maps.map((m) => (
          <li key={m.key}>
            <a href={m.book.href}><b>{m.book.title}</b><span>{[m.book.where, m.book.list.length > 1 && `${m.book.list.length} גרסאות`, day(m.book.changed)].filter(Boolean).join(' · ')}</span></a>
            <button type="button" aria-label={`להסיר מהרשימה את ${m.book.title}`} onClick={() => (setSaved(m.key, null), setGone(m), setMaps(savedMaps()))}>להסיר</button>
          </li>
        ))}
      </ul>
      {gone && <p role="status">{gone.book.title} ירדה מהרשימה. <button type="button" onClick={() => (setSaved(gone.key, gone.book.saved), setGone(null), setMaps(savedMaps()))}>להחזיר</button></p>}
    </section>
  )
}
