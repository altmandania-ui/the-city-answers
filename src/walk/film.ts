// The picture as a camera would take it: the corners darken where things meet, light spills from what is bright,
// the low sun stands in the air, and the way a wave of colour goes through the street.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { air } from './air'
import { bend } from './fold'
import { SUN } from './sky'

const VERTEX = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false })
const DEEP = `uniform sampler2D deep; uniform mat4 back;
vec3 place(vec2 p) { vec4 q = back * vec4(vec3(p, texture2D(deep, p).r) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }`
const LEVELS = 5

export class Film {
  /** how much colour the street has: today it is faded */
  colour = { value: 1 }
  /** the edge of the circle inside which the colour already changed; what is outside still has the old one */
  reach = { value: 1e5 }
  was = { value: 1 }
  /** near and far go soft, as in a small model */
  tilt = { value: 0 }
  heart = { value: new THREE.Vector3() }
  /** how much sky each place sees (open.ts), and how much of that is told: nothing when the city is folded */
  sky = { map: { value: null as THREE.Texture | null }, frame: { value: new THREE.Vector4() }, tell: { value: 0 } }
  /** how much of the sun hangs in the air */
  air = 1
  /** what a slower machine leaves out */
  power = 0
  /** a first picture was made */
  shown = false
  private dull = false
  private three: THREE.WebGLRenderer
  private shot: THREE.WebGLRenderTarget
  private nook: THREE.WebGLRenderTarget
  private nook2: THREE.WebGLRenderTarget
  private beams: THREE.WebGLRenderTarget
  private down: THREE.WebGLRenderTarget[]
  private up: THREE.WebGLRenderTarget[]
  private quad = new FullScreenQuad()
  private back = { value: new THREE.Matrix4() }
  private world = { value: new THREE.Matrix4() }
  private size = { value: new THREE.Vector2() }
  private zoom = { value: 1 }
  private star = { value: new THREE.Vector3() }
  private far = { value: 60 }
  private deep: { value: THREE.DepthTexture }
  private corners: THREE.ShaderMaterial
  private smooth: THREE.ShaderMaterial
  private bright: THREE.ShaderMaterial
  private less: THREE.ShaderMaterial
  private more: THREE.ShaderMaterial
  private rays: THREE.ShaderMaterial
  private last: THREE.ShaderMaterial

