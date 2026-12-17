import * as THREE from 'three'

// Sky-specific uniforms, written by the environment controller.
export const SKY = {
  uZenithColor: { value: new THREE.Color('#3f7cc4') },
  uHorizonColor: { value: new THREE.Color('#f3d2a2') },
  uSunGlow: { value: new THREE.Color('#ffb45c') },
  uCloudLit: { value: new THREE.Color('#fff0d8') },
  uCloudShade: { value: new THREE.Color('#a8b4c8') },
  uStars: { value: 0 },
  uMoon: { value: 0 },
  uSunDisk: { value: 12 },
  uSkyTime: { value: 0 },
}
