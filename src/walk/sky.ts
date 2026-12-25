// The sky of a clear Tel Aviv morning, and the light it gives back in glass and metal.
import * as THREE from 'three'

export const SKY = { top: '#5E9FD6', mid: '#A9CFEA', haze: '#E2E6E2', sun: '#FFF0D2' }
/** where the sun stands: in the south-west, high enough to reach into the streets */
export const SUN = new THREE.Vector3(-0.62, 0.86, 0.62).normalize()

let mist: THREE.DataTexture | null = null
/** soft chance, drawn once: one value for every unit, blended between them, repeating after 128 */
export function noise() {
  if (mist) return mist
  const n = 128
  const d = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453
    d.fill(Math.floor((x - Math.floor(x)) * 255), i * 4, i * 4 + 3)
    d[i * 4 + 3] = 255
  }
  mist = new THREE.DataTexture(d, n, n)
  mist.wrapS = mist.wrapT = THREE.RepeatWrapping
  mist.magFilter = THREE.LinearFilter
  mist.minFilter = THREE.LinearMipmapLinearFilter
  mist.generateMipmaps = true
  mist.needsUpdate = true
  return mist
}

export function sky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color(SKY.top) }, mid: { value: new THREE.Color(SKY.mid) }, haze: { value: new THREE.Color(SKY.haze) }, sun: { value: SUN }, mist: { value: noise() }, t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `uniform vec3 top, mid, haze, sun; uniform float t; uniform sampler2D mist; varying vec3 d;
float soft(vec2 p) { return texture2D(mist, p / 128.0).r; }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * soft(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
void main() {
  vec3 n = normalize(d);
  float h = max(n.y, 0.0);
  vec3 c = mix(haze, mid, smoothstep(0.0, 0.22, h));
  c = mix(c, top, smoothstep(0.15, 0.85, h));
  vec2 p = n.xz / (h + 0.16) * 1.25 + t * 0.004;
  float k = smoothstep(0.52, 0.78, fbm(p)) * smoothstep(0.03, 0.22, h);
  c = mix(c, vec3(1.0, 0.995, 0.98) * (0.93 + 0.1 * fbm(p * 2.0 + 3.0)), k * 0.85);
  float s = max(dot(n, sun), 0.0);
  c += vec3(1.0, 0.9, 0.7) * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.14);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  })
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m)
  o.frustumCulled = false
  o.renderOrder = -100
  return { mesh: o, tick: (t: number, eye: THREE.Vector3) => ((m.uniforms.t.value = t), o.position.copy(eye), o.scale.setScalar(900)) }
}
/** the same sky, as light on whatever shines */
export function skyLight(three: THREE.WebGLRenderer) {
  const s = sky()
  const scene = new THREE.Scene()
  s.tick(0, new THREE.Vector3())
  s.mesh.scale.setScalar(20)
  const ground = new THREE.Mesh(new THREE.CircleGeometry(20, 24).rotateX(-Math.PI / 2).translate(0, -1.5, 0), new THREE.MeshBasicMaterial({ color: '#A79F92' }))
  scene.add(s.mesh, ground)
  const maker = new THREE.PMREMGenerator(three)
  const was = three.toneMapping
  three.toneMapping = THREE.NoToneMapping
  const target = maker.fromScene(scene, 0.02, 0.1, 50)
  three.toneMapping = was
  maker.dispose()
  s.mesh.geometry.dispose()
  ;(s.mesh.material as THREE.Material).dispose()
  return target
}
