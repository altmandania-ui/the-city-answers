// How much the machine that shows the street can do. 0 is everything; 3 is a computer without a graphics card of its own, or an old one.
// First it is guessed from what the browser tells about it, and then the walk itself measures and corrects the guess.
export type Power = 0 | 1 | 2 | 3
const KEPT = 'walk-power'

/** what each step costs: points to a centimetre of screen, how often an edge is smoothed, how far the city stands whole */
export const STEPS: { points: number; edges: number; reach: number; people: number }[] = [
  { points: 1.5, edges: 4, reach: 110, people: 1 },
  { points: 1, edges: 4, reach: 90, people: 0.75 },
  { points: 0.85, edges: 0, reach: 62, people: 0.45 },
  { points: 0.6, edges: 0, reach: 44, people: 0.25 },
]

const nameOf = (gl: WebGL2RenderingContext | WebGLRenderingContext) => {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
}
const PAINTED = /swiftshader|llvmpipe|software|basic render/i
/** no graphics card, or the browser was told not to use it: the processor paints every point, and a whole street is too much for it */
export function bare(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return false
  const yes = PAINTED.test(nameOf(gl))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return yes
}
export function guess(gl: WebGL2RenderingContext | WebGLRenderingContext): Power {
  const name = nameOf(gl)
  // no graphics card at all: the processor paints every point
  if (PAINTED.test(name)) return 3
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8
  const few = navigator.hardwareConcurrency <= 4 || memory <= 4
  let p: Power = 0
  if (/intel/i.test(name) && !/\barc\b/i.test(name)) p = few || /HD Graphics|UHD/i.test(name) ? 2 : 1
  else if (/mali|adreno|powervr/i.test(name)) p = few ? 2 : 1
  else if (few) p = 1
  return Math.max(p, kept()) as Power
}
/** what it came to the last time, on this very computer */
function kept(): Power {
  try {
    return Math.min(3, Math.max(0, Number(localStorage.getItem(KEPT)) || 0)) as Power
  } catch {
    return 0
  }
}
export function keep(p: Power) {
  try {
    localStorage.setItem(KEPT, String(p))
  } catch {
    /* a browser that keeps nothing measures again */
  }
}

/** Listens to how long the pictures really take, the slow ones above all, and says when to go one step down. */
export class Pulse {
  private all: number[] = []
  private sum = 0
  /** what it was before the last step down: when a step brings nothing, the screen itself is slow, and it is taken back */
  private before = 0
  private settled = false
  /** a pause: something is being changed, and what is measured now says nothing */
  private rest = 1.2
  /** seconds of one picture; returns how many steps to go, down (+) or back (-) */
  beat(s: number, power: Power, /** how long one picture is meant to stand */ meant = 0): number {
    // the page was hidden, or the computer slept
    if (this.settled || s > 3) return 0
    if ((this.rest -= s) > 0) return 0
    this.all.push(s)
    this.sum += s
    if (this.sum < 1.4 || this.all.length < 3) return 0
    // one stumble is no gait
    const each = this.all.sort((a, b) => a - b)[Math.floor(this.all.length * 0.6)]
    this.all = []
    this.sum = 0
    if (this.before && each > this.before * 0.92 && each < 1 / 24) {
      this.settled = true
      return -1
    }
    this.before = 0
    if (power === 3 || each < Math.max(1 / 46, meant * 1.3)) return 0
    this.before = each
    this.rest = 0.9
    return each > 1 / 14 ? 3 - power : each > 1 / 24 ? Math.min(2, 3 - power) : 1
  }
  /** somebody chose for himself */
  stop() {
    this.settled = true
  }
}
