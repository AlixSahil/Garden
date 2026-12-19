// Procedural geometry for every non-sunflower species. Heads face +Y with origin at the
// receptacle; stems are built at their reference height with the head sitting on top.
import {
  PlantBuilder, addPetal, addDisk, addTube, addLeaf, addBump, pointedProfile, roundProfile, mixColor,
} from '../../utils/geometry'
import { RNG } from '../../utils/random'
import * as THREE from 'three'

const GA = Math.PI * (3 - Math.sqrt(5))
const green = (u) => mixColor([0.14, 0.32, 0.09], [0.3, 0.5, 0.16], u)

function simpleStem(H, { r = 0.004, lean = 0.02, leaves = [], seed = 's', radial = 4, segments = 5 } = {}) {
  const b = new PlantBuilder()
  const rng = new RNG(seed)
  const spine = (t) => [Math.sin(t * 3.1) * lean * t, t * H, Math.sin(t * 2.3 + 1) * lean * 0.6 * t]
  addTube(b, { spine, radius: (t) => r * (1 - 0.35 * t), segments, radial, color: (u) => green(0.2 + u * 0.6) })
  for (const L of leaves) {
    const at = spine(L.t)
    addLeaf(b, { nu: 4, nv: 2, ...L, at, yaw: L.yaw ?? rng.range(0, Math.PI * 2) })
  }
  return b.build()
}

// ── Rose ─────────────────────────────────────────────────────────────────────────
export function roseHead() {
  const b = new PlantBuilder()
  const rng = new RNG('rose')
  const n = 22
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1) // 0 = innermost, 1 = outermost
    const elevation = 1.42 - Math.pow(k, 0.85) * 1.12
    const L = 0.02 + 0.042 * Math.pow(k, 0.8)
    addPetal(b, {
      length: L,
      width: L * (1.3 + 0.25 * k),
      nu: 6,
      nv: 5,
      profile: roundProfile(0.16),
      elevation,
      curl: k > 0.45 ? -0.7 * (k - 0.35) : 0.35 - k * 0.5,
      cup: 0.72 - 0.38 * k,
      roll: k > 0.3 ? 0.35 * k : 0,
      twist: rng.range(-0.15, 0.15),
      theta: i * GA,
      r0: 0.002 + 0.011 * k,
      y0: 0.006 * (1 - k),
      close: Math.max(0.04, 1.5 - elevation),
      glow: 0.5,
      color: (u, v) => {
        const depth = 0.55 + 0.45 * k
        const base = mixColor([1.0, 0.9, 0.62], [1, 1, 1], Math.min(1, u * 3.2))
        const vel = 1 - 0.14 * Math.pow(Math.abs(v), 2) * u - 0.1 * (1 - u)
        return [base[0] * depth * vel, base[1] * depth * vel, base[2] * depth * vel]
      },
    })
  }
  for (let i = 0; i < 5; i++)
    addPetal(b, { length: 0.032, width: 0.009, nu: 2, nv: 1, elevation: -0.4, curl: -0.6, theta: (i / 5) * Math.PI * 2, r0: 0.008, y0: -0.004, close: 1.9, color: (u) => green(u), tint: 0 })
  return b.build()
}
export const roseStem = () =>
  simpleStem(0.62, {
    r: 0.0055,
    seed: 'rose-stem',
    leaves: [0.3, 0.45, 0.62].map((t, i) => ({ t, length: 0.075, width: 0.042, pitch: 0.6, droop: 0.6, serrate: 0.08, base: [0.08, 0.24, 0.07], tip: [0.16, 0.36, 0.1], yaw: i * 2.3 })),
  })

