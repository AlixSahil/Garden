// The shape of the world. A single analytic height function is shared by the terrain
// mesh, the placement of every plant, the camera and the water — so everything sits
// exactly on the ground without any physics or raycasting.
import * as THREE from 'three'
import { createNoise2D, fbm, smoothstep, lerp } from '../utils/noise'

const n1 = createNoise2D(1337)
const n2 = createNoise2D(4242)
const n3 = createNoise2D(9001)

export const WORLD_SIZE = 640

// Directions. The camera mostly looks toward −Z ("east"); the sun sets behind it in the
// west (+Z, slightly +X) so sunflowers turn their golden faces toward the viewer.
export const SUN_AZIMUTH = new THREE.Vector3(0.42, 0, 1).normalize()
export const MOON_AZIMUTH = new THREE.Vector3(-0.62, 0, -1).normalize()

// ── Lake ────────────────────────────────────────────────────────────────────────
export const LAKE = { x: 31, z: 13, rx: 16, rz: 10.5, rot: 0.35, level: -0.55 }
const lakeCos = Math.cos(LAKE.rot)
const lakeSin = Math.sin(LAKE.rot)
/** Normalised elliptical distance to the lake centre (1 = shoreline), with a wobbly outline. */
export function lakeDist(x, z) {
  const dx = x - LAKE.x
  const dz = z - LAKE.z
  const lx = dx * lakeCos - dz * lakeSin
  const lz = dx * lakeSin + dz * lakeCos
  const ang = Math.atan2(lz, lx)
  const wobble = 1 + 0.1 * Math.sin(ang * 3 + 1.2) + 0.06 * Math.sin(ang * 5 - 0.4)
  return Math.sqrt((lx / LAKE.rx) ** 2 + (lz / LAKE.rz) ** 2) / wobble
}

// ── Garden path ───────────────────────────────────────────────────────────────────
export const PATH_POINTS = [
  [-3, 62], [-4, 46], [-1, 34], [-3.5, 24], [-1.2, 15], [-4.5, 6], [-2.5, -4],
  [1.5, -13], [0.5, -24], [-1.5, -36], [-4, -50], [-7, -66],
].map(([x, z]) => new THREE.Vector3(x, 0, z))
export const PATH = new THREE.CatmullRomCurve3(PATH_POINTS, false, 'centripetal')
const PATH_SAMPLES = PATH.getSpacedPoints(400)
export const PATH_WIDTH = 1.25

// Spatial hash of path segments for fast distance queries.
const CELL = 6
const pathGrid = new Map()
for (let i = 0; i < PATH_SAMPLES.length - 1; i++) {
  const a = PATH_SAMPLES[i]
  const b = PATH_SAMPLES[i + 1]
  const minX = Math.floor((Math.min(a.x, b.x) - CELL) / CELL)
  const maxX = Math.floor((Math.max(a.x, b.x) + CELL) / CELL)
  const minZ = Math.floor((Math.min(a.z, b.z) - CELL) / CELL)
  const maxZ = Math.floor((Math.max(a.z, b.z) + CELL) / CELL)
  for (let gx = minX; gx <= maxX; gx++)
    for (let gz = minZ; gz <= maxZ; gz++) {
      const k = gx * 10007 + gz
      if (!pathGrid.has(k)) pathGrid.set(k, [])
      pathGrid.get(k).push(i)
    }
}
export function pathDist(x, z) {
  const k = Math.floor(x / CELL) * 10007 + Math.floor(z / CELL)
  const segs = pathGrid.get(k)
  if (!segs) return 99
  let best = 99
  for (const i of segs) {
    const a = PATH_SAMPLES[i]
    const b = PATH_SAMPLES[i + 1]
    const abx = b.x - a.x
    const abz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz)))
    const px = a.x + abx * t - x
    const pz = a.z + abz * t - z
    const d = Math.sqrt(px * px + pz * pz)
    if (d < best) best = d
  }
  return best
}

// ── Zones ──────────────────────────────────────────────────────────────────────
export const HERO_GROVE = { x: 3.2, z: 8.5 }
export const SUNFLOWER_FIELD = { x0: -30, x1: 22, z0: -62, z1: -18 }
export const BLOOM_CENTER = { x: -6, z: 15 }

// ── Height ───────────────────────────────────────────────────────────────────────
export function heightAt(x, z) {
  const r = Math.sqrt(x * x + (z + 10) * (z + 10) * 0.8)
  // gentle garden undulation
  let h = fbm(n1, x / 34, z / 34, 3) * 1.1 + fbm(n2, x / 11, z / 11, 2) * 0.18
  // the sunflower field rises gently so it reads as a golden slope from the garden
  h += smoothstep(-14, -60, z) * 2.2 * smoothstep(60, 20, Math.abs(x))
  // rolling hills that cradle the valley
  const rise = smoothstep(52, 170, r)
  const crest = Math.exp(-Math.pow(fbm(n3, x / 150, z / 150, 3) * 2.2, 2))
  h += rise * (9 + 16 * fbm(n2, x / 90, z / 90, 3) + 24 * crest * smoothstep(120, 260, r))
  // far rim climbs to frame the horizon
  h += smoothstep(200, 320, r) * 30
  // flatten along the path
  const pd = pathDist(x, z)
  if (pd < 4) h = lerp(h, h * 0.7 + 0.05, smoothstep(4, 0.5, pd) * (1 - rise))
  // carve the lake
  const ld = lakeDist(x, z)
  if (ld < 1.8) {
    const bowl = LAKE.level - 1.4 * (1 - smoothstep(0, 1, ld))
    const shore = smoothstep(0.85, 1.6, ld)
    h = lerp(Math.min(h, bowl + 0.2), h, shore)
    // a gentle bank keeps the land above the water line just outside the shore
    if (ld > 1.0) h = Math.max(h, LAKE.level + 0.12 + (ld - 1.0) * 0.6)
  }
  return h
}

const _n = new THREE.Vector3()
export function normalAt(x, z, e = 0.35) {
  const hx = heightAt(x + e, z) - heightAt(x - e, z)
  const hz = heightAt(x, z + e) - heightAt(x, z - e)
  return _n.set(-hx, 2 * e, -hz).normalize()
}

/** True when a plant may grow here (not on the path, not in the water). */
export function canGrow(x, z, pathMargin = PATH_WIDTH + 0.35, lakeMargin = 1.1) {
  if (pathDist(x, z) < pathMargin) return false
  if (lakeDist(x, z) < lakeMargin) return false
  return true
}