  constructor(three: THREE.WebGLRenderer, edges: number) {
    this.three = three
    const depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedInt248Type)
    depthTexture.format = THREE.DepthStencilFormat
    this.shot = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: edges, stencilBuffer: true, depthTexture })
    this.deep = { value: depthTexture }
    const soft = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
    this.nook = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
    this.nook2 = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
    this.beams = soft()
    this.down = Array.from({ length: LEVELS }, soft)
    this.up = Array.from({ length: LEVELS - 1 }, soft)
    const { deep, back, size } = this

    this.corners = pass({ deep, back, size, zoom: this.zoom }, `varying vec2 at; uniform vec2 size; uniform float zoom; ${DEEP}
void main() {
  float d = texture2D(deep, at).r;
  if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 p = place(at);
  vec2 px = 1.0 / size;
  vec3 l = p - place(at - vec2(px.x, 0.0)), r = place(at + vec2(px.x, 0.0)) - p, b = p - place(at - vec2(0.0, px.y)), t = place(at + vec2(0.0, px.y)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
  float reach = clamp(-p.z * 0.085, 0.5, 5.0);
  float wide = min(reach * zoom / -p.z, 0.16);
  vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
  float turn = (cell.x + cell.y * 4.0) / 16.0 * 6.2832, sum = 0.0;
  for (int i = 0; i < 14; i++) {
    float k = (float(i) + 0.5 + fract(turn * 2.7)) / 14.5;
    float a = turn + float(i) * 2.39996;
    vec3 v = place(at + vec2(cos(a) * size.y / size.x, sin(a)) * k * wide) - p;
    float m = dot(v, v);
    sum += max(0.0, dot(n, v) / sqrt(m + 0.0001) - 0.12) * max(0.0, 1.0 - m / (reach * reach));
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - sum / 14.0 * 3.1, 0.0, 1.0)), 1.0);
}`)
    this.smooth = pass({ deep, back, size, from: { value: null } }, `varying vec2 at; uniform vec2 size; uniform sampler2D from; ${DEEP}
void main() {
  float z = place(at).z, sum = 0.0, all = 0.0;
  for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) {
    vec2 q = at + (vec2(float(x), float(y)) - 1.5) / size;
    float w = max(0.02, 1.0 - abs(place(q).z - z) / (0.06 * -z + 0.05));
    sum += texture2D(from, q).r * w; all += w;
  }
  gl_FragColor = vec4(vec3(sum / all), 1.0);
}`)
    this.bright = pass({ from: { value: this.shot.texture }, over: { value: 1.2 } }, `varying vec2 at; uniform sampler2D from; uniform float over;
void main() { vec3 c = min(texture2D(from, at).rgb, vec3(12.0)); float v = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(over, over * 1.9, v), 1.0); }`)
    this.less = pass({ from: { value: null }, px: { value: new THREE.Vector2() } }, `varying vec2 at; uniform sampler2D from; uniform vec2 px;
void main() { vec3 c = texture2D(from, at).rgb * 4.0; for (int i = 0; i < 4; i++) c += texture2D(from, at + (vec2(float(i % 2), float(i / 2)) * 2.0 - 1.0) * px).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`)
    this.more = pass({ from: { value: null }, own: { value: null }, px: { value: new THREE.Vector2() } }, `varying vec2 at; uniform sampler2D from, own; uniform vec2 px;
void main() { vec3 c = vec3(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(from, at + vec2(float(x), float(y)) * px).rgb * float((2 - abs(x)) * (2 - abs(y))); gl_FragColor = vec4(c / 16.0 * 0.85 + texture2D(own, at).rgb, 1.0); }`)
    this.rays = pass({ deep, star: this.star, size }, `varying vec2 at; uniform sampler2D deep; uniform vec3 star; uniform vec2 size;
void main() {
  if (star.z <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec2 to = (star.xy - at) / 30.0;
  float sum = 0.0, shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < 30; i++) {
    vec2 q = at + to * (float(i) + shake);
    vec2 o = (q - star.xy) * vec2(size.x / size.y, 1.0);
    if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) sum += step(0.99999, texture2D(deep, q).r) * exp(-dot(o, o) * 11.0);
  }
  gl_FragColor = vec4(vec3(sum / 30.0 * star.z), 1.0);
}`)
    this.last = pass(
      { open1: this.sky.map, frame1: this.sky.frame, tell: this.sky.tell, shot: { value: this.shot.texture }, nook: { value: this.nook2.texture }, bloom: { value: this.up[0].texture }, blur: { value: this.down[1].texture }, beams: { value: this.beams.texture }, warm: { value: air.sun }, deep, back, world: this.world, ring: bend.ring, colour: this.colour, was: this.was, reach: this.reach, heart: this.heart, tilt: this.tilt, far: this.far, much: { value: 0.5 }, corner: { value: 1 }, open: { value: 0.86 }, hue: { value: new THREE.Color('#FFC94A') } },
      `varying vec2 at; uniform sampler2D open1; uniform vec4 frame1; uniform float tell; uniform sampler2D shot, nook, bloom, blur, beams; uniform vec3 warm, hue, heart; uniform vec4 ring; uniform mat4 world; uniform float colour, was, reach, tilt, far, much, corner, open; ${DEEP}
void main() {
  float d = texture2D(deep, at).r;
  vec3 p = place(at);
  vec3 c = texture2D(shot, at).rgb;
  float shut = mix(1.0, texture2D(nook, at).r, corner * exp(p.z * 0.006));
  // a corner keeps out the light of the sky, not that of the sun
  shut = mix(shut, 1.0, 0.55 * smoothstep(0.55, 1.6, dot(c, vec3(0.3, 0.59, 0.11))));
  c *= mix(vec3(0.13, 0.12, 0.13), vec3(1.0), shut);
  vec3 w = (world * vec4(p, 1.0)).xyz;
  // in the shade it is the sky that lights, and at the foot of a house or under a tree there is little of it
  vec2 q1 = (w.xz - frame1.xy) * frame1.zw;
  vec2 in1 = smoothstep(vec2(0.0), vec2(0.06), q1) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - q1);
  float sees = mix(texture2D(open1, q1).r, 1.0, smoothstep(0.0, 22.0, w.y));
  float lit = smoothstep(0.32, 1.0, dot(c, vec3(0.3, 0.59, 0.11)));
  c *= mix(vec3(1.0), mix(vec3(0.6, 0.61, 0.65), vec3(1.38, 1.36, 1.31), sees), tell * in1.x * in1.y * (1.0 - 0.8 * lit) * step(d, 0.99999));
  float grey = dot(c, vec3(0.3, 0.59, 0.11));
  float away = distance(w.xz, heart.xz);
  float full = d >= 0.99999 ? mix(was, colour, clamp(reach / 260.0, 0.0, 1.0)) : mix(colour, was, smoothstep(reach - 3.0, reach + 3.0, away));
  c = mix(vec3(grey) * vec3(1.0, 0.985, 0.95), c, full);
  if (ring.w > 0.0 && d < 0.99999) { float k = (distance(w.xz, ring.xy) - ring.z) / 2.6; c += hue * exp(-k * k) * min(1.0, ring.w) * 0.16; }
  if (tilt > 0.0) c = mix(c, texture2D(blur, at).rgb, tilt * smoothstep(0.35, 1.3, abs(-p.z - far) / far) * step(d, 0.99999));
  c += texture2D(bloom, at).rgb * much + warm * texture2D(beams, at).r;
  gl_FragColor = vec4(c, 1.0);
  // as film takes light: what is bright goes pale before it goes white, what is dark stays dark
#ifdef TONE_MAPPING
  // leaves in a photograph are olive and deep, never the green of paint
  c.g -= 0.34 * max(0.0, c.g - max(c.r, c.b));
  vec3 x = max(c, 0.0) * open;
  vec3 v = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  // and it is steeper in the middle: that is what tells one side of a thing from the other
  v = mix(v, v * v * (3.0 - 2.0 * v), 0.3);
  gl_FragColor.rgb = max(mix(vec3(dot(v, vec3(0.2126, 0.7152, 0.0722))), v, 0.92), 0.0);
#endif
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}`)
    this.last.toneMapped = true
  }
  fit() {
    const { value: s } = this.size
    this.three.getDrawingBufferSize(s)
    this.shot.setSize(s.x, s.y)
    const part = (k: number): [number, number] => [Math.max(2, Math.round(s.x / k)), Math.max(2, Math.round(s.y / k))]
    this.nook.setSize(...part(2))
    this.nook2.setSize(...part(2))
    this.beams.setSize(...part(4))
    this.down.forEach((t, i) => t.setSize(...part(2 ** (i + 1))))
    this.up.forEach((t, i) => t.setSize(...part(2 ** (i + 1))))
    s.set(...part(2))
  }
  private draw(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m
    this.three.setRenderTarget(to)
    this.quad.render(this.three)
  }
  /** what the street is drawn on, and a tiny one of the same kind for trying things out */
  get sheet() {
    return this.shot
  }
  /** every pass over the finished picture, and what it is drawn on */
  passes(): [THREE.Mesh, THREE.WebGLRenderTarget | null][] {
    const flat = new THREE.PlaneGeometry(2, 2)
    return ([[this.corners, this.nook], [this.smooth, this.nook2], [this.rays, this.beams], [this.bright, this.down[0]], [this.less, this.down[1]], [this.more, this.up[0]], [this.last, null]] as [THREE.ShaderMaterial, THREE.WebGLRenderTarget | null][]).map(([m, to]) => [new THREE.Mesh(flat, m), to])
  }
  seed() {
    const t = this.shot.clone()
    t.setSize(8, 8)
    return t
  }
  take(scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number) {
    const { three } = this
    three.setRenderTarget(this.shot)
    three.render(scene, camera)
    this.back.value.copy(camera.projectionMatrixInverse)
    this.world.value.copy(camera.matrixWorld)
    this.zoom.value = camera.projectionMatrix.elements[5] / 2
    this.far.value = focus
    const u = this.last.uniforms
    const { power } = this
    this.shown = true
    u.corner.value = power > 1 ? 0 : 1
    if (power < 2) {
      this.draw(this.corners, this.nook)
      this.smooth.uniforms.from.value = this.nook.texture
      this.draw(this.smooth, this.nook2)
    }
    // the sun on the screen, if it is in front of us
    const sun = SUN.clone().transformDirection(camera.matrixWorldInverse)
    const ahead = -sun.z
    const at = camera.position.clone().addScaledVector(SUN, 500).project(camera)
    this.star.value.set(at.x / 2 + 0.5, at.y / 2 + 0.5, ahead > 0.05 ? Math.min(1, (ahead - 0.05) * 3) * (1 - air.night) * (0.17 - 0.1 * Math.min(1, SUN.y * 1.4)) * this.air : 0)
    if (power > 1) this.star.value.z = 0
    if (power < 2 || !this.dull) this.draw(this.rays, this.beams)
    this.dull = power > 1
    this.bright.uniforms.over.value = 2.3 - 1.45 * air.night
    // the eye opens in the dark, but not all the way
    u.open.value = 0.92 + 0.02 * air.night
    u.much.value = 0.35 + 0.4 * air.night
    // the weakest machine has no halo round what is bright
    if (power < 3) this.draw(this.bright, this.down[0])
    else u.much.value = 0
    for (let i = 1; i < LEVELS && power < 3; i++) {
      this.less.uniforms.from.value = this.down[i - 1].texture
      this.less.uniforms.px.value.set(1 / this.down[i - 1].width, 1 / this.down[i - 1].height)
      this.draw(this.less, this.down[i])
    }
    for (let i = LEVELS - 2; i >= 0 && power < 3; i--) {
      const from = i === LEVELS - 2 ? this.down[LEVELS - 1] : this.up[i + 1]
      this.more.uniforms.from.value = from.texture
      this.more.uniforms.own.value = this.down[i].texture
      this.more.uniforms.px.value.set(1 / from.width, 1 / from.height)
      this.draw(this.more, this.up[i])
    }
    if (this.tilt.value > 0) {
      // the soft picture for near and far
      this.less.uniforms.from.value = this.shot.texture
      this.less.uniforms.px.value.set(1 / this.shot.width, 1 / this.shot.height)
      this.draw(this.less, this.down[0])
      this.less.uniforms.from.value = this.down[0].texture
      this.less.uniforms.px.value.set(1 / this.down[0].width, 1 / this.down[0].height)
      this.draw(this.less, this.down[1])
    }
    this.draw(this.last, null)
  }
  dispose() {
    this.sky.map.value?.dispose()
    this.deep.value.dispose()
    for (const t of [this.shot, this.nook, this.nook2, this.beams, ...this.down, ...this.up]) t.dispose()
    for (const m of [this.corners, this.smooth, this.bright, this.less, this.more, this.rays, this.last]) m.dispose()
    this.quad.dispose()
  }
}
