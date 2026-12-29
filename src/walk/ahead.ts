// Before the first picture the graphics card has to build a program for every kind of material. On a first visit that takes long, and
// a browser that is asked "is it ready?" too early stands still until it is. So nothing is asked here: the work is handed over a little
// at a time, a mark is put behind it, and the page looks at the mark now and then and goes on living meanwhile.
import * as THREE from 'three'

/** what is only tried out is drawn on a layer of its own */
const LAYER = 5
/** lets the page live for a moment. A timer waits longer than it is asked to, and once a second when nobody sees the page: so it goes on by a message */
export const pause = (ms = 0) => new Promise<void>((f) => {
  if (!document.hidden && ms) return void setTimeout(f, ms)
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => (port1.close(), f())
  port2.postMessage(0)
})

/** Two materials that differ only in having a picture or colours of their own would be two programs. So whoever has none gets a white
    one, and is then one of the same kind. What a shape does not bring along reads as white too: see the constructor */
const WHITE = (() => {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
})()
export function alike(root: THREE.Object3D) {
  const coloured = new Set<THREE.Material>()
  const all = new Set<THREE.MeshStandardMaterial>()
  root.traverse((o) => {
    const i = o as THREE.InstancedMesh
    if (i.isInstancedMesh && !i.instanceColor) i.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(i.instanceMatrix.count * 3).fill(1), 3)
    if (!i.isMesh) return
    for (const m of [i.material].flat() as THREE.MeshStandardMaterial[]) {
      if (!m.isMeshStandardMaterial && !(m as unknown as THREE.MeshLambertMaterial).isMeshLambertMaterial) continue
      all.add(m)
      if (i.geometry.getAttribute('color')) coloured.add(m)
    }
  })
  for (const m of all) {
    let news = false
    // glass that is seen from both sides is drawn once, not first its back and then its front
    if (m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass) (m.forceSinglePass = true), (news = true)
    // one whose shape has colours that it leaves out on purpose stays without them
    if (!m.vertexColors && !coloured.has(m)) (m.vertexColors = true), (news = true)
    // (one with a hand of its own on it may have no room left for one more picture)
    if (!m.map && !Object.hasOwn(m, 'onBeforeCompile')) (m.map = WHITE), (news = true)
    if (news) m.needsUpdate = true
  }
}

