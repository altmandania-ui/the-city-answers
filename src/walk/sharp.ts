// Two sheets of shadow for one sun. The wide one covers the whole walk and is drawn once; the sharp one goes with the eyes and is
// drawn all the time, so that a railing, a leaf and whoever walks by throw a shadow one can read.
import * as THREE from 'three'
import { SUN } from './sky'

const LOOP = /\t\tdirectionalLight = directionalLights\[ i \];[\s\S]*?RE_Direct\([^;]*;/
let taught = false
/** the second light is no light: it only lends its sheet to the first */
function teachLights() {
  if (taught) return
  taught = true
  const own = THREE.ShaderChunk.lights_fragment_begin
  const body = own.match(LOOP)?.[0]
  if (!body) return
  const get = (n: number) => `getShadow( directionalShadowMap[ ${n} ], directionalLightShadows[ ${n} ].shadowMapSize, directionalLightShadows[ ${n} ].shadowIntensity, directionalLightShadows[ ${n} ].shadowBias, directionalLightShadows[ ${n} ].shadowRadius, vDirectionalShadowCoord[ ${n} ] )`
  const both = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2
#if UNROLLED_LOOP_INDEX == 0
directionalLight = directionalLights[ 0 ];
getDirectionalLightInfo( directionalLight, directLight );
if ( receiveShadow ) {
  vec3 at2 = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
  vec2 off2 = abs( at2.xy - 0.5 );
  float in2 = smoothstep( 0.495, 0.44, max( off2.x, off2.y ) ) * step( at2.z, 1.0 );
  float lit2 = 1.0;
  if ( in2 < 1.0 ) lit2 = ${get(0)};
  if ( in2 > 0.0 ) lit2 = mix( lit2, ${get(1)}, in2 );
  directLight.color *= lit2;
}
RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#else
${body}
#endif
`
  ;(THREE.ShaderChunk as Record<string, string>).lights_fragment_begin = own.replace(body, both)
}
teachLights()

const [HALF, AHEAD] = [30, 20]
export class Sharp {
  private light = new THREE.DirectionalLight('#000000', 1)
  private sun: THREE.DirectionalLight
  private turn = 0
  private m = new THREE.Matrix4()
  private back = new THREE.Matrix4()
  constructor(sun: THREE.DirectionalLight, three: THREE.WebGLRenderer) {
    this.sun = sun
    const { light } = this
    light.castShadow = true
    const s = light.shadow
    s.autoUpdate = false
    const size = Math.min(three.capabilities.maxTextureSize, 3072)
    s.mapSize.set(size, size)
    s.radius = 1.7
    s.normalBias = 0.035
    s.bias = -0.0002
    Object.assign(s.camera, { left: -HALF, right: HALF, top: HALF, bottom: -HALF, near: 1, far: 420 })
  }
  get parts() {
    return [this.light, this.light.target]
  }
  /** to where the eyes look. True when its sheet is to be drawn in this picture */
  follow(eye: THREE.Camera, sparing: boolean) {
    this.light.shadow.intensity = this.sun.shadow.intensity
    // things that stand keep their shadow where it was drawn, so every other picture is enough
    if (++this.turn % (sparing ? 4 : 2)) return false
    const e = eye.matrixWorld.elements
    const n = Math.hypot(e[8], e[10]) || 1
    // from high up the eyes look down on it
    const out = AHEAD + Math.min(30, Math.max(0, eye.position.y - 3) * 0.6)
    const at = new THREE.Vector3(eye.position.x - (e[8] / n) * out, 0, eye.position.z - (e[10] / n) * out)
    // it moves by whole points of its sheet, or its edges would crawl
    this.m.lookAt(SUN, new THREE.Vector3(), new THREE.Vector3(0, 1, 0))
    this.back.copy(this.m).invert()
    const step = (HALF * 2) / this.light.shadow.mapSize.x
    at.applyMatrix4(this.back)
    at.x = Math.round(at.x / step) * step
    at.y = Math.round(at.y / step) * step
    at.applyMatrix4(this.m)
    this.light.target.position.copy(at)
    this.light.position.copy(SUN).multiplyScalar(260).add(at)
    this.light.updateMatrixWorld()
    this.light.target.updateMatrixWorld()
    this.light.shadow.needsUpdate = true
    return true
  }
}
