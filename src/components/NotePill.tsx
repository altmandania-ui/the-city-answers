// One way, everywhere, to keep a text out of sight until it is asked for: a small paper pill;
// a click opens the text in a paper note right under it. A click outside or Esc closes it.
import { useEffect, useRef, useState, type ReactNode } from 'react'

export function NotePill({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', out)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', out)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <span ref={ref} className={`note-pill ${className}`}>
      <button type="button" className="pill" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {label}
      </button>
      {open && <span className="note-pill-body">{children}</span>}
    </span>
  )
}
