// The cinematographer. A shot list of keyframes (time, position, look-at, lens, focus)
// interpolated with time-aware cubic Hermite splines, so the camera keeps a continuous
// velocity through every keyframe — no snaps, no jerks, no random rotations.
import * as THREE from 'three'
import { heightAt, HERO_GROVE } from '../world/terrain'

// The flower that blooms out of the darkness in the opening shot.
const AWX = HERO_GROVE.x - 1.1
const AWZ = HERO_GROVE.z + 4.9
export const AWAKEN = {
  x: AWX,
  z: AWZ,
  y: heightAt(AWX, AWZ) - 0.02,
  height: 2.2, // local units; scaled by `scale`
  scale: 0.7,
  yaw: 0.1,
  tilt: 1.22,
}
const SUN_YAW = Math.atan2(0.42, 1)
const faceYaw = SUN_YAW + AWAKEN.yaw
export const AWAKEN_FACE = new THREE.Vector3(Math.sin(faceYaw), 0, Math.cos(faceYaw))
// approx head centre: stem top + neck + half a head forward
export const AWAKEN_HEAD = new THREE.Vector3(AWAKEN.x, AWAKEN.y + AWAKEN.height * AWAKEN.scale, AWAKEN.z).addScaledVector(
  AWAKEN_FACE,
  0.3 * (1 + (AWAKEN.height / 2.8 - 1) * 0.35) * AWAKEN.scale
)

// Hero sunflower used for the orbit and macro shots (layout hero index 0 / 2)
const g0 = { x: HERO_GROVE.x, z: HERO_GROVE.z, h: 3.15 }
const G = new THREE.Vector3(g0.x, heightAt(g0.x, g0.z) + g0.h + 0.1, g0.z)
const g2 = { x: HERO_GROVE.x - 1.3, z: HERO_GROVE.z + 0.9, h: 2.85 }
const G2 = new THREE.Vector3(g2.x, heightAt(g2.x, g2.z) + g2.h, g2.z).addScaledVector(new THREE.Vector3(Math.sin(SUN_YAW), 0, Math.cos(SUN_YAW)), 0.3)

const v = (x, y, z) => new THREE.Vector3(x, y, z)
const H = AWAKEN_HEAD
const F = AWAKEN_FACE
const side = new THREE.Vector3(F.z, 0, -F.x)

function orbit(center, radius, height, a0, a1, t0, t1, steps, look = center) {
  const keys = []
  for (let i = 0; i <= steps; i++) {
    const f = i / steps
    const a = a0 + (a1 - a0) * f
    keys.push({ t: t0 + (t1 - t0) * f, p: v(center.x + Math.sin(a) * radius, height, center.z + Math.cos(a) * radius), l: look.clone(), fov: 38 - f * 2, focus: radius, bokeh: 1.5 })
  }
  return keys
}

const faceA = Math.atan2(Math.sin(SUN_YAW), Math.cos(SUN_YAW))

