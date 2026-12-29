// The city as a sheet that can be folded: the street ahead rises like a page, and a touch runs through it as a wave.
// Only what is seen is moved. The plan underneath, and the shadows drawn on it, stay flat.
import * as THREE from 'three'
import { C } from './colours'

export const bend = {
  /** where the fold is measured from, x and z, and the way it goes */
  foldA: { value: new THREE.Vector4(0, 0, 0, 1) },
  /** how far the ground stays flat, one over the radius (0 is flat), and whether both sides rise */
  foldB: { value: new THREE.Vector3(20, 0, 0) },
  /** a wave: its middle, how far it has gone, how high it is */
  ring: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** how dark it is: lamps and windows light up by it */
  night: { value: 0 },
  /** where the ground lies lower than the pavement (1 is the road), and half the width of that sheet, and how deep the road is */
  low: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) as THREE.Texture },
  lowOf: { value: new THREE.Vector2(1, 0) },
}
const LAST = 2.05 // radians: beyond this the page goes on straight
export const FOLDED = `uniform vec4 foldA; uniform vec3 foldB; uniform vec4 ring; uniform sampler2D low; uniform vec2 lowOf;
// how low the ground is under a point: whatever stands or drives there goes down with it
float under(vec2 p) {
  vec2 q = p / (lowOf.x * 2.0) + 0.5;
  return q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 ? 0.0 : texture2D(low, q).r * lowOf.y;
}
vec3 bent(vec3 p) {
  if (ring.w > 0.0) {
    float d = distance(p.xz, ring.xy);
    float k = (d - ring.z) / 5.0;
    p.y += ring.w * exp(-k * k) * smoothstep(3.0, 14.0, d);
  }
  if (foldB.y > 0.00001) {
    vec2 o = p.xz - foldA.xy;
    float u = dot(o, foldA.zw);
    float side = foldB.z > 0.5 && u < 0.0 ? -1.0 : 1.0;
    float far = u * side - foldB.x;
    if (far > 0.0) {
      float r = 1.0 / foldB.y;
      float a = min(far / r, ${LAST});
      float on = far - a * r;
      vec2 at = vec2(sin(a), -cos(a)) * (r - p.y) + vec2(cos(a), sin(a)) * on;
      p.xz += foldA.zw * side * (foldB.x + at.x - u * side);
      p.y = r + at.y;
    }
  }
  return p;
}
vec3 folded(vec3 p) { p.y -= under(p.xz); return bent(p); }
`
const glow = new THREE.Color(C.glow)
const done = new WeakSet<THREE.Material>()
/** whatever hangs in the scene learns to fold; what was already taught is left alone */
export function teach(root: THREE.Object3D) {
  root.traverse((o) => {
    const own = (o as THREE.Mesh).material
    for (const m of own ? [own].flat() : []) learn(m)
  })
}
export function learn(m: THREE.Material) {
  if (done.has(m)) return
  if ((m as THREE.ShaderMaterial).isShaderMaterial) {
    // one that folds by itself is only told how low the ground is
    if ((m as THREE.ShaderMaterial).uniforms.foldB === bend.foldB) Object.assign((m as THREE.ShaderMaterial).uniforms, { low: bend.low, lowOf: bend.lowOf })
    return
  }
  done.add(m)
  // a sheet of the ground knows its own depth, and light has none; all else goes down with what it stands on, as one piece
  const own1 = m.userData.low as number | undefined
  const sinks = own1 !== undefined ? 'ownLow * lowOf.y' : m.userData.sinks ? 'under(mvPosition.xz)' : m.blending === THREE.AdditiveBlending ? '0.0' : 'under(stood)'
  const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()]
  m.onBeforeCompile = (s, three) => {
    before.call(m, s, three)
    Object.assign(s.uniforms, { ownLow: { value: own1 ?? 0 }, foldA: bend.foldA, foldB: bend.foldB, ring: bend.ring, night: bend.night, low: bend.low, lowOf: bend.lowOf })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float ownLow;\n${FOLDED}`).replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelMatrix * mvPosition;
#ifdef USE_INSTANCING
vec2 stood = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz;
#else
vec2 stood = dot(modelMatrix[3].xz, modelMatrix[3].xz) < 1e-6 ? mvPosition.xz : modelMatrix[3].xz;
#endif
mvPosition.y -= ${sinks};
mvPosition.xyz = bent(mvPosition.xyz);
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`)
    // whatever is painted in the colour of light is a light when it gets dark
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
  if (distance(vColor.rgb, vec3(${glow.toArray().map((v) => v.toFixed(4)).join(', ')})) < 0.02) totalEmissiveRadiance += vec3(2.6, 1.9, 0.95) * night;
#endif`)
  }
  m.customProgramCacheKey = () => `fold ${sinks} ${key}`
  m.needsUpdate = true
}
/** the same fold for a point that is reckoned here */
export function foldedAt(p: THREE.Vector3) {
  const [{ value: a }, { value: b }] = [bend.foldA, bend.foldB]
  if (b.y < 1e-5) return p
  const u = (p.x - a.x) * a.z + (p.z - a.y) * a.w
  const side = b.z > 0.5 && u < 0 ? -1 : 1
  const far = u * side - b.x
  if (far <= 0) return p
  const r = 1 / b.y
  const t = Math.min(far / r, LAST)
  const on = far - t * r
  const [x, y] = [Math.sin(t) * (r - p.y) + Math.cos(t) * on, -Math.cos(t) * (r - p.y) + Math.sin(t) * on]
  const by = side * (b.x + x - u * side)
  return p.set(p.x + a.z * by, r + y, p.z + a.w * by)
}
