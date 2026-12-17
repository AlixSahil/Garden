// Procedural sunflowers (Helianthus annuus) in three levels of detail.
// Head is built facing +Y with its origin at the disc; the shader tilts it toward the sun.
import { PlantBuilder, addPetal, addDisk, addTube, addLeaf, addBump, pointedProfile, mixColor } from '../../utils/geometry'
import { RNG } from '../../utils/random'

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

const PETAL_BASE = [0.86, 0.36, 0.03]
const PETAL_MID = [1.0, 0.7, 0.06]
const PETAL_TIP = [1.0, 0.83, 0.26]

function petalColor(rng) {
  const warm = rng.range(-0.06, 0.06)
  return (u, v) => {
    let c = u < 0.35 ? mixColor(PETAL_BASE, PETAL_MID, u / 0.35) : mixColor(PETAL_MID, PETAL_TIP, (u - 0.35) / 0.65)
    const streak = 0.9 + 0.1 * Math.cos(v * Math.PI * 3.2)
    const edge = 1 + 0.08 * Math.abs(v) * u
    return [Math.min(1, c[0] * streak * edge), Math.min(1, (c[1] + warm) * streak * edge), c[2] * streak]
  }
}

const LOD = {
  hero: { outer: 34, inner: 21, nu: 6, nv: 4, bracts: 22, bractNu: 3, disk: [10, 40], seeds: true },
  field: { outer: 22, inner: 13, nu: 3, nv: 2, bracts: 12, bractNu: 2, disk: [5, 18], seeds: false },
  far: { outer: 14, inner: 0, nu: 2, nv: 1, bracts: 0, bractNu: 1, disk: [2, 10], seeds: false },
}

/**
 * @param {'hero'|'field'|'far'} lod
 * @param {number} R disc radius (m)
 * @param {number} seedCount for hero heads
 */
export function buildSunflowerHead(lod = 'field', R = 0.16, seedCount = 1200) {
  const cfg = LOD[lod]
  const b = new PlantBuilder()
  const rng = new RNG('sunflower-head-' + lod)

  // ── disc ──
  const diskColor = (r, a) => {
    if (cfg.seeds) return mixColor([0.17, 0.09, 0.03], [0.12, 0.06, 0.02], r)
    // painted phyllotaxis impression for lower detail heads
    const spiral = 0.5 + 0.5 * Math.sin(a * 13 + r * 40)
    let c = mixColor([0.32, 0.27, 0.06], [0.13, 0.065, 0.02], Math.min(1, r * 3.2))
    c = mixColor(c, [0.07, 0.04, 0.015], spiral * 0.5 * Math.min(1, r * 2))
    if (r > 0.82) c = mixColor(c, [0.75, 0.42, 0.08], (r - 0.82) / 0.18)
    return c
  }
  addDisk(b, { radius: R, dome: 0.16, rings: cfg.disk[0], segs: cfg.disk[1], y: 0.004, color: diskColor, glow: 1 })
  // green receptacle behind the disc
  addDisk(b, { radius: R * 1.02, dome: -0.55, rings: Math.max(2, cfg.disk[0] >> 1), segs: cfg.disk[1], y: -0.006, color: (r) => mixColor([0.2, 0.33, 0.09], [0.28, 0.45, 0.13], r), glow: 0 })

  // ── seeds & disc florets in a Fibonacci spiral ──
  if (cfg.seeds) {
    const N = seedCount
    const sz = R * 1.6 * Math.sqrt(1 / N)
    for (let i = 1; i < N; i++) {
      const rn = Math.sqrt(i / N)
      const r = rn * R * 0.985
      const a = i * GOLDEN_ANGLE
      const y = 0.004 + 0.16 * R * (1 - rn * rn) + 0.001
      let c
      let tip
      if (rn < 0.22) {
        c = mixColor([0.42, 0.4, 0.1], [0.28, 0.2, 0.05], rn / 0.22)
        tip = [0.55, 0.5, 0.14]
      } else if (rn < 0.86) {
        const k = rng.range(0.75, 1.15)
        c = [0.13 * k, 0.07 * k, 0.025 * k]
        tip = [0.24 * k, 0.13 * k, 0.04 * k]
      } else {
        c = mixColor([0.35, 0.16, 0.03], [0.85, 0.48, 0.07], (rn - 0.86) / 0.14)
        tip = [0.98, 0.66, 0.12]
      }
      const h = sz * (rn > 0.86 ? 2.6 : 1.3)
      addBump(b, {
        at: [Math.cos(a) * r, y, -Math.sin(a) * r],
        dir: [Math.cos(a) * rn * 0.35, 1, -Math.sin(a) * rn * 0.35],
        size: sz * 0.62,
        height: h,
        color: c,
        tip,
        glow: rn > 0.8 ? 1 : 0.6,
        sides: 4,
        rot: a,
      })
    }
  }

  // ── petals: outer ray florets, then an inner offset ring ──
  const CLOSED = 2.45
  for (let ring = 0; ring < 2; ring++) {
    const n = ring === 0 ? cfg.outer : cfg.inner
    for (let i = 0; i < n; i++) {
      const jitter = rng.range(-0.06, 0.06)
      const theta = (i / n) * Math.PI * 2 + (ring ? Math.PI / n : 0) + jitter
      const L = R * (ring ? 1.0 : 1.18) * rng.range(0.86, 1.14)
      const elevation = (ring ? 0.2 : 0.06) + rng.range(-0.08, 0.08)
      addPetal(b, {
        length: L,
        width: R * (ring ? 0.34 : 0.38) * rng.range(0.85, 1.12),
        nu: cfg.nu,
        nv: cfg.nv,
        profile: pointedProfile(0.42, 0.75),
        elevation,
        curl: rng.range(-0.45, 0.05),
        cup: 0.16,
        ruffle: cfg.nu > 3 ? 0.06 : 0,
        twist: rng.range(-0.35, 0.35),
        theta,
        r0: R * (ring ? 0.9 : 0.96),
        y0: ring ? 0.006 : -0.002,
        close: CLOSED - elevation + (ring ? 0.12 : 0),
        glow: 0.12,
        color: petalColor(rng),
        seed: i * 1.7,
      })
    }
  }

  // ── green bracts that wrap the bud ──
  for (let i = 0; i < cfg.bracts; i++) {
    const theta = (i / cfg.bracts) * Math.PI * 2 + rng.range(-0.1, 0.1)
    addPetal(b, {
      length: R * rng.range(0.45, 0.62),
      width: R * 0.24,
      nu: cfg.bractNu,
      nv: 1,
      profile: pointedProfile(0.3, 0.6),
      elevation: -0.5,
      curl: 0.9,
      cup: 0.1,
      theta,
      r0: R * 0.86,
      y0: -0.02,
      close: 3.05,
      color: (u) => mixColor([0.17, 0.3, 0.08], [0.3, 0.48, 0.13], u),
    })
  }
  return b.build()
}