// ── The shot list (seconds) ──────────────────────────────────────────────────
export const SHOTS = [
  // I · The Awakening — macro on a bud in darkness, then a crane up and away
  { t: 0, p: H.clone().addScaledVector(F, 1.25).addScaledVector(side, 0.18).add(v(0, -0.02, 0)), l: H.clone().add(v(0, -0.09, 0)), fov: 30, focus: 1.2, bokeh: 4 },
  { t: 2.6, p: H.clone().addScaledVector(F, 0.98).addScaledVector(side, 0.08).add(v(0, 0.04, 0)), l: H.clone(), fov: 30, focus: 0.95, bokeh: 4 },
  { t: 4.4, p: H.clone().addScaledVector(F, 1.15).addScaledVector(side, -0.1).add(v(0, 0.14, 0)), l: H.clone().add(v(0, 0.02, 0)), fov: 31, focus: 1.1, bokeh: 3.5 },
  { t: 6.0, p: H.clone().addScaledVector(F, 4.2).addScaledVector(side, -0.8).add(v(0, 2.4, 0)), l: H.clone().add(v(0, -0.2, 0)), fov: 36, focus: 4.5, bokeh: 1.2 },
  // II · The Golden Garden — aerial reveal and glide down into the valley
  { t: 7.6, p: v(10, 15, 36), l: v(1, 1.5, 4), fov: 44, focus: 30, bokeh: 0.2 },
  { t: 9.6, p: v(6.5, 5.2, 21), l: G.clone().add(v(0, -0.6, 0)), fov: 40, focus: 14, bokeh: 0.5 },
  ...orbit(G, 4.4, G.y + 0.35, faceA + 0.95, faceA - 0.45, 10.8, 12.6, 3, G),
  // III · The Blooming Moment — low through the beds as the bloom wave rolls out
  { t: 13.8, p: v(-4.4, 1.35, 19.6), l: v(-8.2, 0.5, 22.6), fov: 36, focus: 4.6, bokeh: 2.2 },
  { t: 15.2, p: v(-7.5, 0.82, 22.0), l: v(-8.3, 0.52, 24.2), fov: 32, focus: 2.2, bokeh: 3.4 },
  { t: 16.6, p: v(-10.8, 0.95, 16.0), l: v(-12.6, 0.6, 14.4), fov: 32, focus: 2.3, bokeh: 3.4 },
  { t: 18.2, p: G2.clone().addScaledVector(F, 1.5).add(v(-0.35, 0.05, 0)), l: G2.clone(), fov: 30, focus: 1.5, bokeh: 3.4 },
  // IV · The Magical Transformation — to the lake as the sun goes down
  { t: 19.8, p: v(10.5, 2.6, 6.5), l: v(26, 1.4, 14), fov: 40, focus: 15, bokeh: 1 },
  { t: 21.8, p: v(20.4, 1.6, 2.6), l: v(36, 2.2, 22), fov: 42, focus: 18, bokeh: 0.8 },
  { t: 23.6, p: v(23.4, 2.4, 4.4), l: v(38, 4.0, 24), fov: 43, focus: 20, bokeh: 0.6 },
  // V · The Grand Finale — rise and turn to the moon; fireflies write the message
  { t: 25.6, p: v(21, 5.2, 10.5), l: v(30, 4.0, -4), fov: 45, focus: 20, bokeh: 0.4 },
  { t: 27.6, p: v(13, 9.5, 30), l: v(4, 8.5, -20), fov: 48, focus: 25, bokeh: 0.2 },
  { t: 30.5, p: v(4.5, 13, 44), l: v(-4.5, 6.5, -40), fov: 50, focus: 34, bokeh: 0.1 },
  { t: 35, p: v(2.8, 15.8, 42), l: v(-5.5, 5.5, -40), fov: 50, focus: 34, bokeh: 0.1 },
]

export const DURATION = 35

// Where the fireflies write the message: above the garden, square to the final camera.
const FINAL_CAM = v(3.3, 15, 42)
export const MESSAGE = {
  anchor: v(-1.2, 12.9, 9),
  normal: FINAL_CAM.clone().sub(v(-1.2, 12.9, 9)).normalize(),
}

export const CHAPTERS = [
  { t: 0, title: 'The Awakening', numeral: 'I' },
  { t: 6.5, title: 'The Golden Garden', numeral: 'II' },
  { t: 12.8, title: 'The Blooming Moment', numeral: 'III' },
  { t: 18.8, title: 'The Magical Transformation', numeral: 'IV' },
  { t: 25.2, title: 'The Grand Finale', numeral: 'V' },
]

// ── Hermite evaluation with non-uniform keyframe times ──────────────────────
const tangents = (key) =>
  SHOTS.map((s, i) => {
    if (i === 0 || i === SHOTS.length - 1) return new THREE.Vector3()
    const a = SHOTS[i - 1]
    const b = SHOTS[i + 1]
    return b[key].clone().sub(a[key]).multiplyScalar(1 / (b.t - a.t))
  })
const TP = tangents('p')
const TL = tangents('l')

function hermite(out, p0, m0, p1, m1, h, s) {
  const s2 = s * s
  const s3 = s2 * s
  const h00 = 2 * s3 - 3 * s2 + 1
  const h10 = s3 - 2 * s2 + s
  const h01 = -2 * s3 + 3 * s2
  const h11 = s3 - s2
  return out
    .copy(p0)
    .multiplyScalar(h00)
    .addScaledVector(m0, h10 * h)
    .addScaledVector(p1, h01)
    .addScaledVector(m1, h11 * h)
}
const smooth = (a, b, s) => a + (b - a) * (s * s * (3 - 2 * s))

export function evaluateShot(t, out) {
  t = Math.min(DURATION, Math.max(0, t))
  let i = 0
  while (i < SHOTS.length - 2 && t > SHOTS[i + 1].t) i++
  const a = SHOTS[i]
  const b = SHOTS[i + 1]
  const h = b.t - a.t
  const s = Math.min(1, Math.max(0, (t - a.t) / h))
  hermite(out.position, a.p, TP[i], b.p, TP[i + 1], h, s)
  hermite(out.look, a.l, TL[i], b.l, TL[i + 1], h, s)
  out.fov = smooth(a.fov, b.fov, s)
  out.focus = smooth(a.focus, b.focus, s)
  out.bokeh = smooth(a.bokeh, b.bokeh, s)
  return out
}