// ── Peony ────────────────────────────────────────────────────────────────────────
export function peonyHead() {
  const b = new PlantBuilder()
  const rng = new RNG('peony')
  const rings = [
    { n: 7, L: 0.065, W: 0.07, e: 0.28, cup: 0.45, ruffle: 0.12 },
    { n: 9, L: 0.055, W: 0.055, e: 0.65, cup: 0.5, ruffle: 0.25 },
    { n: 12, L: 0.045, W: 0.045, e: 0.95, cup: 0.4, ruffle: 0.45 },
    { n: 14, L: 0.032, W: 0.036, e: 1.2, cup: 0.3, ruffle: 0.6 },
  ]
  rings.forEach((r, ri) => {
    for (let i = 0; i < r.n; i++) {
      const theta = (i / r.n) * Math.PI * 2 + ri * 0.7 + rng.range(-0.15, 0.15)
      addPetal(b, {
        length: r.L * rng.range(0.85, 1.15),
        width: r.W * rng.range(0.85, 1.15),
        nu: ri < 2 ? 4 : 3,
        nv: 3,
        profile: roundProfile(0.15),
        elevation: r.e + rng.range(-0.12, 0.12),
        curl: ri === 0 ? -0.2 : 0.3,
        cup: r.cup,
        ruffle: r.ruffle,
        ruffleFreq: 11,
        twist: rng.range(-0.5, 0.5),
        theta,
        r0: 0.006 + 0.01 * (3 - ri),
        y0: 0.003 * ri,
        close: Math.max(0.1, 1.5 - r.e),
        glow: 0.6,
        seed: rng.range(0, 10),
        color: (u, v) => {
          const inner = 0.82 + 0.18 * (1 - ri / 3)
          const c = mixColor([0.98, 0.78, 0.82], [1, 0.98, 0.98], Math.min(1, u * 1.6))
          return [c[0] * inner, c[1] * inner, c[2] * inner * (1 - 0.05 * Math.abs(v))]
        },
      })
    }
  })
  for (let i = 0; i < 5; i++)
    addPetal(b, { length: 0.035, width: 0.022, nu: 2, nv: 1, elevation: -0.2, curl: -0.3, theta: (i / 5) * Math.PI * 2 + 0.3, r0: 0.02, y0: -0.006, close: 1.7, color: green, tint: 0 })
  return b.build()
}
export const peonyStem = () =>
  simpleStem(0.56, {
    r: 0.007,
    seed: 'peony-stem',
    leaves: [0.22, 0.38, 0.52, 0.66].map((t, i) => ({ t, length: 0.11, width: 0.045, pitch: 0.5, droop: 0.9, base: [0.1, 0.27, 0.09], tip: [0.18, 0.4, 0.13], yaw: i * 1.9 })),
  })

// ── Tulip ────────────────────────────────────────────────────────────────────────
export function tulipHead() {
  const b = new PlantBuilder()
  for (let ring = 0; ring < 2; ring++)
    for (let i = 0; i < 3; i++) {
      const theta = (i / 3) * Math.PI * 2 + (ring ? Math.PI / 3 : 0)
      addPetal(b, {
        length: 0.07,
        width: 0.052,
        nu: 6,
        nv: 4,
        profile: roundProfile(0.12),
        elevation: ring ? 1.28 : 1.12,
        curl: -0.28,
        cup: 0.62,
        theta,
        r0: 0.007,
        y0: 0,
        close: ring ? 0.16 : 0.3,
        glow: 0.5,
        color: (u, v) => {
          const c = mixColor([0.95, 0.88, 0.45], [1, 1, 1], Math.min(1, u * 4))
          const flame = 1 - 0.1 * Math.abs(v) * u
          return [c[0] * flame, c[1] * flame, c[2] * flame]
        },
      })
    }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    addBump(b, { at: [Math.cos(a) * 0.004, 0.002, -Math.sin(a) * 0.004], dir: [Math.cos(a) * 0.2, 1, -Math.sin(a) * 0.2], size: 0.0015, height: 0.022, color: [0.12, 0.08, 0.05], tip: [0.05, 0.03, 0.03], sides: 3 })
  }
  return b.build()
}
export const tulipStem = () =>
  simpleStem(0.42, {
    r: 0.0055,
    lean: 0.01,
    seed: 'tulip-stem',
    leaves: [
      { t: 0.02, length: 0.24, width: 0.06, pitch: 1.25, droop: 1.0, fold: 0.5, nu: 6, nv: 2, profile: pointedProfile(0.3, 0.55), base: [0.2, 0.38, 0.2], tip: [0.33, 0.52, 0.28], yaw: 0.4 },
      { t: 0.06, length: 0.2, width: 0.05, pitch: 1.3, droop: 1.15, fold: 0.5, nu: 6, nv: 2, profile: pointedProfile(0.3, 0.55), base: [0.2, 0.38, 0.2], tip: [0.33, 0.52, 0.28], yaw: 3.4 },
    ],
  })

// ── Lavender (a whole clump; rendered as a single wind-bent stem mesh) ──────────
export function lavenderClump() {
  const b = new PlantBuilder()
  const rng = new RNG('lavender')
  const H = 0.62
  const spikes = 9
  for (let s = 0; s < spikes; s++) {
    const a = (s / spikes) * Math.PI * 2 + rng.range(-0.3, 0.3)
    const lean = rng.range(0.06, 0.2)
    const h = H * rng.range(0.78, 1.05)
    const spine = (t) => [Math.cos(a) * lean * t * h, t * h, -Math.sin(a) * lean * t * h]
    addTube(b, { spine, radius: () => 0.0022, segments: 3, radial: 3, color: (u) => mixColor([0.32, 0.42, 0.28], [0.42, 0.52, 0.36], u) })
    const whorls = 7
    for (let w = 0; w < whorls; w++) {
      const t = 0.76 + (w / whorls) * 0.24
      const c = spine(t)
      const nb = w === whorls - 1 ? 2 : 4
      const size = 0.0072 * (1 - w / whorls * 0.45)
      for (let k = 0; k < nb; k++) {
        const ba = (k / nb) * Math.PI * 2 + w * 0.8
        const dir = [Math.cos(ba), 0.9, -Math.sin(ba)]
        const shade = rng.range(0.85, 1.1)
        addBump(b, {
          at: [c[0] + Math.cos(ba) * 0.003, c[1], c[2] - Math.sin(ba) * 0.003],
          dir,
          size,
          height: size * 2.1,
          color: [0.36 * shade, 0.24 * shade, 0.62 * shade],
          tip: [0.6 * shade, 0.48 * shade, 0.92 * shade],
          sides: 3,
          rot: ba,
          glow: 0.8,
        })
      }
    }
  }
  for (let i = 0; i < 8; i++)
    addLeaf(b, { length: 0.11, width: 0.012, nu: 3, nv: 1, at: [0, 0.01, 0], yaw: (i / 8) * Math.PI * 2, pitch: 0.9, droop: 0.9, base: [0.32, 0.42, 0.3], tip: [0.48, 0.58, 0.44] })
  return b.build()
}

