// What is added, without the street furniture it is added to: the caps on the bollards of the picture, the drum on its lamp post. The posts of
// the picture stay as they are. In their place stand unseen ones, that hide what is behind them and take the shadow.
import * as THREE from 'three'
import type { Kit } from '../walk/kit'
import { pointOf, type View } from './camera'
import type { Kind, Post } from './detect'
import type { Stand } from './saved'

/** what of the street each installation can be fixed to */
export const HOSTS: Record<number, { kind: Kind | 'fence'; one: string; many: string }> = {
  1: { kind: 'pole', one: 'עמוד', many: 'עמודים' },
  8: { kind: 'fence', one: 'גדר', many: 'גדרות' },
  207: { kind: 'pole', one: 'עמוד', many: 'עמודים' },
  208: { kind: 'bollard', one: 'עמודון', many: 'עמודונים' },
  214: { kind: 'fence', one: 'גדר', many: 'גדרות' },
}
const steel = new THREE.MeshStandardMaterial({ color: '#6d7376', metalness: 0.15, roughness: 0.55 })
const rim = new THREE.MeshStandardMaterial({ color: '#969b9c', metalness: 0.15, roughness: 0.55 })
const ring = new THREE.MeshStandardMaterial({ color: '#8d908d', metalness: 0.2, roughness: 0.5 })
const [opal, sun] = [new THREE.Color('#8d887c'), new THREE.Color('#FFD23F')]

const parts = (k: Kit, part: string) => k.group.children.filter((o) => o.userData.part === part)
/** a cap on every bollard, and between them in the paving the studs that its light runs through: from the first to the second */
function caps(k: Kit, posts: Post[], v: View, size: number) {
  const g = new THREE.Group()
  const [cap, spring] = [parts(k, 'cap')[0], parts(k, 'spring')[0] as THREE.Mesh]
  const at = posts.map((p) => pointOf(v, p.s, p.t).setY(p.h))
  const to = Math.min(1, posts.length - 1)
  at.forEach((p, i) => {
    const wide = (posts[i].d / 0.164) * size
    const c = cap.clone(true)
    c.scale.setScalar(wide)
    c.position.copy(p).y += 0.026 * wide
    const [glass, under] = c.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh)
    under.material = rim
    if (i === to) {
      const m = (glass.material as THREE.MeshStandardMaterial).clone()
      m.color.set('#FFC928')
      m.emissive.set('#FFB414')
      m.emissiveIntensity = 1.1
      glass.material = m
    }
    const s = spring.clone()
    s.material = steel
    s.scale.set(wide, 0.45 * wide, wide)
    s.position.copy(p).y -= 0.002
    // a collar clamped on the head of the post that is there
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(posts[i].d * 0.518, posts[i].d * 0.518, 0.03, 48), steel)
    collar.position.copy(p).y -= 0.013
    collar.castShadow = collar.receiveShadow = true
    g.add(c, s, collar)
  })
  for (let i = 0; i + 1 < posts.length; i++) {
    const [a, b] = [posts[i], posts[i + 1]].map((p) => pointOf(v, (p.foot ?? p).s, (p.foot ?? p).t))
    const long = a.distanceTo(b)
    if (long > 3.6) continue
    const n = Math.max(3, Math.min(9, Math.round(long / 0.26)))
    for (let j = 0; j < n; j++) {
      const lit = i === 0 && to === 1 ? Math.max(0, 1 - (n - 1.6 - j) / (n * 0.67)) : 0
      const p = a.clone().lerp(b, 0.16 + (0.68 * j) / (n - 1))
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.008, 28), ring)
      r.position.set(p.x, -0.001, p.z)
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 10).scale(1, 0.35, 1), new THREE.MeshStandardMaterial({ color: opal.clone().lerp(sun, Math.min(1, lit)), emissive: '#FFB81E', emissiveIntensity: Math.min(1, lit) * 1.6, roughness: 0.25 }))
      l.position.set(p.x, 0.003, p.z)
      g.add(r, l)
    }
  }
  return g
}
/** the things of an installation that are fixed to a post, each round its own */
function units(k: Kit): THREE.Group[] {
  k.group.updateMatrixWorld(true)
  const back = k.group.matrixWorld.clone().invert()
  const post = parts(k, 'post')[0]
  const xs = post ? [post.position.x] : [-0.68, 0.68]
  const z = post?.position.z ?? 0
  const b = new THREE.Box3()
  const out = xs.map(() => new THREE.Group())
  for (const o of k.group.children) {
    if (!o.visible || o.userData.host || o.userData.setting || (o instanceof THREE.Mesh && !(o.material as THREE.Material).visible)) continue
    b.setFromObject(o)
    if (b.isEmpty()) continue
    const x = b.applyMatrix4(back).getCenter(new THREE.Vector3()).x
    const i = xs.length < 2 || x < 0 ? 0 : 1
    const c = o.clone(true)
    const hosts: THREE.Object3D[] = []
    c.traverse((q) => { if (q.userData.host) hosts.push(q) })
    for (const h of hosts) h.removeFromParent()
    const move = new THREE.Group()
    move.position.set(-xs[i], 0, -z)
    move.add(c)
    out[i].add(move)
  }
  return out
}
/** `see`: to be drawn; `hide`: the posts of the picture, unseen */
export function dress(item: number, k: Kit, p: Stand, v: View, hidden: THREE.Material, shade: THREE.Material): { see: THREE.Group; hide: THREE.Group } {
  const posts = [...(p.posts ?? [])].sort((a, b) => a.s - b.s)
  const hide = new THREE.Group()
  let see = new THREE.Group()
  if (posts.length && item === 208) see = caps(k, posts, v, p.size)
  else if (posts.length) {
    const all = units(k)
    const flat = Math.atan2(v.across.x, v.across.z)
    posts.forEach((q, i) => {
      const u = all[i % all.length].clone(true)
      const f = q.foot ?? q
      pointOf(v, f.s, f.t, u.position)
      u.position.y = p.lift ?? 0
      u.rotation.y = flat + (p.turn * Math.PI) / 180
      // round a thicker post it is wider, but no higher: its height is a child's
      const wide = Math.max(1, item === 207 ? q.d / 0.15 : 1) * p.size
      u.scale.set(wide * (p.mirror ? -1 : 1), p.size, wide)
      see.add(u)
    })
  }
  for (const q of posts) {
    const [a, b] = [pointOf(v, (q.foot ?? q).s, (q.foot ?? q).t), pointOf(v, q.s, q.t).setY(q.h)]
    const tall = q.h > 1.6 ? 4 : 1
    const long = a.distanceTo(b)
    const g = new THREE.CylinderGeometry(q.d / 2, q.d / 2, long * tall, 48).translate(0, (long * tall) / 2, 0)
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    for (const m of [hidden, shade]) {
      const o = new THREE.Mesh(g, m)
      o.position.copy(a)
      o.quaternion.copy(turn)
      o.renderOrder = m === hidden ? -1 : -0.5
      o.receiveShadow = m === shade
      hide.add(o)
    }
  }
  return { see, hide }
}
