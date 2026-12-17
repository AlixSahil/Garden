import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { U } from '../../shaders/uniforms'
import { RNG } from '../../utils/random'

/** Distant flocks gliding in V formations across the evening sky. */
export default function Birds({ flocks = 3 }) {
  const { mesh, birds } = useMemo(() => {
    const rng = new RNG('birds')
    const g = new THREE.BufferGeometry()
    // body point + two wing tips (left/right), aSide marks the flapping tips
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.35, -1, 0, -0.2, 0, 0, -0.3, 1, 0, -0.2, 0, 0, 0.35, 0, 0, -0.3], 3))
    g.setAttribute('aSide', new THREE.Float32BufferAttribute([0, -1, 0, 1, 0, 0], 1))
    const birds = []
    for (let f = 0; f < flocks; f++) {
      const n = rng.int(5, 9)
      const flock = { r: rng.range(120, 220), h: rng.range(38, 75), speed: rng.range(0.025, 0.04) * rng.sign(), phase: rng.random() * 6.28 }
      for (let i = 0; i < n; i++) {
        const row = Math.ceil(i / 2)
        const sideSign = i % 2 ? 1 : -1
        birds.push({ flock, off: new THREE.Vector3(sideSign * row * 2.2, rng.range(-0.4, 0.4), -row * 2.4), seed: rng.random() * 10 })
      }
    }
    const seeds = new Float32Array(birds.length)
    birds.forEach((b, i) => (seeds[i] = b.seed))
    g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seeds, 1))
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uFogColor: U.uFogColor, uNight: U.uNight, uReveal: U.uReveal },
      vertexShader: /* glsl */ `
        uniform float uTime; attribute float aSide; attribute float iSeed;
        void main() {
          vec3 p = position;
          p.y += abs(aSide) * sin(uTime * 6.0 + iSeed * 5.0) * 0.55;
          gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uFogColor; uniform float uNight, uReveal;
        void main() {
          vec3 c = mix(vec3(0.05, 0.05, 0.07), uFogColor, 0.35);
          gl_FragColor = vec4(c * uReveal, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.InstancedMesh(g, mat, birds.length)
    mesh.frustumCulled = false
    return { mesh, birds }
  }, [flocks])

  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), o: new THREE.Vector3(), y: new THREE.Vector3(0, 1, 0) }), [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const vis = Math.max(0, 1 - U.uNight.value * 1.8) * 1.4
    birds.forEach((b, i) => {
      const F = b.flock
      const a = F.phase + t * F.speed
      const heading = a + (F.speed > 0 ? Math.PI / 2 : -Math.PI / 2)
      tmp.q.setFromAxisAngle(tmp.y, heading)
      tmp.o.copy(b.off).applyQuaternion(tmp.q)
      tmp.p.set(Math.cos(a) * F.r, F.h + Math.sin(t * 0.3 + b.seed) * 0.5, Math.sin(a) * F.r - 20).add(tmp.o)
      tmp.s.setScalar(vis)
      tmp.m.compose(tmp.p, tmp.q, tmp.s)
      mesh.setMatrixAt(i, tmp.m)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}