// ── Daisy ────────────────────────────────────────────────────────────────────────
export function daisyHead() {
  const b = new PlantBuilder()
  const rng = new RNG('daisy')
  const n = 21
  for (let i = 0; i < n; i++)
    addPetal(b, {
      length: 0.032 * rng.range(0.9, 1.1),
      width: 0.0085,
      nu: 3,
      nv: 1,
      profile: roundProfile(0.1),
      elevation: 0.08 + rng.range(-0.05, 0.08),
      curl: -0.15,
      cup: 0.15,
      theta: (i / n) * Math.PI * 2 + rng.range(-0.05, 0.05),
      r0: 0.008,
      close: 1.45,
      glow: 0.7,
      color: (u) => mixColor([0.96, 0.9, 0.86], [1, 1, 1], Math.min(1, u * 2)),
    })
  addDisk(b, { radius: 0.0095, dome: 0.6, rings: 3, segs: 10, y: 0.002, color: (r) => mixColor([0.92, 0.62, 0.05], [1.0, 0.8, 0.15], r), glow: 1 })
  return b.build()
}
export const daisyStem = () =>
  simpleStem(0.32, { r: 0.0024, seed: 'daisy-stem', radial: 3, segments: 4, leaves: [{ t: 0.05, length: 0.05, width: 0.016, pitch: 0.7, droop: 0.6, nu: 3, nv: 1 }, { t: 0.08, length: 0.045, width: 0.015, pitch: 0.6, droop: 0.7, nu: 3, nv: 1, yaw: 3 }] })

// ── Marigold ─────────────────────────────────────────────────────────────────────
export function marigoldHead() {
  const b = new PlantBuilder()
  const rng = new RNG('marigold')
  const rings = [
    { n: 13, L: 0.028, e: 0.1 },
    { n: 13, L: 0.025, e: 0.5 },
    { n: 11, L: 0.021, e: 0.9 },
    { n: 8, L: 0.016, e: 1.25 },
  ]
  rings.forEach((r, ri) => {
    for (let i = 0; i < r.n; i++)
      addPetal(b, {
        length: r.L,
        width: r.L * 0.95,
        nu: 2,
        nv: 3,
        profile: roundProfile(0.2),
        elevation: r.e,
        curl: -0.2,
        cup: 0.2,
        ruffle: 0.55,
        ruffleFreq: 14,
        theta: (i / r.n) * Math.PI * 2 + ri * 0.4 + rng.range(-0.1, 0.1),
        r0: 0.004 + 0.003 * (3 - ri),
        y0: ri * 0.002,
        close: Math.max(0.1, 1.45 - r.e),
        glow: 0.7,
        seed: rng.range(0, 10),
        color: (u) => mixColor([0.95, 0.42, 0.02], [1.0, 0.72, 0.1], Math.min(1, u * 1.1 + ri * 0.12)),
      })
  })
  return b.build()
}
export const marigoldStem = () =>
  simpleStem(0.3, {
    r: 0.004,
    seed: 'marigold-stem',
    leaves: [0.15, 0.32, 0.5, 0.7].map((t, i) => ({ t, length: 0.07, width: 0.02, pitch: 0.4, droop: 0.5, serrate: 0.45, nu: 5, nv: 1, base: [0.1, 0.28, 0.08], tip: [0.15, 0.36, 0.1], yaw: i * 1.7 })),
  })

