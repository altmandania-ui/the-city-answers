// A map that a person analyses: its variants (each a tab), the steps back and forward in each, and whether it was saved to the list
// of "ניתוח מפה חדשה". Everything stays in this browser. What a variant holds is one line of words, the same that the page
// writes into the address of a plan; the page knows how to read it, and nothing here does.
import { useEffect, useRef, useState } from 'react'

export type Variant = { id: number; name: string; words: string }
export type Book = { title: string; where: string; href: string; list: Variant[]; now: number; /** the day it was saved to the list */ saved: string | null; changed: string }
export type Shelf = { key: string; book: Book }[]

const PREFIX = 'new-map/'
export const bookKey = (...parts: string[]) => PREFIX + parts.join('/')
export function readBook(key: string): Book | null {
  try {
    const b = JSON.parse(localStorage.getItem(key) ?? 'null') as Book | null
    return b && Array.isArray(b.list) && b.list.length ? b : null
  } catch {
    return null
  }
}
const write = (key: string, b: Book) => { try { localStorage.setItem(key, JSON.stringify(b)); return true } catch { return false } }

/** the maps that were saved, the last changed first */
export function savedMaps(): Shelf {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX))
      .flatMap((key) => { const book = readBook(key); return book?.saved ? [{ key, book }] : [] })
      .sort((a, b) => b.book.changed.localeCompare(a.book.changed))
  } catch {
    return []
  }
}
/** takes a map off the list, or puts it back. The work itself stays */
export const setSaved = (key: string, saved: string | null) => { const b = readBook(key); if (b) write(key, { ...b, saved }) }

const nextId = (list: Variant[]) => Math.max(0, ...list.map((v) => v.id)) + 1
export const nameOfNew = (id: number) => `גרסה ${id}`

/** the book a page opens with. `sent`: a plan that came in the address is a variant of its own, and nothing that was here is lost */
export function openBook(key: string, about: Pick<Book, 'title' | 'where' | 'href'>, first: string, blank: string, sent: string | null): Book {
  const was = readBook(key)
  const book: Book = was ? { ...was, ...about } : { ...about, list: [{ id: 1, name: nameOfNew(1), words: first }], now: 1, saved: null, changed: new Date().toISOString() }
  if (sent === null) return book
  const same = book.list.find((v) => v.words === sent)
  if (same) return { ...book, now: same.id }
  // nothing was done here yet: the plan takes the empty place
  if (!was && first === blank) return { ...book, list: [{ id: 1, name: 'תוכנית שנשלחה', words: sent }] }
  const id = nextId(book.list)
  return { ...book, list: [...book.list, { id, name: 'תוכנית שנשלחה', words: sent }], now: id }
}

type Steps = { back: string[]; forward: string[] }
const MOST = 100
/** the steps of every variant, for as long as the site is open: going to the catalog and coming back keeps them */
const walked = new Map<string, Steps>()

/** `words`: what the page shows now. `open`: makes the page show other words */
export function useVariants({ key, first, words, open, blank }: { key: string; first: Book; words: string; open: (words: string) => void; blank: string }) {
  const [book, setBook] = useState(first)
  const [closed, setClosed] = useState<{ v: Variant; at: number } | null>(null)
  const [failed, setFailed] = useState(false)
  const now = book.list.find((v) => v.id === book.now) ?? book.list[0]
  const stepsOf = (id: number): Steps => {
    const k = `${key}#${id}`
    let s = walked.get(k)
    if (!s) walked.set(k, (s = { back: [], forward: [] }))
    return s
  }
  /** words that were opened from here, so their arrival is not a step of the person */
  const awaited = useRef<string | null>(null)
  const show = (w: string) => {
    if (w === words) return
    awaited.current = w
    open(w)
  }
  // the page opens on the variant that was open last
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    show(now.words)
  }) // once; the page is ready by then
  const seen = useRef(words)
  useEffect(() => {
    if (seen.current === words) return
    seen.current = words
    const ours = awaited.current === words
    awaited.current = null
    if (words === now.words) return
    if (!ours) {
      const s = stepsOf(now.id)
      s.back = [...s.back, now.words].slice(-MOST)
      s.forward = []
    }
    setBook((b) => ({ ...b, list: b.list.map((v) => (v.id === now.id ? { ...v, words } : v)), changed: new Date().toISOString() }))
  }, [words]) // eslint-disable-line react-hooks/exhaustive-deps
  // a map that was only looked at is not kept
  useEffect(() => {
    if (book.saved || book.list.length > 1 || book.list[0].words !== blank || readBook(key)) setFailed(!write(key, book))
  }, [key, book, blank])

  const put = (list: Variant[], id: number) => setBook((b) => ({ ...b, list, now: id, changed: new Date().toISOString() }))
  const step = (from: 'back' | 'forward', to: 'back' | 'forward') => {
    const s = stepsOf(now.id)
    const w = s[from].at(-1)
    if (w === undefined) return
    s[from] = s[from].slice(0, -1)
    s[to] = [...s[to], now.words]
    put(book.list.map((v) => (v.id === now.id ? { ...v, words: w } : v)), now.id)
    show(w)
  }
  return {
    book, now, closed, failed,
    canBack: stepsOf(now.id).back.length > 0,
    canForward: stepsOf(now.id).forward.length > 0,
    back: () => step('back', 'forward'),
    forward: () => step('forward', 'back'),
    isBlank: words === blank,
    /** an ordinary change, so a step back undoes it */
    reset: () => open(blank),
    select: (id: number) => {
      const v = book.list.find((x) => x.id === id)
      if (!v || id === now.id) return
      setBook((b) => ({ ...b, now: id }))
      show(v.words)
    },
    add: (from: 'copy' | 'blank') => {
      const id = nextId([...book.list, ...(closed ? [closed.v] : [])])
      const w = from === 'copy' ? now.words : blank
      setClosed(null)
      put([...book.list, { id, name: nameOfNew(id), words: w }], id)
      show(w)
    },
    close: (id: number) => {
      const at = book.list.findIndex((v) => v.id === id)
      if (at < 0 || book.list.length < 2) return
      const list = book.list.filter((v) => v.id !== id)
      setClosed({ v: book.list[at], at })
      const next = id === now.id ? list[Math.max(0, at - 1)] : now
      put(list, next.id)
      if (next !== now) show(next.words)
    },
    reopen: () => {
      if (!closed) return
      put([...book.list.slice(0, closed.at), closed.v, ...book.list.slice(closed.at)], closed.v.id)
      setClosed(null)
      show(closed.v.words)
    },
    rename: (id: number, name: string) => name.trim() && setBook((b) => ({ ...b, list: b.list.map((v) => (v.id === id ? { ...v, name: name.trim().slice(0, 40) } : v)) })),
    save: (on: boolean) => setBook((b) => ({ ...b, saved: on ? new Date().toISOString() : null })),
  }
}
