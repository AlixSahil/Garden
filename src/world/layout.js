// Seeded, clustered placement of every plant in the garden. No grids: clusters with
// Gaussian falloff, noise-driven meadow density, organic rows with drift and gaps.
import { RNG } from '../utils/random'
import { createNoise2D, smoothstep } from '../utils/noise'
import { heightAt, canGrow, lakeDist, pathDist, HERO_GROVE, SUNFLOWER_FIELD } from './terrain'

const nA = createNoise2D(77)
const nB = createNoise2D(91)

function clusterPoints(rng, cx, cz, radius, n, opts = {}) {
  const out = []
  let guard = 0
  while (out.length < n && guard++ < n * 20) {
    const a = rng.random() * Math.PI * 2
    const r = Math.abs(rng.gauss(0, radius * 0.5))
    if (r > radius * 1.3) continue
    const x = cx + Math.cos(a) * r * (opts.sx || 1)
    const z = cz + Math.sin(a) * r * (opts.sz || 1)
    if (!canGrow(x, z, opts.pathMargin, opts.lakeMargin)) continue
    out.push([x, z])
  }
  return out
}

function meadowPoints(rng, n, { radius = 55, noise = nA, threshold = 0.0, cx = 0, cz = -2, avoidField = true }) {
  const out = []
  let guard = 0
  while (out.length < n && guard++ < n * 40) {
    const x = cx + rng.range(-radius, radius)
    const z = cz + rng.range(-radius, radius)
    if (x * x + (z - cz) * (z - cz) > radius * radius) continue
    const d = noise(x / 16, z / 16) * 0.7 + noise(x / 5, z / 5) * 0.3
    if (d < threshold + rng.range(-0.25, 0.25)) continue
    if (avoidField && inField(x, z, 2)) continue
    if (!canGrow(x, z)) continue
    out.push([x, z])
  }
  return out
}

export function inField(x, z, margin = 0) {
  const f = SUNFLOWER_FIELD
  return x > f.x0 - margin && x < f.x1 + margin && z > f.z0 - margin && z < f.z1 + margin
}

function toInstances(rng, pts, o) {
  return pts.map(([x, z]) => ({
    x,
    y: heightAt(x, z) - 0.01,
    z,
    scale: rng.range(o.scale[0], o.scale[1]),
    height: rng.range(o.height[0], o.height[1]),
    yaw: rng.range(0, Math.PI * 2),
    tilt: rng.range(o.tilt[0], o.tilt[1]),
    bud: rng.chance(o.budChance ?? 0.3) ? 1 : 0,
    jitter: rng.range(0, 1.6),
    rand: rng.random(),
    tint: o.tints ? rng.weighted(o.tints) : [1, 1, 1],
  }))
}

const TULIP_TINTS = [
  [0.86, 0.06, 0.09], [1.0, 0.72, 0.08], [0.98, 0.42, 0.62], [0.52, 0.18, 0.62], [1.0, 0.38, 0.06], [1, 0.96, 0.92],
]

export const FULLNESS = 1.75