// ── White anemone (wildflower) ─────────────────────────────────────────────────
export function anemoneHead() {
  const b = new PlantBuilder()
  for (let i = 0; i < 6; i++)
    addPetal(b, {
      length: 0.028,
      width: 0.022,
      nu: 3,
      nv: 2,
      profile: roundProfile(0.12),
      elevation: 0.35,
      curl: -0.3,
      cup: 0.35,
      theta: (i / 6) * Math.PI * 2,
      r0: 0.003,
      close: 1.15,
      glow: 0.8,
      color: (u) => mixColor([0.82, 0.8, 0.95], [1, 1, 1], Math.min(1, u * 2.5)),
    })
  addDisk(b, { radius: 0.0055, dome: 0.8, rings: 2, segs: 8, y: 0.002, color: () => [0.12, 0.1, 0.24], glow: 0.4 })
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    addBump(b, { at: [Math.cos(a) * 0.006, 0.003, -Math.sin(a) * 0.006], dir: [Math.cos(a) * 0.5, 1, -Math.sin(a) * 0.5], size: 0.0008, height: 0.007, color: [0.15, 0.13, 0.3], tip: [0.95, 0.85, 0.4], sides: 3 })
  }
  return b.build()
}
export const anemoneStem = () =>
  simpleStem(0.26, { r: 0.002, seed: 'anemone-stem', radial: 3, segments: 4, leaves: [{ t: 0.6, length: 0.04, width: 0.02, pitch: 0.2, droop: 0.4, serrate: 0.5, nu: 3, nv: 1 }] })

// ── Cosmos (pink blossoms) ──────────────────────────────────────────────────────
export function cosmosHead() {
  const b = new PlantBuilder()
  const rng = new RNG('cosmos')
  for (let i = 0; i < 8; i++)
    addPetal(b, {
      length: 0.042,
      width: 0.026,
      nu: 4,
      nv: 3,
      profile: (u) => roundProfile(0.15)(u) * (u > 0.85 ? 1 : 1),
      elevation: 0.14,
      curl: -0.2,
      cup: 0.12,
      ruffle: 0.25,
      ruffleFreq: 18,
      twist: rng.range(-0.25, 0.25),
      theta: (i / 8) * Math.PI * 2 + rng.range(-0.06, 0.06),
      r0: 0.006,
      close: 1.4,
      glow: 0.8,
      color: (u, v) => {
        const vein = 1 - 0.1 * Math.pow(Math.cos(v * Math.PI * 2.5), 8) * (1 - u)
        const c = mixColor([0.78, 0.55, 0.7], [1, 1, 1], Math.min(1, u * 2.5))
        return [c[0] * vein, c[1] * vein, c[2] * vein]
      },
    })
  addDisk(b, { radius: 0.0075, dome: 0.7, rings: 3, segs: 10, y: 0.002, color: (r) => mixColor([0.85, 0.55, 0.05], [1, 0.78, 0.15], r), glow: 1 })
  return b.build()
}
export const cosmosStem = () =>
  simpleStem(0.72, {
    r: 0.0028,
    lean: 0.05,
    seed: 'cosmos-stem',
    leaves: [0.2, 0.35, 0.5].map((t, i) => ({ t, length: 0.07, width: 0.008, pitch: 0.5, droop: 0.6, nu: 3, nv: 1, yaw: i * 2.1 })),
  })

// ═════════════════════════════════════════════════════════════════════════════
//  Additional species
// ═════════════════════════════════════════════════════════════════════════════
const _q = new THREE.Quaternion()
const _M = new THREE.Matrix4()
const _UP = new THREE.Vector3(0, 1, 0)
const _D = new THREE.Vector3()

/** Re-orients everything built since `start` so local +Y points along `dir`, then moves it to `at`. */
function orient(b, start, at, dir, spin = 0) {
  _D.set(dir[0], dir[1], dir[2]).normalize()
  _q.setFromUnitVectors(_UP, _D)
  _M.makeRotationY(spin).premultiply(new THREE.Matrix4().makeRotationFromQuaternion(_q))
  _M.setPosition(at[0], at[1], at[2])
  b.transform(start, _M)
}

/** A bell of overlapping petals whose mouth points along `dir` (foxglove, bluebell). */
function addBell(b, { at, dir, size, petals = 5, elevation = 1.32, flare = -0.7, cup = 0.45, color, glow = 0.6, spin = 0, nu = 4, nv = 2 }) {
  const start = b.count
  for (let i = 0; i < petals; i++)
    addPetal(b, {
      length: size,
      width: size * (3.4 / petals),
      nu,
      nv,
      profile: roundProfile(0.05),
      elevation,
      curl: flare,
      cup,
      theta: (i / petals) * Math.PI * 2,
      r0: size * 0.1,
      close: 0,
      glow,
      color,
    })
  orient(b, start, at, dir, spin)
  return start
}

