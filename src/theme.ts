// All colours live here. Dania tunes the palette in this file only; components read CSS variables.
export const day = {
  paper: '#fdfaeb', // warm cream, sampled from the reference
  ink: '#2b2624', // thin dark linework
  path: '#fab7d9', // the pink path
  pathStation: '#f59fca', // station squares, a step deeper
  accent: '#ee6aa7', // hot pink: clock times, numbers, active buttons
  peach: '#f47b5c',
  yellow: '#ffe84f', // lemon yellow
  blue: '#a9cfe8',
  green: '#a8cf6e',
  muted: '#6f6a64', // descriptions and labels, the grey of the Figma frames
  placeholder: '#ece7dc', // grey boxes that stand in for vignettes until they are drawn
  pathLit: '#fab7d9', // night: the squares around the token (same as path by day)
  litInk: '#2b2624', // text on a lit square
  chalk: '#fffdf4', // Shabbat chalk drawings on the path
  // Shabbat: the squares are drawn in chalk, in four pastel colours
  chalk0: '#f7c6dd',
  chalk1: '#fbe9a0',
  chalk2: '#c4dff0',
  chalk3: '#cfe6b0',
}

// Night set, used by the time modes (step 4). Deep blue-grey paper, not black.
export const night = {
  paper: '#2f3742',
  ink: '#e9e4d8',
  path: '#59606b',
  pathStation: '#69707c',
  accent: '#e59bc2',
  peach: '#c98a78',
  yellow: '#f2d27a',
  blue: '#8cc3d8',
  green: '#9fc2aa',
  muted: '#b3ada2',
  placeholder: '#3d4652',
  pathLit: '#f3d99a', // the soft lit squares around the token
  litInk: '#2b2624',
  chalk: '#fffdf4',
  chalk0: '#f7c6dd',
  chalk1: '#fbe9a0',
  chalk2: '#c4dff0',
  chalk3: '#cfe6b0',
}

/** Shabbat and holidays: the street belongs to people, not devices. Pale asphalt, chalk-coloured squares. */
export const shabbat: Palette = {
  ...day,
  paper: '#ece8e0', // pale asphalt
  path: '#c9c3b8', // the walking squares: plain asphalt with chalk drawings
  pathStation: '#b8b1a5',
}

/** Night tones for the vignettes (scripts/draw-vignettes.ts). */
export const illustrationNight = {
  wall: '#4a5260',
  wallShade: '#3e4652',
  concrete: '#454c57',
  road: '#363d47',
  stone: '#5a5f66',
  stone2: '#4f545b',
  glass: '#2a313b',
  skin: '#d9b69a',
  chalk: '#cfd3d8',
  red: '#b5574e',
  metal: '#6b737b',
  lit: '#f3d99a',
}

export type Palette = typeof day

/** One colour per layer (by layer id). Squares of the layer that is turned on are filled with it. */
export const layerColours: Record<string, string> = {
  safety: '#f47b5c',
  orientation: '#8ec3ea',
  play: '#ffe84f',
  sound: '#a8cf6e',
  explanation: '#c4b0ee',
  community: '#ffb45e',
  voice: '#7fd1c1',
  time: '#d8c4a0',
}

/** Writes a palette into CSS custom properties (--paper, --ink, --path …). */
export function applyPalette(p: Palette, el: HTMLElement = document.documentElement) {
  for (const [k, v] of Object.entries(p)) el.style.setProperty(`--${k}`, v)
  for (const [k, v] of Object.entries(layerColours)) el.style.setProperty(`--layer-${k}`, v)
}

/** Misregistration: how far each colour "plate" sits off the black line, in board units (x, y). */
export const misregistration = {
  path: [2.5, -2] as const,
  station: [3, -1.5] as const,
  placeholder: [-2.5, 2] as const,
}

/** Riso grain inside the colour fills: 0 turns it off. The page's paper texture is in src/styles.css (body). */
export const grain = { opacity: 0.75, frequency: 0.9 }

/** Extra tones for the vignettes (scripts/draw-vignettes.ts). Run `npm run draw` after changing any colour. */
export const illustration = {
  wall: '#f3e8cf',
  wallShade: '#e7d6b6',
  concrete: '#dcd6cb',
  road: '#bfb9ae',
  stone: '#d3c8b2',
  stone2: '#c2b498',
  glass: '#cfe4f1',
  skin: '#f4d2b2',
  chalk: '#fffdf4',
  red: '#e8483b',
  metal: '#9aa3ab',
}
