import { useMemo, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt, pathDist, lakeDist } from '../../world/terrain'
import { inField } from '../../world/layout'
import { RNG } from '../../utils/random'
import { smoothstep, createNoise2D } from '../../utils/noise'
import { U } from '../../shaders/uniforms'
import windGLSL from '../../shaders/wind.glsl?raw'
import { live } from '../../store/gardenStore'

const TILE = 16
const X0 = -72
const X1 = 72
const Z0 = -80
const Z1 = 72
const patch = createNoise2D(555)

/** A tuft of 5 tapered, curved blades in unit height. */
function tuftGeometry() {
  const pos = []
  const idx = []
  const kAttr = []
  const rng = new RNG('tuft')
  const blades = 5
  const segs = 4
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + rng.range(-0.4, 0.4)
    const ox = Math.cos(a) * rng.range(0.01, 0.07)
    const oz = Math.sin(a) * rng.range(0.01, 0.07)
    const yaw = rng.range(0, Math.PI)
    const lean = rng.range(0.1, 0.35)
    const h = rng.range(0.65, 1)
    const w = rng.range(0.026, 0.04)
    const start = pos.length / 3
    for (let s = 0; s <= segs; s++) {
      const t = s / segs
      const bend = lean * t * t
      const cx = ox + Math.cos(a) * bend
      const cz = oz + Math.sin(a) * bend
      const ww = w * (1 - t * 0.92)
      pos.push(cx + Math.cos(yaw) * ww, t * h, cz + Math.sin(yaw) * ww)
      pos.push(cx - Math.cos(yaw) * ww, t * h, cz - Math.sin(yaw) * ww)
      kAttr.push(t * h, t * h)
    }
    for (let s = 0; s < segs; s++) {
      const i = start + s * 2
      idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aK', new THREE.Float32BufferAttribute(kAttr, 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function grassDensity(x, z) {
  if (pathDist(x, z) < 0.85) return 0
  const ld = lakeDist(x, z)
  if (ld < 1.02) return 0
  const r = Math.sqrt(x * x + (z + 4) * (z + 4))
  let d = smoothstep(78, 36, r)
  if (inField(x, z)) d *= 0.45
  d *= 0.7 + 0.45 * patch(x / 9, z / 9)
  if (ld < 1.3) d *= 1.4
  return Math.max(0, d)
}

function createGrassMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: U.uTime, uWind: U.uWind, uPointer: U.uPointer, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uNight: U.uNight })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${windGLSL}\nattribute float aK;\nattribute vec4 iGrass;\nvarying float vK;\nvarying vec4 vGrass;\nvarying vec3 vGW;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        'vec3 objectNormal = normalize(mix(normal, vec3(0.0, 1.0, 0.0), 0.6));'
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        vec3 transformed = vec3(position);
        {
          vec2 root = instanceMatrix[3].xz;
          mat3 im = mat3(instanceMatrix);
          float s2 = dot(im[0], im[0]);
          vec2 w = windBend(root, aK, 0.22 * iGrass.w, uTime);
          vec3 off = vec3(w.x, -dot(w, w) * 0.4, w.y);
          transformed += transpose(im) * off / s2;
          vK = aK;
          vGrass = iGrass;
          vGW = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        }`
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vK;\nvarying vec4 vGrass;\nvarying vec3 vGW;\nuniform vec3 uSunDir;\nuniform vec3 uSunColor;\nuniform float uNight;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 root = vec3(0.05, 0.13, 0.03);
          vec3 tip = mix(vec3(0.28, 0.55, 0.1), vec3(0.46, 0.64, 0.16), vGrass.y);
          tip = mix(tip, vec3(0.7, 0.6, 0.28), vGrass.z);
          diffuseColor.rgb = mix(root, tip, smoothstep(0.0, 0.9, vK)) * (0.85 + 0.3 * vGrass.x);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vGW - cameraPosition);
          float back = pow(max(dot(V, uSunDir), 0.0), 4.0);
          totalEmissiveRadiance += uSunColor * diffuseColor.rgb * back * vK * 1.1;
        }`
      )
  }
  m.customProgramCacheKey = () => 'grass'
  return m
}

export default function Grass({ quality }) {
  const geometry = useMemo(() => tuftGeometry(), [])
  const material = useMemo(() => createGrassMaterial(), [])
  const tiles = useMemo(() => {
    const rng = new RNG('grass-field')
    const base = 6.5 * quality.grassDensity
    const out = []
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const yAxis = new THREE.Vector3(0, 1, 0)
    for (let tx = X0; tx < X1; tx += TILE)
      for (let tz = Z0; tz < Z1; tz += TILE) {
        const cand = Math.round(TILE * TILE * base)
        const mats = []
        const data = []
        let ymin = Infinity
        let ymax = -Infinity
        for (let c = 0; c < cand; c++) {
          const x = tx + rng.random() * TILE
          const z = tz + rng.random() * TILE
          if (rng.random() > grassDensity(x, z)) continue
          const y = heightAt(x, z) - 0.02
          ymin = Math.min(ymin, y)
          ymax = Math.max(ymax, y)
          const tall = rng.chance(0.08)
          const s = (tall ? rng.range(0.6, 0.95) : rng.range(0.22, 0.48)) * (0.85 + 0.3 * patch(x / 6, z / 6) + 0.15)
          q.setFromAxisAngle(yAxis, rng.random() * Math.PI * 2)
          m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s))
          mats.push(...m.elements)
          data.push(rng.random(), rng.random(), rng.chance(0.12) ? rng.range(0.4, 0.9) : 0, rng.range(0.7, 1.3))
        }
        const count = mats.length / 16
        if (!count) continue
        const mesh = new THREE.InstancedMesh(geometry, material, count)
        mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(mats), 16)
        // per-tile instance attributes must live on a per-tile geometry clone sharing the base buffers
        const g = new THREE.BufferGeometry()
        for (const k of Object.keys(geometry.attributes)) g.setAttribute(k, geometry.attributes[k])
        g.setIndex(geometry.index)
        g.setAttribute('iGrass', new THREE.InstancedBufferAttribute(new Float32Array(data), 4))
        mesh.geometry = g
        mesh.receiveShadow = true
        mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(tx + TILE / 2, (ymin + ymax) / 2 + 0.4, tz + TILE / 2), TILE * 0.75 + (ymax - ymin))
        mesh.userData.full = count
        mesh.userData.center = new THREE.Vector2(tx + TILE / 2, tz + TILE / 2)
        out.push(mesh)
      }
    return out
  }, [geometry, material, quality.grassDensity])

  useEffect(
    () => () => {
      tiles.forEach((t) => t.geometry.dispose())
    },
    [tiles]
  )
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material])

  // distance LOD: thin out far tiles by drawing only the first N (pre-shuffled) instances
  const frame = useRef(0)
  useFrame(() => {
    if (frame.current++ % 6) return
    const cx = live.camPos.x
    const cz = live.camPos.z
    const camY = Math.max(0, live.camPos.y - 2)
    for (const t of tiles) {
      const c = t.userData.center
      const d = Math.hypot(c.x - cx, c.y - cz) + camY * 0.6
      const f = d < 22 ? 1 : d < 40 ? 1 - ((d - 22) / 18) * 0.6 : d < 70 ? 0.4 - ((d - 40) / 30) * 0.28 : 0.12
      t.count = Math.max(1, Math.floor(t.userData.full * f))
    }
  })

  return (
    <group>
      {tiles.map((t) => (
        <primitive key={t.uuid} object={t} />
      ))}
    </group>
  )
}