export function buildLayout(density = 1) {
  const rng = new RNG('everbloom-layout')
  // FULLNESS scales every bed and meadow at once — the garden should feel abundant
  const N = (n) => Math.max(4, Math.round(n * density * FULLNESS))
  const L = {}

  // Roses — a walled-garden feeling of clustered beds
  L.rose = toInstances(rng, [
    ...clusterPoints(rng, -13, 14, 6.5, N(230)),
    ...clusterPoints(rng, -20, 3, 4, N(70)),
    ...clusterPoints(rng, 8.5, 1, 2.8, N(45)),
    ...clusterPoints(rng, 21, 24, 3.2, N(50)),
  ], {
    scale: [0.9, 1.25], height: [0.5, 0.78], tilt: [0.05, 0.45], budChance: 0.35,
    tints: [[[0.82, 0.04, 0.12], 4], [[0.98, 0.45, 0.6], 3], [[1, 0.6, 0.48], 2], [[1, 0.93, 0.85], 1.5], [[0.6, 0.05, 0.25], 1]],
  })

  L.peony = toInstances(rng, [
    ...clusterPoints(rng, -8, 25, 5, N(130)),
    ...clusterPoints(rng, -17, 23, 3.5, N(60)),
    ...clusterPoints(rng, 7, 13, 2.6, N(45)),
  ], {
    scale: [0.85, 1.2], height: [0.42, 0.66], tilt: [0.05, 0.4], budChance: 0.45,
    tints: [[[1, 0.62, 0.74], 4], [[1, 0.9, 0.92], 2], [[0.9, 0.3, 0.55], 2], [[1, 0.72, 0.62], 1]],
  })

  // Tulips — flowing colour bands that follow the land rather than a grid
  {
    const pts = clusterPoints(rng, 12, 23, 8.5, N(760), { sx: 1.25, sz: 0.75 })
    L.tulip = pts.map(([x, z]) => {
      const band = Math.floor((x * 0.7 + z * 0.7 + nB(x / 9, z / 9) * 3.2) / 2.1)
      const tint = TULIP_TINTS[((band % TULIP_TINTS.length) + TULIP_TINTS.length) % TULIP_TINTS.length]
      return {
        x, y: heightAt(x, z) - 0.01, z,
        scale: rng.range(0.95, 1.25), height: rng.range(0.34, 0.5), yaw: rng.range(0, 6.28), tilt: rng.range(0, 0.18),
        bud: rng.chance(0.4) ? 1 : 0, jitter: rng.range(0, 1.6), rand: rng.random(), tint,
      }
    })
  }

  // Lavender — gently curving rows on the eastern slope
  {
    const pts = []
    for (let row = 0; row < 14; row++) {
      for (let i = 0; i < 36; i++) {
        if (rng.chance(1 - density * 0.95)) continue
        const t = i / 35
        const x = 13 + t * 22 + rng.range(-0.2, 0.2)
        const z = -6 - row * 1.25 - Math.sin(t * 2.4) * 2.2 + rng.range(-0.15, 0.15)
        if (!canGrow(x, z)) continue
        pts.push([x, z])
      }
    }
    L.lavender = toInstances(rng, pts, { scale: [0.9, 1.35], height: [0.62, 0.62], tilt: [0, 0], budChance: 0 })
  }

  // Marigolds line the path like lanterns
  {
    const pts = []
    let guard = 0
    while (pts.length < N(320) && guard++ < 40000) {
      const x = rng.range(-14, 10)
      const z = rng.range(-16, 58)
      const d = pathDist(x, z)
      if (d < 1.55 || d > 2.6) continue
      if (lakeDist(x, z) < 1.2 || inField(x, z, 1)) continue
      if (nB(x / 7, z / 7) < -0.25) continue
      pts.push([x, z])
    }
    L.marigold = toInstances(rng, pts, { scale: [0.9, 1.3], height: [0.24, 0.36], tilt: [0.05, 0.3], budChance: 0.2, tints: [[[1, 1, 1], 3], [[1, 1.15, 1.6], 1]] })
  }

  L.daisy = toInstances(rng, meadowPoints(rng, N(1700), { radius: 58, noise: nA, threshold: 0.05 }), {
    scale: [0.85, 1.25], height: [0.24, 0.4], tilt: [0, 0.45], budChance: 0.25,
  })
  L.anemone = toInstances(rng, meadowPoints(rng, N(1300), { radius: 54, noise: nB, threshold: 0.1 }), {
    scale: [0.85, 1.3], height: [0.18, 0.32], tilt: [0, 0.5], budChance: 0.25,
  })
  {
    const pts = []
    const centres = [[-24, 12], [2, 30], [17, 6], [-10, -6], [26, -26], [-26, -10], [14, 40], [-6, 42]]
    for (const [cx, cz] of centres) pts.push(...clusterPoints(rng, cx, cz, rng.range(3, 5), N(70)))
    L.cosmos = toInstances(rng, pts, {
      scale: [0.9, 1.25], height: [0.55, 0.9], tilt: [0.1, 0.5], budChance: 0.3,
      tints: [[[0.98, 0.42, 0.7], 4], [[1, 0.7, 0.85], 2], [[0.85, 0.2, 0.55], 2], [[1, 0.97, 0.97], 1]],
    })
  }

  // ── Meadow wildflowers: poppies and cornflowers drift together in noise-shaped swathes ──
  L.poppy = toInstances(rng, meadowPoints(rng, N(900), { radius: 56, noise: (x, z) => nB(x + 40, z - 17), threshold: 0.22 }), {
    scale: [0.85, 1.25], height: [0.38, 0.62], tilt: [0.05, 0.55], budChance: 0.25,
    tints: [[[0.95, 0.07, 0.04], 6], [[1, 0.42, 0.06], 2], [[1, 0.52, 0.48], 1.4], [[1, 0.97, 0.94], 0.8], [[0.72, 0.03, 0.12], 1]],
  })
  L.cornflower = toInstances(rng, meadowPoints(rng, N(800), { radius: 56, noise: (x, z) => nB(x + 40, z - 17) * 0.6 + nA(x - 9, z + 31) * 0.4, threshold: 0.18 }), {
    scale: [0.9, 1.25], height: [0.36, 0.56], tilt: [0.05, 0.5], budChance: 0.25,
    tints: [[[0.2, 0.38, 1.0], 6], [[0.5, 0.3, 0.88], 1.2], [[1, 0.55, 0.74], 1], [[0.98, 0.98, 1], 0.6]],
  })

  // Irises stand along the lake shore
  {
    const pts = []
    let guard = 0
    while (pts.length < N(240) && guard++ < 60000) {
      const a = rng.random() * Math.PI * 2
      const x = 31 + Math.cos(a) * rng.range(12, 26)
      const z = 13 + Math.sin(a) * rng.range(8, 18)
      const ld = lakeDist(x, z)
      if (ld < 1.12 || ld > 1.55 + rng.random() * 0.3) continue
      if (nA(x / 6, z / 6) < -0.2) continue
      if (!canGrow(x, z, undefined, 1.1)) continue
      pts.push([x, z])
    }
    L.iris = toInstances(rng, pts, {
      scale: [0.9, 1.25], height: [0.55, 0.78], tilt: [0.02, 0.25], budChance: 0.3,
      tints: [[[0.45, 0.3, 0.95], 5], [[0.28, 0.16, 0.7], 2], [[0.82, 0.72, 1], 1.5], [[1, 1, 1], 0.7], [[1, 0.8, 0.3], 0.6]],
    })
  }

  // Dahlia beds frame the path near the grove
  {
    const pts = []
    for (const [cx, cz] of [[-4.5, 17], [9.5, 6.5], [-15, 7.5], [4, 34], [-9, 41]]) pts.push(...clusterPoints(rng, cx, cz, rng.range(1.8, 2.6), N(36)))
    L.dahlia = toInstances(rng, pts, {
      scale: [0.9, 1.25], height: [0.6, 0.9], tilt: [0.15, 0.6], budChance: 0.3,
      tints: [[[0.95, 0.2, 0.55], 3], [[1, 0.45, 0.32], 2], [[0.55, 0.04, 0.16], 1.5], [[1, 0.9, 0.38], 1.5], [[1, 0.76, 0.82], 1.5]],
    })
  }

  // Foxgloves and bluebells gather at the woodland edges
  {
    const fox = []
    for (const [cx, cz] of [[-27, 20], [-21, 31], [23, 33], [-29, -3], [-31, 9], [18, -27]]) fox.push(...clusterPoints(rng, cx, cz, rng.range(2.4, 3.6), N(26)))
    L.foxglove = toInstances(rng, fox, {
      scale: [0.85, 1.25], height: [0.9, 1.35], tilt: [0, 0], budChance: 0,
      tints: [[[0.92, 0.45, 0.74], 4], [[0.74, 0.44, 0.88], 2], [[1, 0.96, 0.94], 1.4], [[1, 0.74, 0.62], 1]],
    })
    const blue = []
    for (const [cx, cz] of [[-24, 26], [-30, 14], [-25, -6], [26, 38], [-16, 34], [21, -24], [-2, 47]]) blue.push(...clusterPoints(rng, cx, cz, rng.range(3, 5), N(52)))
    L.bluebell = toInstances(rng, blue, {
      scale: [0.85, 1.3], height: [0.28, 0.4], tilt: [0, 0], budChance: 0,
      tints: [[[0.32, 0.4, 1.0], 6], [[0.55, 0.36, 0.95], 1.4], [[1, 1, 1], 0.7], [[1, 0.7, 0.85], 0.6]],
    })
  }

  // Forget-me-nots soften the path edges and the lake bank
  {
    const pts = []
    let guard = 0
    while (pts.length < N(300) && guard++ < 60000) {
      const x = rng.range(-16, 44)
      const z = rng.range(-16, 58)
      const d = pathDist(x, z)
      const ld = lakeDist(x, z)
      const nearPath = d > 1.5 && d < 3.4 && x < 12
      const nearLake = ld > 1.1 && ld < 1.4
      if (!nearPath && !nearLake) continue
      if (inField(x, z, 1)) continue
      if (nA(x / 5 + 3, z / 5) < -0.1) continue
      if (!canGrow(x, z, 1.5)) continue
      pts.push([x, z])
    }
    L.forgetMeNot = toInstances(rng, pts, {
      scale: [1.1, 1.6], height: [0.18, 0.26], tilt: [0, 0], budChance: 0,
      tints: [[[0.42, 0.66, 1.0], 6], [[1, 0.74, 0.86], 1], [[0.98, 0.98, 1], 0.6]],
    })
  }

  // ── Sunflowers ──
  // Hero giants near the camera
  const heroSpots = [
    [0, 0, 3.15], [1.4, -0.8, 2.7], [-1.3, 0.9, 2.85], [0.4, 1.7, 2.45], [2.6, 0.9, 3.3],
    [-2.3, -1.1, 2.35], [1.9, 2.6, 2.6], [-0.4, -2.1, 2.9], [3.5, -1.4, 2.2], [-2.9, 2.3, 2.5],
  ]
  L.sunflowerHero = heroSpots.map(([dx, dz, h], i) => {
    const x = HERO_GROVE.x + dx
    const z = HERO_GROVE.z + dz
    return {
      x, y: heightAt(x, z) - 0.02, z, scale: 1, height: h, yaw: rng.range(-0.22, 0.22), tilt: rng.range(1.15, 1.38),
      bud: i === 4 || i === 8 ? 1 : 0, jitter: rng.range(0, 1.2), rand: rng.random(), tint: [1, rng.range(0.94, 1.04), 1],
    }
  })

  // The great field — loose rows that drift with the land, thinning at the edges
  {
    const f = SUNFLOWER_FIELD
    const pts = []
    const spacing = 0.88 / Math.sqrt(density)
    for (let z = f.z0; z < f.z1; z += spacing * 1.15) {
      for (let x = f.x0; x < f.x1; x += spacing) {
        const jx = x + rng.range(-0.38, 0.38) * spacing + Math.sin(z * 0.15) * 1.2
        const jz = z + rng.range(-0.3, 0.3) * spacing
        const edge = Math.min(jx - f.x0, f.x1 - jx, jz - f.z0, f.z1 - jz)
        if (edge < rng.range(0, 6)) continue
        if (nA(jx / 12, jz / 12) < -0.55) continue
        if (!canGrow(jx, jz, 1.6)) continue
        pts.push([jx, jz])
      }
    }
    L.sunflowerField = pts.map(([x, z]) => {
      const bud = rng.chance(0.12) ? 2 : rng.chance(0.25) ? 1 : 0
      return {
        x, y: heightAt(x, z) - 0.02, z, scale: rng.range(0.9, 1.15), height: rng.range(1.55, 2.25) * (bud === 2 ? 0.72 : 1),
        yaw: rng.range(-0.3, 0.3), tilt: rng.range(1.1, 1.45), bud, jitter: rng.range(0, 2.2), rand: rng.random(), tint: [1, rng.range(0.92, 1.06), 1],
      }
    })
  }

  // Wild sunflowers & buds scattered through the meadow
  {
    const pts = []
    const centres = [[-6, 3], [-18, 18], [6, 30], [-3, -10], [18, -2], [-24, -4], [10, -14], [-12, 36]]
    for (const [cx, cz] of centres) pts.push(...clusterPoints(rng, cx, cz, rng.range(2, 3.5), N(18)))
    L.sunflowerWild = pts.map(([x, z]) => {
      const bud = rng.chance(0.3) ? 2 : rng.chance(0.25) ? 1 : 0
      return {
        x, y: heightAt(x, z) - 0.02, z, scale: rng.range(0.5, 0.66), height: rng.range(1.5, 2.1) * (bud === 2 ? 0.75 : 1),
        yaw: rng.range(-0.4, 0.4), tilt: rng.range(1.0, 1.45), bud, jitter: rng.range(0, 1.5), rand: rng.random(), tint: [1, 1, 1],
      }
    })
  }
  return L
}

export { smoothstep }
