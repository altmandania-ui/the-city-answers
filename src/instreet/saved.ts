// The tests that were saved, with their photographs. They stay in this browser (IndexedDB): a photograph is too big for localStorage,
// and it is sent nowhere.
import type { Lines } from './camera'
import type { Post } from './detect'

export type Light = 'soft' | 'left' | 'right' | 'back' | 'front'
export type Stand = {
  s: number; t: number; turn: number; size: number
  /** metres above the ground */
  lift?: number
  mirror?: boolean
  /** only what is added, on the fence or the wall that is in the picture */
  bare?: boolean
  /** only what is added, on each of these posts of the picture */
  posts?: Post[]
}
/** a photograph and what is known of the street in it */
export type Shot = { photo: Blob; w: number; h: number; mm: number | null; street: string; /** metres, as written by hand */ own: number | null; lines: Lines; road: 'left' | 'right'; light: Light; /** taken facing the wall */ front?: boolean; credit?: string }
export type Test = { id: string; item: number; at: string; shot: Shot; stand: Stand; setting: boolean; small: string; picture: Blob | null }

const open = () => new Promise<IDBDatabase>((yes, no) => {
  const r = indexedDB.open('in-street', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('tests', { keyPath: 'id' })
  r.onsuccess = () => yes(r.result)
  r.onerror = () => no(r.error)
})
async function ask<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise<T>((yes, no) => {
    const t = db.transaction('tests', mode)
    const r = f(t.objectStore('tests'))
    t.oncomplete = () => (db.close(), yes(r.result))
    t.onerror = t.onabort = () => (db.close(), no(t.error))
  })
}
export const allTests = () => ask<Test[]>('readonly', (s) => s.getAll() as IDBRequest<Test[]>).then((l) => l.sort((a, b) => b.at.localeCompare(a.at)), () => [])
export const keep = (t: Test) => ask('readwrite', (s) => s.put(t))
export const drop = (id: string) => ask('readwrite', (s) => s.delete(id))
