// Real things, scanned by Poly Haven (CC0) and made light for the web: public/props, loaded only when an installation asks.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { roomLight } from './matter'

export type PropName = 'binoculars' | 'brass_vase_01' | 'concrete_cat_statue' | 'fern_02' | 'flower_gazania' | 'food_apple_01' | 'food_lime_01' | 'food_pomegranate_01' | 'garden_gnome' | 'lambis_shell' | 'lemon' | 'painted_wooden_chair_01' | 'periwinkle_plant' | 'plastic_crate_02' | 'potted_plant_02' | 'potted_plant_04' | 'rubber_duck_toy' | 'shrub_02' | 'shrub_03' | 'watering_can_metal_01' | 'wooden_crate_02'
const files = new Map<PropName, Promise<ArrayBuffer>>()

/** a fresh copy every time: the walk that shows it also throws it away */
export async function prop(name: PropName): Promise<THREE.Group> {
  let f = files.get(name)
  if (!f) {
    f = fetch(`${import.meta.env.BASE_URL}props/${name}.glb`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(name))))
    files.set(name, f)
    f.catch(() => files.delete(name))
  }
  const { scene } = await new GLTFLoader().parseAsync((await f).slice(0), '')
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const m = o.material as THREE.MeshStandardMaterial
    o.castShadow = o.receiveShadow = true
    m.envMap = roomLight()
    m.envMapIntensity = 0.5
    // leaves are cut out, not see-through
    if (m.transparent || m.alphaTest) (m.transparent = false), (m.alphaTest = 0.45), (m.side = THREE.DoubleSide)
  })
  return scene
}
