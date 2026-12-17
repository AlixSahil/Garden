// SCENE I — THE AWAKENING (0–6.5s)
// Darkness. One golden mote. Others spiral in. A sunflower bud swells and opens,
// light floods the valley, and the camera cranes up and away.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { live } from '../store/gardenStore'
import { AWAKEN, AWAKEN_HEAD, AWAKEN_FACE } from '../animation/cameraDirector'
import PlantSpecies from '../components/Flowers/PlantSpecies'
import { buildSunflowerHead, buildSunflowerStem } from '../components/Sunflowers/sunflowerGeometry'
import { U } from '../shaders/uniforms'
import { RNG } from '../utils/random'
import { emit } from '../animation/events'

export function awakeningTimeline(tl) {
  tl.to(live, { awakenGather: 1, duration: 2.8, ease: 'sine.inOut' }, 0.35)
  tl.to(live, { awakenGrow: 1, duration: 2.6, ease: 'power1.out' }, 0.8)
  tl.to(live, { awakenOpen: 1, duration: 1.9, ease: 'power2.inOut' }, 2.9)
  tl.to(live, { reveal: 1, duration: 3.8, ease: 'sine.inOut' }, 3.4)
  tl.to(live, { awakenFade: 1, duration: 3, ease: 'sine.in' }, 4.3)
  tl.call(() => emit('cue', 'firstLight'), null, 0.35)
  tl.call(() => emit('cue', 'bloom'), null, 3.0)
  tl.call(() => emit('cue', 'reveal'), null, 3.6)
}

const SPEC = {
  key: 'awakening',
  info: 'sunflower',
  stemRef: 2.8,
  neck: 0.3,
  flex: 0.2,
  sunTrack: true,
  translucency: 0.9,
  glow: '#ffa53d',
  glowStrength: 1.6,
  castShadow: true,
  pickRadius: 0.35,
  sunYaw: Math.atan2(0.42, 1),
}

/** The single flower that blooms out of the dark, plus its gathering motes. */
export default function AwakeningScene({ quality }) {
  const spec = useMemo(
    () => ({ ...SPEC, head: () => buildSunflowerHead('hero', 0.25, quality.heroSeeds), stem: () => buildSunflowerStem('hero', 2.8, 0.3) }),
    [quality.heroSeeds]
  )
  const items = useMemo(
    () => [{ x: AWAKEN.x, y: AWAKEN.y, z: AWAKEN.z, scale: AWAKEN.scale, height: AWAKEN.height, yaw: AWAKEN.yaw, tilt: AWAKEN.tilt, bud: 0, jitter: 0, rand: 0.9, tint: [1, 1, 1] }],
    []
  )
  const group = useRef()
  const light = useRef()

  useFrame(() => {
    // the PlantSpecies materials expose uOpen / uGrow; drive them from the timeline
    group.current?.traverse((o) => {
      if (o.isInstancedMesh && o.material.userData) {
        const u = o.material.userData.plantUniforms
        if (u) {
          u.uOpen.value = live.awakenOpen
          u.uGrow.value = live.awakenGrow
        }
      }
    })
    if (light.current) {
      const glow = live.awakenGather * (1 - live.reveal * 0.85)
      light.current.intensity = glow * 1.4
    }
  })

  return (
    <group>
      <group ref={group}>
        <PlantSpecies spec={spec} items={items} shadows={quality.shadows} />
      </group>
      <pointLight ref={light} position={AWAKEN_HEAD.clone().addScaledVector(AWAKEN_FACE, 0.45).toArray()} color="#ffbe6a" intensity={0} distance={3} decay={2} />
      <Motes />
    </group>
  )
}

function Motes({ count = 260 }) {
  const { geometry, material } = useMemo(() => {
    const rng = new RNG('motes')
    const dir = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(rng.gauss(), rng.gauss() * 0.6, rng.gauss()).normalize()
      dir.set([v.x, v.y, v.z, i === 0 ? 0 : 0.05 + rng.random() * 0.75], i * 4)
    }
    const seed = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) seed.set([rng.random(), rng.range(0.9, 3.4)], i * 2)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('aDir', new THREE.BufferAttribute(dir, 4))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4)
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.uTime,
        uGather: { value: 0 },
        uFade: { value: 0 },
        uCenter: { value: AWAKEN_HEAD.clone().addScaledVector(AWAKEN_FACE, 0.08) },
        uPixel: { value: 1 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uGather, uFade, uPixel; uniform vec3 uCenter;
        attribute vec4 aDir; attribute vec2 aSeed;
        varying float vA;
        void main() {
          float delay = aDir.w;
          float g = clamp((uGather - delay) / 0.35, 0.0, 1.0);
          float appear = smoothstep(delay - 0.02, delay + 0.08, uGather);
          float r = aSeed.y * pow(1.0 - g, 1.6) + 0.12 + 0.16 * aSeed.x;
          float ang = g * 6.2832 * (1.2 + aSeed.x) + uTime * (0.5 + aSeed.x * 0.6);
          vec3 d = normalize(aDir.xyz);
          vec3 axis = normalize(vec3(0.15, 1.0, 0.1));
          vec3 rd = d * cos(ang) + cross(axis, d) * sin(ang) + axis * dot(axis, d) * (1.0 - cos(ang));
          vec3 p = uCenter + rd * r;
          if (delay == 0.0) p = uCenter + vec3(sin(uTime * 0.8), cos(uTime * 0.6), 0.0) * 0.03;
          // after the bloom they rise and scatter into the valley
          p += (rd * 2.5 + vec3(0.0, 3.0 + aSeed.x * 4.0, 0.0)) * uFade * uFade;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.7 + 0.3 * sin(uTime * 5.0 + aSeed.x * 50.0);
          vA = appear * tw * (1.0 - uFade);
          float s = delay == 0.0 ? 0.05 : 0.022 + 0.02 * aSeed.x;
          gl_PointSize = clamp(s * uPixel * 900.0 / -mv.z, 1.0, 90.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float c = smoothstep(0.18, 0.0, r) * 2.6 + pow(smoothstep(0.5, 0.0, r), 2.0) * 0.8;
          gl_FragColor = vec4(vec3(1.0, 0.78, 0.36) * c * vA, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    return { geometry: g, material: m }
  }, [count])

  useFrame((state) => {
    material.uniforms.uGather.value = live.awakenGather
    material.uniforms.uFade.value = live.awakenFade
    material.uniforms.uPixel.value = state.gl.getPixelRatio()
  })
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={6} />
}