// ── Poppy ────────────────────────────────────────────────────────────────────
export function poppyHead() {
  const b = new PlantBuilder()
  const rng = new RNG('poppy')
  for (let i = 0; i < 4; i++) {
    const inner = i % 2
    addPetal(b, {
      length: inner ? 0.05 : 0.056,
      width: inner ? 0.068 : 0.076,
      nu: 6,
      nv: 5,
      profile: roundProfile(0.1),
      elevation: inner ? 0.78 : 0.46,
      curl: -0.25,
      cup: 0.55,
      ruffle: 0.16,
      ruffleFreq: 9,
      twist: rng.range(-0.2, 0.2),
      theta: (i / 4) * Math.PI * 2 + (inner ? 0.25 : 0),
      r0: 0.004,
      y0: inner ? 0.002 : 0,
      close: inner ? 0.75 : 1.1,
      glow: 0.7,
      seed: rng.range(0, 10),
      color: (u, v) => {
        // the dark basal blotch every field poppy carries
        const blotch = 1 - Math.exp(-Math.pow(u / 0.16, 3)) 
        const k = 0.12 + 0.88 * blotch
        const silk = 1 - 0.08 * Math.abs(v) - 0.05 * (1 - u)
        return [k * silk, k * silk, k * silk * 0.96]
      },
    })
  }
  // seed capsule with its radiating stigma crown
  addDisk(b, { radius: 0.0085, dome: 1.5, rings: 3, segs: 9, y: 0.001, color: (r) => mixColor([0.32, 0.42, 0.24], [0.5, 0.58, 0.36], r) })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    addBump(b, { at: [0, 0.0135, 0], dir: [Math.cos(a), 0.3, -Math.sin(a)], size: 0.0012, height: 0.0075, color: [0.2, 0.12, 0.2], tip: [0.32, 0.2, 0.3], sides: 3 })
  }
  // a halo of dark stamens
  for (let i = 0; i < 26; i++) {
    const a = i * GA
    const r = 0.0095 + (i % 3) * 0.0012
    addBump(b, { at: [Math.cos(a) * r, 0.002, -Math.sin(a) * r], dir: [Math.cos(a) * 0.6, 1, -Math.sin(a) * 0.6], size: 0.0006, height: 0.011, color: [0.08, 0.06, 0.08], tip: [0.12, 0.08, 0.16], sides: 3, glow: 0.3 })
  }
  return b.build()
}
export const poppyStem = () =>
  simpleStem(0.5, {
    r: 0.0026,
    lean: 0.045,
    seed: 'poppy-stem',
    radial: 3,
    leaves: [
      { t: 0.03, length: 0.09, width: 0.032, pitch: 0.65, droop: 0.8, serrate: 0.65, nu: 5, nv: 1, base: [0.18, 0.34, 0.16], tip: [0.3, 0.46, 0.24], yaw: 0.3 },
      { t: 0.06, length: 0.08, width: 0.028, pitch: 0.7, droop: 0.8, serrate: 0.65, nu: 5, nv: 1, base: [0.18, 0.34, 0.16], tip: [0.3, 0.46, 0.24], yaw: 2.6 },
      { t: 0.3, length: 0.05, width: 0.016, pitch: 0.5, droop: 0.4, serrate: 0.5, nu: 3, nv: 1, base: [0.18, 0.34, 0.16], tip: [0.3, 0.46, 0.24], yaw: 4.4 },
    ],
  })

// ── Cornflower ──────────────────────────────────────────────────────────────
export function cornflowerHead() {
  const b = new PlantBuilder()
  const rng = new RNG('cornflower')
  const floret = (n, L, e, off) => {
    for (let i = 0; i < n; i++)
      addPetal(b, {
        length: L * rng.range(0.9, 1.1),
        width: L * 0.78,
        nu: 4,
        nv: 3,
        // trumpet-shaped florets that open into a fringed mouth
        profile: (u) => Math.max(0.12, 0.22 + 0.78 * Math.pow(u, 1.25)) * (u > 0.96 ? 0.75 : 1),
        elevation: e,
        curl: -0.12,
        cup: 0.42,
        ruffle: 0.85,
        ruffleFreq: 28,
        twist: rng.range(-0.3, 0.3),
        theta: (i / n) * Math.PI * 2 + off + rng.range(-0.08, 0.08),
        r0: 0.004,
        close: Math.max(0.1, 1.35 - e),
        glow: 0.7,
        seed: rng.range(0, 10),
        color: (u, v) => {
          const vein = 1 - 0.18 * Math.pow(Math.abs(Math.cos(v * 4.5)), 10) * (1 - u)
          const c = mixColor([0.62, 0.66, 0.82], [1, 1, 1], Math.min(1, u * 1.8))
          return [c[0] * vein, c[1] * vein, c[2] * vein]
        },
      })
  }
  floret(9, 0.022, 0.22, 0)
  floret(6, 0.016, 0.7, 0.4)
  addDisk(b, { radius: 0.006, dome: 0.9, rings: 2, segs: 8, y: 0.002, color: () => [0.26, 0.12, 0.34], glow: 0.3 })
  for (let i = 0; i < 12; i++) {
    const a = i * GA
    const r = 0.002 + (i / 12) * 0.004
    addBump(b, { at: [Math.cos(a) * r, 0.006, -Math.sin(a) * r], dir: [Math.cos(a) * 0.3, 1, -Math.sin(a) * 0.3], size: 0.0007, height: 0.006, color: [0.3, 0.14, 0.4], tip: [0.85, 0.82, 0.95], sides: 3, tint: 0 })
  }
  // the scaly green-grey involucre beneath
  addDisk(b, { radius: 0.0075, dome: -1.6, rings: 2, segs: 8, y: -0.001, color: (r) => mixColor([0.32, 0.4, 0.3], [0.22, 0.3, 0.2], r) })
  return b.build()
}
export const cornflowerStem = () =>
  simpleStem(0.5, {
    r: 0.002,
    lean: 0.05,
    seed: 'cornflower-stem',
    radial: 3,
    leaves: [0.12, 0.3, 0.48].map((t, i) => ({ t, length: 0.075, width: 0.008, pitch: 0.55, droop: 0.5, nu: 3, nv: 1, base: [0.28, 0.38, 0.28], tip: [0.4, 0.5, 0.38], yaw: i * 2.4 })),
  })

