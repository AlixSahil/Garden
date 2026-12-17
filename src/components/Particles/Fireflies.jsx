import { useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { U } from '../../shaders/uniforms'
import { RNG } from '../../utils/random'
import { live } from '../../store/gardenStore'
import { heightAt } from '../../world/terrain'
import { sampleMessage } from './messageShape'
import { MESSAGE } from '../../animation/cameraDirector'

const TRAIL = 4

/**
 * Fireflies drift low over the garden with blinking glows and short light trails.
 * In the finale they rise and gather into "FOR YOU" framed by a glowing heart.
 */
export default function Fireflies({ count = 1200 }) {
  const { geometry, materials, uniforms } = useMemo(() => {
    const rng = new RNG('fireflies')
    const msg = sampleMessage({ textPoints: Math.round(count * 0.52), heartPoints: Math.round(count * 0.3), width: 15 })
    const nrm = MESSAGE.normal.clone().normalize()
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nrm).normalize()
    const up = new THREE.Vector3().crossVectors(nrm, right).normalize()
    const home = new Float32Array(count * 3)
    const target = new Float32Array(count * 4)
    const seed = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      // homes cluster over the flower beds, near the ground
      const x = rng.gauss(-1, 16)
      const z = rng.gauss(12, 22)
      home.set([x, heightAt(x, z) + rng.range(0.3, 2.6), z], i * 3)
      let tp
      let kind = 0
      if (i < msg.points.length) {
        const p = msg.points[i]
        tp = MESSAGE.anchor.clone().addScaledVector(right, p.x).addScaledVector(up, p.y).addScaledVector(nrm, p.z)
        kind = i < msg.textCount ? 1 : 2
      } else {
        // the rest form a soft swirling halo around the heart
        const a = rng.random() * Math.PI * 2
        const r = rng.range(9, 15)
        tp = MESSAGE.anchor.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r * 0.8).addScaledVector(nrm, rng.range(-3, 3))
      }
      target.set([tp.x, tp.y, tp.z, kind], i * 4)
      seed.set([rng.random(), rng.random(), rng.random(), rng.random()], i * 4)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(home, 3))
    g.setAttribute('aTarget', new THREE.BufferAttribute(target, 4))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5)
    const uniforms = {
      uTime: U.uTime,
      uAmount: { value: 0 },
      uGather: { value: 0 },
      uPixel: { value: 1 },
      uTrail: { value: 0 },
      uAlpha: { value: 1 },
    }
    const vertexShader = /* glsl */ `
      uniform float uTime, uAmount, uGather, uPixel, uTrail;
      attribute vec4 aTarget; attribute vec4 aSeed;
      varying float vA; varying vec3 vC;
      vec3 wander(vec3 h, float t) {
        return h + vec3(sin(t * 0.31 + aSeed.x * 40.0) * 2.2 + sin(t * 0.83 + aSeed.y * 9.0) * 0.6,
                        sin(t * 0.52 + aSeed.z * 30.0) * 0.55,
                        cos(t * 0.27 + aSeed.y * 50.0) * 2.2 + cos(t * 0.71 + aSeed.x * 7.0) * 0.6);
      }
      void main() {
        float t = uTime - uTrail * 0.07;
        vec3 w = wander(position, t);
        // staggered gather: each firefly leaves on its own beat
        float delay = aSeed.w * 0.55;
        float g = clamp((uGather - delay) / 0.45, 0.0, 1.0);
        g = g * g * (3.0 - 2.0 * g);
        vec3 tgt = aTarget.xyz + vec3(sin(t * 1.3 + aSeed.x * 20.0), cos(t * 1.1 + aSeed.y * 20.0), sin(t * 0.9 + aSeed.z * 20.0)) * (aTarget.w > 0.5 ? 0.06 : 0.9);
        // arc upward along the way
        vec3 mid = mix(w, tgt, 0.5) + vec3(0.0, 4.0, 0.0);
        vec3 p = mix(mix(w, mid, g), mix(mid, tgt, g), g);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        float blink = pow(0.5 + 0.5 * sin(t * (1.4 + aSeed.y * 2.2) + aSeed.x * 60.0), 3.0);
        float steady = 0.75 + 0.25 * sin(t * 2.5 + aSeed.z * 30.0);
        float vis = step(aSeed.x, uAmount);
        float b = mix(0.15 + blink * 0.85, steady * (aTarget.w > 0.5 ? 1.6 : 0.55), g);
        vA = b * vis * (1.0 - uTrail / ${TRAIL}.0) ;
        vC = mix(vec3(0.75, 1.0, 0.35), aTarget.w > 1.5 ? vec3(1.0, 0.45, 0.55) : vec3(1.0, 0.82, 0.42), g);
        float size = (aTarget.w > 0.5 ? 1.0 : 0.8) * mix(0.16, aTarget.w > 0.5 && aTarget.w < 1.5 ? 0.26 : 0.22, g) * (1.0 - uTrail * 0.18);
        gl_PointSize = clamp(size * uPixel * 520.0 / d, 1.0, 64.0);
      }`
    const fragmentShader = /* glsl */ `
      uniform float uAlpha;
      varying float vA; varying vec3 vC;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float core = smoothstep(0.16, 0.0, r);
        float halo = smoothstep(0.5, 0.0, r);
        vec3 c = vC * (core * 3.2 + halo * halo * 0.9) * vA * uAlpha;
        gl_FragColor = vec4(c, 1.0);
      }`
    const materials = []
    for (let k = 0; k < TRAIL; k++) {
      materials.push(
        new THREE.ShaderMaterial({
          uniforms: { ...uniforms, uTrail: { value: k }, uAlpha: { value: k === 0 ? 1 : 0.35 } },
          vertexShader,
          fragmentShader,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      )
    }
    return { geometry: g, materials, uniforms }
  }, [count])

  useEffect(() => () => (geometry.dispose(), materials.forEach((m) => m.dispose())), [geometry, materials])

  useFrame((state, dt) => {
    const night = U.uNight.value
    // fireflies appear with the dusk (or on cue in the cinematic)
    const want = Math.max(live.fireflies, THREE.MathUtils.smoothstep(night, 0.3, 0.75))
    uniforms.uAmount.value = THREE.MathUtils.damp(uniforms.uAmount.value, want, 1.2, dt)
    uniforms.uGather.value = live.gather * 1.0
    const px = state.gl.getPixelRatio()
    for (const m of materials) {
      m.uniforms.uAmount.value = uniforms.uAmount.value
      m.uniforms.uGather.value = live.gather
      m.uniforms.uPixel.value = px
    }
  })

  return (
    <group>
      {materials.map((m, i) => (
        <points key={i} geometry={geometry} material={m} frustumCulled={false} renderOrder={5} />
      ))}
    </group>
  )
}