export class Ahead {
  private three: THREE.WebGLRenderer
  private gl: WebGL2RenderingContext
  private beside: boolean
  private seen = new Set<string>()
  private turn = 0
  private built = new Set<object>()
  private shaded = new Set<string>()
  private painted = new Set<THREE.Texture>()
  gone = false
  /** somebody walks already: between one program and the next the street gets time to be drawn, in milliseconds */
  rest = 0
  constructor(three: THREE.WebGLRenderer) {
    this.three = three
    this.gl = three.getContext() as WebGL2RenderingContext
    this.beside = !!this.gl.getExtension('KHR_parallel_shader_compile')
    // whatever a shape does not bring along is white
    for (let i = 0; i < this.gl.getParameter(this.gl.MAX_VERTEX_ATTRIBS); i++) this.gl.vertexAttrib4f(i, 1, 1, 1, 1)
    // asking each program for its mistakes makes the page wait for it
    three.debug.checkShaderErrors = import.meta.env.MODE === 'development'
  }
  /** everything that was handed over until now is done */
  async done() {
    // nobody looks: nothing can be seen to stand still
    if (document.hidden) return pause()
    const { gl } = this
    const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    if (!mark) return
    const from = performance.now()
    do await pause(6)
    while (!this.gone && !gl.isContextLost() && performance.now() - from < 20000 && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED)
    gl.deleteSync(mark)
  }
  /** what makes a program: the material, and what the thing that wears it brings along */
  private kind(o: THREE.Mesh, m: THREE.Material) {
    const i = o as unknown as THREE.InstancedMesh & THREE.SkinnedMesh
    return `${m.uuid} ${m.version} ${!!i.isInstancedMesh}${!!i.instanceColor}${!!i.isSkinnedMesh}${o.receiveShadow} ${Object.keys(o.geometry?.attributes ?? {}).sort().join()}`
  }
  /** the programs for these things, as far as they are new. `into` is what the street is drawn on: it belongs to the program.
      Whoever calls later goes first: what was asked for before stops, and what it did not come to is asked for again */
  async programs(things: Iterable<THREE.Object3D>, scene: THREE.Scene, camera: THREE.Camera, into: THREE.WebGLRenderTarget | null, tell?: (part: number) => void) {
    const turn = ++this.turn
    const fresh: { o: THREE.Object3D; kinds: string[] }[] = []
    const mine = new Set<string>()
    for (const o of things) {
      const own = (o as THREE.Mesh).material
      const kinds = own ? [own].flat().map((m) => this.kind(o as THREE.Mesh, m)).filter((k) => !this.seen.has(k) && !mine.has(k)) : []
      if (!kinds.length) continue
      kinds.forEach((k) => mine.add(k))
      fresh.push({ o, kinds })
    }
    // the lamps count too, but the thousands of other things need not be asked each time
    const lamps: THREE.Object3D[] = []
    scene.traverseVisible((o) => (o as THREE.Light).isLight && lamps.push(o))
    // one at a time while somebody walks: several together are one long halt
    const step = this.rest ? 1 : 4
    for (let i = 0; i < fresh.length && !this.gone && turn === this.turn; i += step) {
      const some = fresh.slice(i, i + step)
      for (const f of some) for (const k of f.kinds) this.seen.add(k)
      const only = { traverse: (f: (o: THREE.Object3D) => void) => some.forEach((x) => f(x.o)), traverseVisible: () => {} } as unknown as THREE.Object3D
      const was = this.three.getRenderTarget()
      this.three.setRenderTarget(into)
      scene.traverseVisible = (f) => lamps.forEach(f)
      this.three.compile(only, camera, scene)
      delete (scene as Partial<THREE.Scene>).traverseVisible
      this.three.setRenderTarget(was)
      await this.link()
      tell?.((i + some.length) / fresh.length)
    }
  }
  /** new programs are put to use once, which ends their building, and only behind the mark does anybody ask them anything */
  private async link() {
    for (const p of [...(this.three.info.programs ?? [])]) {
      if (this.built.has(p) || this.gone) continue
      this.built.add(p)
      const own = p as unknown as { program: WebGLProgram; isReady: () => boolean }
      // where the browser builds several beside each other it also tells when one is ready, without waiting
      // (one that does not, ends the building before it comes to the mark; there even to use it would be a question)
      if (this.beside) {
        while (!this.gone && !own.isReady()) await pause(6)
        this.three.state.useProgram(own.program)
      }
      await this.done()
      if (this.rest) await pause(this.rest)
    }
  }
  async pictures(things: Iterable<THREE.Object3D>) {
    const all = new Set<THREE.Texture>()
    for (const o of things) for (const m of [(o as THREE.Mesh).material ?? []].flat()) for (const v of Object.values(m)) if (v instanceof THREE.Texture && v.image && !v.isRenderTargetTexture && !this.painted.has(v)) all.add(v)
    let rested = performance.now()
    for (const t of all) {
      if (this.gone) return
      this.painted.add(t)
      // unpacked beside the page, not in it
      if (t.image instanceof HTMLImageElement) await t.image.decode().catch(() => {})
      this.three.initTexture(t)
      if (performance.now() - rested < 8) continue
      await this.done()
      rested = performance.now()
    }
    await this.done()
  }
  /** a few things at a time are drawn on a tiny sheet that nobody sees: so their shapes are there, and the machine has done it once.
      `sun`: also their shadow, while the big sheet of shadows is not needed yet */
  async paint(things: THREE.Object3D[], scene: THREE.Scene, eye: THREE.Camera, sheet: THREE.WebGLRenderTarget, sun: THREE.DirectionalLight | null) {
    const { three } = this
    const camera = eye.clone()
    camera.layers.set(LAYER)
    const lamps: THREE.Object3D[] = []
    scene.traverse((o) => (o as THREE.Light).isLight && (o.layers.enable(LAYER), lamps.push(o)))
    for (let i = 0; i < things.length && !this.gone; ) {
      const some: { o: THREE.Object3D; visible: boolean; culled: boolean }[] = []
      let news = 0
      while (i < things.length && some.length < (this.rest ? 5 : 14)) {
        const o = things[i] as THREE.Mesh
        if (sun && o.castShadow) {
          const k = `${o.customDepthMaterial?.uuid ?? [o.material].flat()[0]?.side} ${this.kind(o, o.customDepthMaterial ?? ({ uuid: '', version: 0 } as THREE.Material))}`
          if (!this.shaded.has(k)) {
            if (news) break
            this.shaded.add(k), news++
          }
        }
        some.push({ o, visible: o.visible, culled: o.frustumCulled })
        i++
      }
      for (const { o } of some) (o.visible = true), (o.frustumCulled = false), o.layers.enable(LAYER)
      const [wide, all, was] = [sun?.shadow.needsUpdate, three.shadowMap.needsUpdate, three.getRenderTarget()]
      three.shadowMap.needsUpdate = !!news
      if (sun) sun.shadow.needsUpdate = !!news
      three.setRenderTarget(sheet)
      three.render(scene, camera)
      three.setRenderTarget(was)
      three.shadowMap.needsUpdate = all || !!news
      if (sun) sun.shadow.needsUpdate = wide || !!news
      for (const { o, visible, culled } of some) (o.visible = visible), (o.frustumCulled = culled), o.layers.disable(LAYER)
      await this.done()
      if (this.rest) await pause(12)
    }
  }
}
