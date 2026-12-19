// Flower picking without raycasting thousands of instanced triangles: every species
// registers the world position of its flower heads, and a ray is tested against those
// points. Fast enough to run on every pointer move.
import * as THREE from 'three'

const registry = new Map()

export function registerPickable(key, entry) {
  registry.set(key, entry)
  return () => registry.delete(key)
}

const _p = new THREE.Vector3()
const _c = new THREE.Vector3()

/** Returns the closest head hit by the ray: { key, index, position, entry, distance } */
export function pickFlower(ray, maxDistance = 40) {
  let best = null
  for (const [key, e] of registry) {
    const { heads, radius } = e
    const n = heads.length / 3
    for (let i = 0; i < n; i++) {
      _p.set(heads[i * 3], heads[i * 3 + 1], heads[i * 3 + 2])
      const along = _c.subVectors(_p, ray.origin).dot(ray.direction)
      if (along < 0.2 || along > maxDistance) continue
      const r = radius[i] * (1 + along * 0.012)
      const d2 = ray.distanceSqToPoint(_p)
      if (d2 > r * r) continue
      // favour nearer heads, then centredness
      const score = along + Math.sqrt(d2) * 4
      if (!best || score < best.score) best = { key, index: i, position: _p.clone(), entry: e, distance: along, score }
    }
  }
  return best
}

export function setHover(hit) {
  for (const [key, e] of registry) e.setHover(hit && hit.key === key ? hit.index : -1)
}

/** Nearest registered head of a species (by its info key) to a world position. */
export function findNearest(infoKey, from, accept = () => true) {
  let best = null
  let bestD = Infinity
  for (const [key, e] of registry) {
    if (e.spec.info !== infoKey && !(infoKey === 'sunflowerBud' && /sunflower/i.test(e.spec.info))) continue
    const { heads } = e
    const n = heads.length / 3
    for (let i = 0; i < n; i++) {
      const dx = heads[i * 3] - from.x
      const dz = heads[i * 3 + 2] - from.z
      const d = dx * dx + dz * dz
      if (d >= bestD) continue
      _p.set(heads[i * 3], heads[i * 3 + 1], heads[i * 3 + 2])
      const cand = { key, index: i, position: _p.clone(), entry: e, distance: Math.sqrt(d) }
      if (!accept(cand)) continue
      best = cand
      bestD = d
    }
  }
  return best
}

/** Every info key that currently has flowers in the garden. */
export function presentSpecies() {
  const out = new Set()
  for (const e of registry.values()) out.add(e.spec.info)
  return out
}
