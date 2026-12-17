// Procedural geometry for every non-sunflower species. Heads face +Y with origin at the
// receptacle; stems are built at their reference height with the head sitting on top.
import {
  PlantBuilder, addPetal, addDisk, addTube, addLeaf, addBump, pointedProfile, roundProfile, mixColor,
} from '../../utils/geometry'
import { RNG } from '../../utils/random'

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
    addPetal(b, { length: 0.032, width: 0.009, nu: 2, nv: 1, elevation: -0.4, curl: -0.6, theta: (i / 5) * Math.PI * 2, r0: 0.008, y0: -0.004, close: 1.9, color: (u) => green(u) })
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
    addPetal(b, { length: 0.035, width: 0.022, nu: 2, nv: 1, elevation: -0.2, curl: -0.3, theta: (i / 5) * Math.PI * 2 + 0.3, r0: 0.02, y0: -0.006, close: 1.7, color: green })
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
