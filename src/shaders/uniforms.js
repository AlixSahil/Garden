// Global uniforms shared (by reference) across every custom shader in the garden.
// The environment controller writes them once per frame; all materials see the change.
import * as THREE from 'three'

export const U = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  uPointer: { value: new THREE.Vector3(0, 0, -999) }, // xz = world point, y = strength
  uSunDir: { value: new THREE.Vector3(0.3, 0.4, 0.8).normalize() },
  uSunColor: { value: new THREE.Color(1, 0.85, 0.6) },
  uMoonDir: { value: new THREE.Vector3(-0.3, 0.3, -0.9).normalize() },
  uNight: { value: 0 }, // 0 day … 1 full night
  uDusk: { value: 0 }, // peaks around sunset
  uReveal: { value: 1 }, // awakening fade-in from black
  uBloomTime: { value: 999 }, // seconds since bloom wave started
  uBloomCenter: { value: new THREE.Vector2(-6, 15) },
  uSunYaw: { value: 0 },
  uFogColor: { value: new THREE.Color('#9fb6c9') },
  uFogDensity: { value: 0.0045 },
  uHorizonColor: { value: new THREE.Color('#f4c99a') },
  uZenithColor: { value: new THREE.Color('#4f86c6') },
}
