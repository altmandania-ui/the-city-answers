// The plain blocks that stand for the school's own houses until school.ts builds them as they are (schools/arnon.ts, schools/plain.ts).
import * as THREE from 'three'

/** nothing is painted on them any more: they are gone before anybody sees them */
export const facade = (_of: 'school', _accent: string) => ({})

export class Sheet {
  at: number[] = []
  uv: number[] = []
  colour: number[] = []
  away: number[] = []
  tri(ps: number[][], uvs: number[][] | null, c: THREE.Color, away: number) {
    ps.forEach((p, i) => (this.at.push(p[0], p[1], p[2]), this.uv.push(...(uvs?.[i] ?? [p[0], p[2]])), this.colour.push(c.r, c.g, c.b), this.away.push(away)))
  }
  quad(a: number[], b: number[], c: number[], d: number[], uv: number[][] | null, col: THREE.Color, away: number) {
    this.tri([a, b, c], uv && [uv[0], uv[1], uv[2]], col, away)
    this.tri([a, c, d], uv && [uv[0], uv[2], uv[3]], col, away)
  }
  done() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3))
    g.setAttribute('away', new THREE.Float32BufferAttribute(this.away, 1))
    g.computeVertexNormals()
    // school.ts knows them by this name, and puts the school as it is in their place
    g.name = 'school shell'
    return g
  }
}