// ── Bearded iris ────────────────────────────────────────────────────────────
export function irisHead() {
  const b = new PlantBuilder()
  const rng = new RNG('iris')
  for (let i = 0; i < 3; i++) {
    const theta = (i / 3) * Math.PI * 2
    // falls: the three drooping lower petals, veined at the throat
    addPetal(b, {
      length: 0.064,
      width: 0.046,
      nu: 7,
      nv: 4,
      profile: roundProfile(0.32),
      elevation: 0.6,
      curl: -2.1,
      cup: 0.18,
      ruffle: 0.07,
      ruffleFreq: 8,
      theta,
      r0: 0.004,
      close: 0.95,
      glow: 0.6,
      seed: rng.range(0, 10),
      color: (u, v) => {
        const throat = Math.max(0, 1 - u / 0.42)
        const vein = 1 - 0.55 * Math.pow(Math.abs(Math.cos(v * 9)), 6) * throat
        const c = mixColor([0.62, 0.6, 0.66], [1, 1, 1], throat * 0.9)
        return [c[0] * vein, c[1] * vein, c[2] * vein]
      },
    })
    // the golden beard running up each fall
    for (let k = 0; k < 6; k++) {
      const r = 0.006 + k * 0.0035
      const y = Math.sin(0.6) * r + 0.002
      addBump(b, { at: [Math.cos(theta) * r, y, -Math.sin(theta) * r], dir: [Math.cos(theta) * 0.3, 1, -Math.sin(theta) * 0.3], size: 0.0016, height: 0.0035, color: [1, 0.7, 0.12], tip: [1, 0.88, 0.4], sides: 3, glow: 0.8 })
    }
    // standards: the three upright petals folding into a crown
    addPetal(b, {
      length: 0.058,
      width: 0.042,
      nu: 6,
      nv: 4,
      profile: roundProfile(0.28),
      elevation: 1.38,
      curl: 0.42,
      cup: 0.55,
      ruffle: 0.1,
      ruffleFreq: 9,
      theta: theta + Math.PI / 3,
      r0: 0.003,
      close: 0.2,
      glow: 0.6,
      seed: rng.range(0, 10),
      color: (u) => mixColor([0.82, 0.8, 0.86], [1, 1, 1], Math.min(1, u * 1.5)),
    })
    // style arms arching over each fall
    addPetal(b, { length: 0.03, width: 0.013, nu: 3, nv: 1, elevation: 0.95, curl: -0.4, cup: 0.4, theta, r0: 0.002, y0: 0.006, close: 0.5, glow: 0.5, color: (u) => mixColor([0.85, 0.84, 0.92], [1, 1, 1], u) })
  }
  for (let i = 0; i < 2; i++)
    addPetal(b, { length: 0.04, width: 0.016, nu: 2, nv: 1, elevation: 1.2, curl: -0.2, theta: i * Math.PI + 0.5, r0: 0.004, y0: -0.012, close: 0.3, color: green, tint: 0 })
  return b.build()
}
export function irisStem() {
  const b = new PlantBuilder()
  const rng = new RNG('iris-stem')
  const H = 0.62
  addTube(b, { spine: (t) => [0, t * H, 0], radius: (t) => 0.0045 * (1 - 0.3 * t), segments: 4, radial: 4, color: (u) => mixColor([0.22, 0.36, 0.26], [0.32, 0.46, 0.34], u) })
  // a fan of blue-green swords
  for (let i = 0; i < 6; i++)
    addLeaf(b, {
      length: rng.range(0.34, 0.5),
      width: 0.034,
      nu: 6,
      nv: 2,
      at: [0, 0.005, 0],
      yaw: (i % 2 ? Math.PI : 0) + rng.range(-0.35, 0.35),
      pitch: 1.42,
      droop: rng.range(0.25, 0.5),
      fold: 0.55,
      profile: pointedProfile(0.3, 0.6),
      base: [0.2, 0.34, 0.28],
      tip: [0.36, 0.5, 0.42],
      veins: 14,
    })
  return b.build()
}

