// A street here is heard: whoever waits behind somebody leans on the horn, and whoever sees a friend calls out. Now and then one short
// word stands over them for a moment, in a bubble cut from paper. Nobody said these words: they are drawn, as the people are.
import * as THREE from 'three'
import type { P2 } from '../find/api'
import { FLAT } from './flat'

/** which of the recordings in public/sound/voices.mp3 belongs to it: see VOICES there. A word without one is only a horn */
const WHEEL: [string, string?][] = [['יאללה!'], ['רגע!', 'moment'], ['זוז כבר!'], ['לאט!', 'slow'], ['ירוק!']]
const FOOT: [string, string?][] = [['אהלן!', 'ahlan'], ['בוקר טוב!', 'morning'], ['סליחה!', 'sorry'], ['שלום!', 'shalom'], ['רגע!', 'moment']]
const SMALL: [string, string?][] = [['רגע!', 'moment'], ['שלום!', 'shalom2'], ['לאט!', 'slow'], ['אהלן!', 'ahlan']]
/** and what comes back */
const BACK: Record<string, string> = { ahlan: 'shalom2', morning: 'ahlan', shalom: 'ahlan', shalom2: 'shalom' }
export type Word = { say: string; at: P2; child: boolean; after: number }

const bubble = (word: string, loud: boolean) => {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [512, 256]
  const g = c.getContext('2d', FLAT)!
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const draw = () => {
    g.clearRect(0, 0, 512, 256)
    g.font = `800 ${loud ? 92 : 78}px Heebo, "Arial Hebrew", sans-serif`
    const w = Math.min(460, g.measureText(word).width + 84) / 2
    g.lineJoin = 'round'
    g.lineWidth = 9
    g.strokeStyle = '#231F18'
    g.fillStyle = loud ? '#FFD54A' : '#FFFDF6'
    g.beginPath()
    const p = [[-w, 34], [-w * 0.4, 22], [w * 0.5, 28], [w, 20], [w * 0.97, 160], [w * 0.2, 170], [-8, 226], [-34, 168], [-w * 0.98, 174]]
    p.forEach(([x, y], i) => (i ? g.lineTo(256 + x, y) : g.moveTo(256 + x, y)))
    g.closePath(), g.fill(), g.stroke()
    g.fillStyle = '#231F18'
    g.direction = 'rtl'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(word, 256, 102, 440)
    t.needsUpdate = true
  }
  draw()
  void document.fonts?.load('800 40px Heebo').then(draw, () => {})
  return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })
}

export type Loud = { at: P2; y: number; wheel: boolean; child: boolean }
export class Shouts {
  readonly sprite = new THREE.Sprite()
  private skins = new Map<string, THREE.SpriteMaterial>()
  private left = 0
  private next = 2.5
  private n = 0
  private who: Loud | null = null
  /** set for one tick when a horn is heard */
  horn: P2 | null = null
  words: Word[] = []
  constructor() {
    this.sprite.visible = false
    this.sprite.renderOrder = 5
    // its foot is where the words come from
    this.sprite.center.set(0.5, 0.1)
  }
  /** `could`: who might be heard now, looked for only when it is time */
  tick(step: number, eye: THREE.Vector3, could: () => Loud[], calm: boolean, hour: number) {
    this.horn = null
    if (this.words.length) this.words = []
    if (eye.y > 14) return void (this.sprite.visible = false)
    if (this.left > 0 && this.who) {
      this.left -= step
      const { at, y } = this.who
      const away = Math.hypot(at[0] - eye.x, at[1] - eye.z)
      const [age, long] = [2.4 - this.left, 0.16]
      const up = calm ? 1 : age < long ? 0.6 + 0.48 * (age / long) : 1 + 0.08 * Math.exp((long - age) * 14)
      const size = (0.9 + away * 0.035) * up
      this.sprite.visible = this.left > 0 && away > 2.6 && away < 45
      this.sprite.position.set(at[0], y, at[1])
      this.sprite.scale.set(size * 1.5, size * 0.75, 1)
      return
    }
    this.sprite.visible = false
    if ((this.next -= step) > 0) return
    const all = could()
    if (!all.length) return void (this.next = 1.2)
    this.n++
    const wheels = all.filter((a) => a.wheel)
    const feet = all.filter((a) => !a.wheel)
    const who = (this.who = (this.n % 3 === 0 && wheels.length ? wheels : feet.length ? feet : all)[this.n % (this.n % 3 === 0 && wheels.length ? wheels : feet.length ? feet : all).length])
    const words = who.wheel ? WHEEL : who.child ? SMALL : FOOT.filter(([, v]) => v !== 'morning' || hour < 11)
    const [word, voice] = words[Math.floor(this.n * 1.7) % words.length]
    if (voice) {
      this.words.push({ say: voice, at: [...who.at], child: who.child, after: 0.1 })
      const other = !who.wheel && BACK[voice] ? feet.filter((f) => f !== who).sort((a, b) => Math.hypot(a.at[0] - who.at[0], a.at[1] - who.at[1]) - Math.hypot(b.at[0] - who.at[0], b.at[1] - who.at[1]))[0] : null
      if (other) this.words.push({ say: BACK[voice], at: [...other.at], child: other.child, after: 1.25 })
    }
    if (!this.skins.has(word)) this.skins.set(word, bubble(word, who.wheel))
    this.sprite.material = this.skins.get(word)!
    this.left = 2.4
    this.next = 2.2 + (this.n % 3) * 1.4
    if (who.wheel && (!voice || this.n % 2)) this.horn = [...who.at]
  }
}