/** Stem with a nodding neck and alternating heart-shaped leaves. Built at height H. */
export function buildSunflowerStem(lod = 'field', H = 2, neck = 0.2) {
  const b = new PlantBuilder()
  const rng = new RNG('sunflower-stem-' + lod)
  const hero = lod === 'hero'
  const r0 = hero ? 0.034 : lod === 'field' ? 0.024 : 0.02
  const spine = (t) => {
    const bend = Math.pow(Math.max(0, (t - 0.72) / 0.28), 2)
    return [Math.sin(t * 5.3) * 0.012 * H * (1 - t), t * H, neck * bend]
  }
  addTube(b, {
    spine,
    radius: (t) => r0 * (1 - 0.45 * t),
    segments: hero ? 14 : 6,
    radial: hero ? 7 : 4,
    color: (u, v) => mixColor([0.2, 0.33, 0.1], [0.36, 0.5, 0.16], u * 0.8 + 0.1 * Math.sin(v * 12)),
  })
  const leaves = lod === 'far' ? 2 : hero ? 8 : 5
  for (let i = 0; i < leaves; i++) {
    const t = 0.14 + (i / leaves) * 0.68 + rng.range(-0.03, 0.03)
    const at = spine(t)
    const size = (1 - t * 0.55) * (hero ? 0.44 : 0.32) * (H / 2)
    // leaf petiole
    const yaw = i * 2.4 + rng.range(-0.3, 0.3)
    addLeaf(b, {
      length: size,
      width: size * 0.82,
      nu: hero ? 9 : 4,
      nv: hero ? 6 : 2,
      at: [at[0], at[1], at[2]],
      yaw,
      pitch: 0.75,
      droop: 1.45,
      fold: 0.32,
      profile: pointedProfile(0.3, 0.75),
      base: [0.13, 0.33, 0.09],
      tip: [0.26, 0.5, 0.15],
      veins: 7,
    })
  }
  return b.build()
}
