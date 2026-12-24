// The school a catalog sheet was opened from, so the sheet can lead back to it.
export type From = { hash: string; name: string }
let from: From | null = null
export const cameFrom = () => from
export const setFrom = (f: From | null) => void (from = f)
