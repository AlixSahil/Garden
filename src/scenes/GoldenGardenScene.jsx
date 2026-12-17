// SCENE II — THE GOLDEN GARDEN (6.5–12.8s)
// The aerial reveal: golden-hour light pours across the valley in visible shafts,
// the camera glides down and orbits a giant sunflower.
import { useMemo } from 'react'
import * as THREE from 'three'
import { live } from '../store/gardenStore'
import { U } from '../shaders/uniforms'
import { RNG } from '../utils/random'
import { heightAt } from '../world/terrain'
import noiseGLSL from '../shaders/noise.glsl?raw'
import { emit } from '../animation/events'

export function goldenGardenTimeline(tl) {
  tl.to(live, { tod: 0.31, duration: 6, ease: 'sine.inOut' }, 6)
  tl.call(() => emit('cue', 'glide'), null, 7.4)
}

/**
 * Volumetric-looking light shafts: camera-facing ribbons aligned to the sun direction,
 * with drifting dust-noise and soft ends. Cheap, art-directable, visible from any angle.
 */
export function LightShafts({ count = 16 }) {
  const mesh = useMemo(() => {
    const rng = new RNG('shafts')
    const geo = new THREE.PlaneGeometry(1, 1, 1, 8)
    const data = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const x = rng.range(-26, 26)
      const z = rng.range(-14, 34)
      data.set([x, heightAt(x, z), z, rng.random()], i * 4)
    }
    geo.setAttribute('aShaft', new THREE.InstancedBufferAttribute(data, 4))
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uNight: U.uNight, uReveal: U.uReveal },
      vertexShader: /* glsl */ `
        uniform vec3 uSunDir; attribute vec4 aShaft; varying vec2 vUv; varying float vR; varying float vFace;
        void main() {
          vec3 axis = normalize(uSunDir);
          float len = 26.0 + aShaft.w * 14.0;
          float w = 1.4 + aShaft.w * 2.6;
          vec3 base = aShaft.xyz;
          vec3 c = base + axis * len * 0.5;
          vec3 toCam = normalize(cameraPosition - c);
          vec3 right = normalize(cross(axis, toCam));
          vec3 p = c + axis * position.y * len + right * position.x * w;
          vUv = uv; vR = aShaft.w;
          vFace = abs(dot(toCam, axis));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${noiseGLSL}
        uniform float uTime, uNight, uReveal; uniform vec3 uSunColor;
        varying vec2 vUv; varying float vR; varying float vFace;
        void main() {
          float across = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
          float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
          float streak = 0.55 + 0.45 * vnoise(vec2(vUv.x * 6.0 + vR * 10.0, vUv.y * 2.0 - uTime * 0.05));
          float a = across * across * along * streak * (1.0 - vFace * 0.7);
          float day = (1.0 - uNight) * uReveal;
          gl_FragColor = vec4(uSunColor * vec3(1.0, 0.86, 0.6) * a * 0.075 * day, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
    const m = new THREE.InstancedMesh(geo, mat, count)
    m.frustumCulled = false
    m.renderOrder = 4
    return m
  }, [count])
  return <primitive object={mesh} />
}
