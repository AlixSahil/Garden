// Time-of-day model. A single scalar `tod` (0 afternoon → 1 night) is mapped through
// colour keyframes to sky, fog, light and glow parameters — so every transition is a
// continuous blend, never a swap.
import * as THREE from 'three'
import { SUN_AZIMUTH, MOON_AZIMUTH } from '../world/terrain'

const STOPS = [0, 0.3, 0.5, 0.62, 0.75, 0.88, 1]

const K = {
  zenith: ['#3170c4', '#3b67b2', '#4a4f92', '#383a7c', '#1c2258', '#0d1338', '#070b26'],
  horizon: ['#cde3f0', '#ffc78a', '#ff9f73', '#f2809a', '#7a5ca2', '#2d3068', '#1b2250'],
  sunGlow: ['#fff1d6', '#ffb75e', '#ff6a3a', '#ff4f6a', '#b05db8', '#3a3a7a', '#1a1d40'],
  cloudLit: ['#fffaf0', '#ffe2b0', '#ffb08a', '#ff8aa6', '#9a7ac0', '#40467e', '#3a4378'],
  cloudShade: ['#aab8cc', '#b6a6b6', '#8f6f9a', '#6c5590', '#3a3470', '#1a1d44', '#151a3a'],
  fog: ['#b8d0dd', '#e9be90', '#e7a08a', '#c3849c', '#5a4a86', '#232856', '#151b40'],
  sunColor: ['#fff4e0', '#ffc27a', '#ff8a4a', '#ff6a5a', '#6a5a9a', '#2c3a70', '#2a3a72'],
  hemiSky: ['#bcd6ff', '#ffd9b0', '#ffaf94', '#d995b5', '#7070c0', '#3c4a94', '#34448c'],
  hemiGround: ['#5b7a32', '#6a5a2a', '#5a3a2e', '#4a2e3a', '#2a2448', '#1a1e3c', '#161b38'],
}
const N = {
  sunIntensity: [3.1, 2.7, 1.5, 0.55, 0.12, 0.05, 0.0],
  sunElevation: [0.6, 0.24, 0.055, -0.025, -0.1, -0.2, -0.3],
  moonIntensity: [0, 0, 0, 0.05, 0.4, 0.75, 0.9],
  moonElevation: [-0.15, -0.1, -0.04, 0.02, 0.1, 0.16, 0.19],
  hemiIntensity: [1.15, 1.0, 0.85, 0.7, 0.6, 0.6, 0.6],
  fogDensity: [0.0032, 0.0036, 0.0044, 0.005, 0.0058, 0.0062, 0.0062],
  stars: [0, 0, 0, 0.05, 0.45, 0.9, 1],
  dusk: [0, 0.25, 0.85, 1, 0.65, 0.25, 0.05],
  night: [0, 0, 0.05, 0.22, 0.6, 0.88, 1],
  exposure: [1.0, 1.02, 1.05, 1.12, 1.3, 1.5, 1.62],
}

const cache = {}
for (const k in K) cache[k] = K[k].map((h) => new THREE.Color(h))

function seg(t) {
  t = Math.min(1, Math.max(0, t))
  let i = 0
  while (i < STOPS.length - 2 && t > STOPS[i + 1]) i++
  const f = (t - STOPS[i]) / (STOPS[i + 1] - STOPS[i])
  return [i, f * f * (3 - 2 * f)]
}
export function colorAt(key, t, out) {
  const [i, f] = seg(t)
  return out.copy(cache[key][i]).lerp(cache[key][i + 1], f)
}
export function numAt(key, t) {
  const [i, f] = seg(t)
  return N[key][i] + (N[key][i + 1] - N[key][i]) * f
}

const _az = new THREE.Vector3()
/** Direction toward the sun for a given tod. */
export function sunDirection(tod, out) {
  const el = numAt('sunElevation', tod)
  _az.copy(SUN_AZIMUTH).applyAxisAngle(new THREE.Vector3(0, 1, 0), -tod * 0.25)
  return out.set(_az.x * Math.cos(el), Math.sin(el), _az.z * Math.cos(el)).normalize()
}
export function moonDirection(tod, out) {
  const el = numAt('moonElevation', tod)
  return out.set(MOON_AZIMUTH.x * Math.cos(el), Math.sin(el), MOON_AZIMUTH.z * Math.cos(el)).normalize()
}

export const TOD_PRESETS = { day: 0.13, sunset: 0.58, night: 0.97 }