// ── Dahlia ──────────────────────────────────────────────────────────────────
export function dahliaHead() {
  const b = new PlantBuilder()
  const rng = new RNG('dahlia')
  const n = 72
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1)
    const elevation = 1.38 - Math.pow(k, 0.9) * 1.3
    const L = 0.012 + 0.04 * Math.pow(k, 0.75)
    addPetal(b, {
      length: L,
      width: L * 0.52,
      nu: 4,
      nv: 2,
      profile: pointedProfile(0.5, 0.65),
      elevation,
      curl: -0.18 * k,
      cup: 0.75,
      twist: rng.range(-0.1, 0.1),
      theta: i * GA,
      r0: 0.002 + 0.013 * k,
      y0: 0.004 * (1 - k),
      close: Math.max(0.05, 1.48 - elevation),
      glow: 0.6,
      color: (u, v) => {
        const depth = 0.68 + 0.32 * k
        const c = mixColor([0.86, 0.78, 0.8], [1, 1, 1], Math.min(1, u * 1.6))
        const rib = 1 - 0.1 * Math.pow(Math.abs(v), 1.5)
        return [c[0] * depth * rib, c[1] * depth * rib, c[2] * depth * rib]
      },
    })
  }
  addDisk(b, { radius: 0.004, dome: 0.8, rings: 2, segs: 8, y: 0.008, color: () => [0.95, 0.72, 0.15], glow: 0.8 })
  for (let i = 0; i < 8; i++)
    addPetal(b, { length: 0.022, width: 0.012, nu: 2, nv: 1, elevation: -0.5, curl: -0.4, theta: (i / 8) * Math.PI * 2, r0: 0.012, y0: -0.004, close: 1.6, color: green, tint: 0 })
  return b.build()
}
export const dahliaStem = () =>
  simpleStem(0.7, {
    r: 0.0062,
    lean: 0.03,
    seed: 'dahlia-stem',
    leaves: [0.25, 0.42, 0.58].map((t, i) => ({ t, length: 0.1, width: 0.05, pitch: 0.5, droop: 0.8, serrate: 0.12, base: [0.12, 0.28, 0.1], tip: [0.2, 0.38, 0.14], yaw: i * 2.2 })),
  })

// ── Foxglove (a whole spike; one mesh) ───────────────────────────────────────
export function foxgloveSpike() {
  const b = new PlantBuilder()
  const rng = new RNG('foxglove')
  const H = 1.1
  const spine = (t) => [Math.sin(t * 2.2) * 0.03 * t, t * H, Math.sin(t * 1.7 + 1) * 0.02 * t]
  addTube(b, { spine, radius: (t) => 0.0075 * (1 - 0.65 * t), segments: 8, radial: 5, color: (u) => green(0.3 + u * 0.4) })
  for (let i = 0; i < 9; i++)
    addLeaf(b, { length: 0.2 * rng.range(0.8, 1.15), width: 0.075, nu: 5, nv: 2, at: [0, 0.01, 0], yaw: i * GA * 2, pitch: 0.75, droop: 0.95, base: [0.14, 0.3, 0.12], tip: [0.24, 0.42, 0.18], veins: 9, serrate: 0.06 })
  for (const t of [0.14, 0.26, 0.37])
    addLeaf(b, { length: 0.1 * (1.2 - t), width: 0.035, nu: 4, nv: 1, at: spine(t), yaw: t * 17, pitch: 0.6, droop: 0.6, base: [0.14, 0.3, 0.12], tip: [0.24, 0.42, 0.18] })
  const n = 24
  const facing = 0.4
  for (let i = 0; i < n; i++) {
    const f = i / n
    const t = 0.42 + f * 0.53
    const c = spine(t)
    const size = 0.048 * (1 - f * 0.6)
    const a = facing + rng.range(-1.25, 1.25)
    const out = [Math.cos(a), 0, -Math.sin(a)]
    if (i >= n - 6) {
      // unopened buds at the tip
      addBump(b, { at: [c[0] + out[0] * 0.006, c[1], c[2] + out[2] * 0.006], dir: [out[0] * 0.6, 0.4, out[2] * 0.6], size: size * 0.28, height: size * 0.9, color: [0.78, 0.58, 0.68], tip: [0.62, 0.66, 0.42], sides: 4, tint: 1, glow: 0.4 })
      continue
    }
    const at = [c[0] + out[0] * 0.012, c[1], c[2] + out[2] * 0.012]
    addBell(b, {
      at,
      dir: [out[0] * 0.78, -0.55, out[2] * 0.78],
      size,
      petals: 5,
      elevation: 1.34,
      flare: -0.6,
      spin: rng.range(0, 6),
      glow: 0.65,
      color: (u, v) => {
        // freckled throat that guides the bees inside
        const speck = u > 0.25 && u < 0.75 && Math.sin(u * 47 + v * 13) * Math.sin(v * 21 - u * 9) > 0.55 ? 0.5 : 1
        const c2 = mixColor([0.96, 0.9, 0.94], [1, 1, 1], u)
        return [c2[0] * speck, c2[1] * speck * 0.92, c2[2] * speck]
      },
    })
  }
  return b.build()
}

// ── Bluebell (an arching stem of nodding bells) ──────────────────────────────
export function bluebellClump() {
  const b = new PlantBuilder()
  const rng = new RNG('bluebell')
  const H = 0.34
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2 + rng.range(-0.4, 0.4)
    const ox = Math.cos(a) * 0.02
    const oz = -Math.sin(a) * 0.02
    const h = H * rng.range(0.82, 1.05)
    const arch = rng.range(0.05, 0.08)
    const spine = (t) => [ox + Math.cos(a) * arch * t * t * t, t * h, oz - Math.sin(a) * arch * t * t * t]
    addTube(b, { spine, radius: (t) => 0.0024 * (1 - 0.4 * t), segments: 5, radial: 3, color: (u) => green(0.35 + u * 0.3) })
    const bells = 7
    for (let i = 0; i < bells; i++) {
      const t = 0.55 + (i / bells) * 0.44
      const c = spine(t)
      const size = 0.021 * (1 - (i / bells) * 0.35)
      const side = a + rng.range(-0.5, 0.5)
      const out = [Math.cos(side), 0, -Math.sin(side)]
      addBell(b, {
        at: [c[0] + out[0] * 0.006, c[1] - 0.004, c[2] + out[2] * 0.006],
        dir: [out[0] * 0.3, -1, out[2] * 0.3],
        size,
        petals: 6,
        elevation: 1.42,
        flare: -1.25,
        cup: 0.5,
        spin: rng.range(0, 6),
        glow: 0.85,
        nu: 3,
        nv: 1,
        color: (u) => mixColor([0.55, 0.56, 0.8], [0.92, 0.92, 1], u),
      })
    }
  }
  for (let i = 0; i < 6; i++)
    addLeaf(b, { length: rng.range(0.2, 0.28), width: 0.016, nu: 5, nv: 1, at: [0, 0.004, 0], yaw: (i / 6) * Math.PI * 2 + rng.range(-0.3, 0.3), pitch: 1.0, droop: 1.35, fold: 0.4, profile: pointedProfile(0.4, 0.5), base: [0.12, 0.3, 0.12], tip: [0.22, 0.42, 0.18] })
  return b.build()
}

// ── Forget-me-not (a low cushion of tiny sky-blue flowers) ───────────────────
export function forgetMeNotClump() {
  const b = new PlantBuilder()
  const rng = new RNG('forget-me-not')
  const H = 0.22
  for (let i = 0; i < 7; i++)
    addLeaf(b, { length: 0.05, width: 0.02, nu: 3, nv: 1, at: [0, 0.004, 0], yaw: i * GA * 3, pitch: 0.5, droop: 0.6, profile: roundProfile(0.3), base: [0.16, 0.34, 0.14], tip: [0.26, 0.46, 0.2] })
  const stems = 5
  for (let s = 0; s < stems; s++) {
    const a = (s / stems) * Math.PI * 2 + rng.range(-0.3, 0.3)
    const lean = rng.range(0.03, 0.08)
    const h = H * rng.range(0.7, 1.05)
    const spine = (t) => [Math.cos(a) * lean * t, t * h, -Math.sin(a) * lean * t]
    addTube(b, { spine, radius: () => 0.0014, segments: 3, radial: 3, color: (u) => green(0.4 + u * 0.3) })
    const top = spine(1)
    const blooms = 6
    for (let k = 0; k < blooms; k++) {
      const ba = k * GA + s
      const br = k === 0 ? 0 : 0.009 + 0.0065 * Math.sqrt(k)
      const at = [top[0] + Math.cos(ba) * br, top[1] - br * 0.5, top[2] - Math.sin(ba) * br]
      const dir = [Math.cos(ba) * br * 30 + Math.cos(a) * 0.4, 1, -Math.sin(ba) * br * 30 - Math.sin(a) * 0.4]
      const start = b.count
      const bud = k > 3
      for (let p = 0; p < 5; p++)
        addPetal(b, {
          length: bud ? 0.0045 : 0.0098,
          width: bud ? 0.0045 : 0.0105,
          nu: 2,
          nv: 1,
          profile: roundProfile(0.25),
          elevation: bud ? 1.1 : 0.12,
          curl: -0.1,
          cup: 0.2,
          theta: (p / 5) * Math.PI * 2,
          r0: 0.0008,
          close: 0,
          glow: 0.9,
          color: () => (bud ? [0.95, 0.7, 0.82] : [1, 1, 1]),
        })
      if (!bud) addDisk(b, { radius: 0.0023, dome: 0.4, rings: 1, segs: 5, y: 0.0005, color: () => [1, 0.86, 0.25], glow: 1 })
      orient(b, start, at, dir)
    }
  }
  return b.build()
}
