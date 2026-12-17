import { useMemo, useEffect } from 'react'
import * as THREE from 'three'
import { PlantBuilder, addTube, mixColor } from '../../utils/geometry'
import { RNG } from '../../utils/random'
import { heightAt, canGrow, lakeDist, LAKE, pathDist } from '../../world/terrain'
import { inField } from '../../world/layout'
import { createPlantMaterials } from '../../shaders/plantMaterial'
import { buildInstanceAttributes } from '../Flowers/PlantSpecies'
import { U } from '../../shaders/uniforms'
import windGLSL from '../../shaders/wind.glsl?raw'
import noiseGLSL from '../../shaders/noise.glsl?raw'

// ── Branching skeletons ─────────────────────────────────────────────────────────
function buildSkeleton(type, seed) {
  const rng = new RNG(`${type}-${seed}`)
  const b = new PlantBuilder()
  const tips = []
  const cherry = type === 'cherry'
  const maxDepth = cherry ? 3 : 4
  const bark = cherry ? [[0.2, 0.11, 0.09], [0.32, 0.2, 0.16]] : [[0.17, 0.13, 0.1], [0.3, 0.25, 0.2]]
  let H = 0
  const branch = (start, dir, len, radius, depth) => {
    const end = start.clone().addScaledVector(dir, len)
    const bendAxis = new THREE.Vector3(rng.range(-1, 1), 0, rng.range(-1, 1)).multiplyScalar(len * 0.12)
    const mid = start.clone().lerp(end, 0.5).add(bendAxis)
    const curve = new THREE.QuadraticBezierCurve3(start.clone(), mid, end.clone())
    addTube(b, {
      spine: (t) => curve.getPoint(t).toArray(),
      radius: (t) => radius * (1 - 0.38 * t),
      segments: depth === 0 ? 6 : 3,
      radial: depth < 2 ? 6 : 4,
      color: (u, v) => mixColor(bark[0], bark[1], 0.5 + 0.5 * Math.sin(v * 17 + u * 9) * 0.6),
    })
    H = Math.max(H, end.y)
    if (depth === maxDepth) {
      tips.push({ p: end, r: cherry ? rng.range(0.9, 1.4) : rng.range(1.1, 1.7) })
      return
    }
    const kids = depth === 0 ? (cherry ? 4 : 3) : rng.int(2, 3)
    for (let k = 0; k < kids; k++) {
      const az = (k / kids) * Math.PI * 2 + rng.range(-0.5, 0.5)
      const spread = cherry ? (depth === 0 ? 0.85 : 0.6) : depth === 0 ? 0.45 : 0.55
      const nd = dir.clone()
      const side = new THREE.Vector3(Math.cos(az), 0, Math.sin(az))
      nd.multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread))
      if (!cherry) nd.y += 0.25
      nd.normalize()
      branch(end, nd, len * (cherry ? 0.72 : 0.7) * rng.range(0.85, 1.12), radius * 0.62, depth + 1)
    }
    // green trees keep growing a leader
    if (!cherry && depth < 2) branch(end, new THREE.Vector3(rng.range(-0.1, 0.1), 1, rng.range(-0.1, 0.1)).normalize(), len * 0.75, radius * 0.7, depth + 1)
  }
  if (cherry) branch(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.08, 1, 0.04).normalize(), 2.3, 0.2, 0)
  else branch(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, 1, 0), 3.6, 0.28, 0)
  return { geo: b.build(), tips, H }
}

// ── Placement ─────────────────────────────────────────────────────────────────
function placeTrees(density) {
  const rng = new RNG('trees')
  const cherry = []
  const green = []
  const bushes = []
  // cherries frame the lake and the garden rooms
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng.range(-0.2, 0.2)
    const x = LAKE.x + Math.cos(a) * LAKE.rx * rng.range(1.35, 1.7)
    const z = LAKE.z + Math.sin(a) * LAKE.rz * rng.range(1.4, 1.8)
    if (!canGrow(x, z, 2.5, 1.2)) continue
    if (Math.hypot(x - 3.2, z - 8.5) < 11 || Math.hypot(x - 2, z - 14) < 9) continue
    cherry.push({ x, z, s: rng.range(0.85, 1.15) })
  }
  for (const [x, z] of [[-24, 31], [17, 36], [-29, 9], [-17, -13], [27, -30], [12, -3], [-6, 50], [-33, 24], [34, -8]]) {
    if (canGrow(x, z, 2.5)) cherry.push({ x, z, s: rng.range(0.9, 1.2) })
  }
  // woodland on the hills
  let guard = 0
  const nGreen = Math.round(70 * density)
  while (green.length < nGreen && guard++ < 5000) {
    const a = rng.random() * Math.PI * 2
    const r = rng.range(52, 150)
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r - 10
    if (inField(x, z, 6) || lakeDist(x, z) < 2 || pathDist(x, z) < 3) continue
    // views toward the east stay open
    if (z < -60 && Math.abs(x) < 50) continue
    green.push({ x, z, s: rng.range(0.8, 1.35) })
    const clusterN = rng.int(0, 3)
    for (let c = 0; c < clusterN && green.length < nGreen; c++)
      green.push({ x: x + rng.range(-7, 7), z: z + rng.range(-7, 7), s: rng.range(0.7, 1.2) })
  }
  guard = 0
  const nBush = Math.round(90 * density)
  while (bushes.length < nBush && guard++ < 6000) {
    const x = rng.range(-50, 50)
    const z = rng.range(-20, 58)
    if (!canGrow(x, z, 2.2, 1.4) || inField(x, z, 2)) continue
    if (Math.hypot(x - 3.2, z - 8.5) < 6) continue
    bushes.push({ x, z, s: rng.range(0.6, 1.3), flowering: rng.chance(0.35), hue: rng.random() })
  }
  return { cherry, green, bushes }
}

// ── Canopy cards ─────────────────────────────────────────────────────────────
function createCardMaterial(kind) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: U.uTime, uWind: U.uWind, uPointer: U.uPointer, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uNight: U.uNight })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${windGLSL}\nattribute vec4 iCard;\nattribute vec3 iNrm;\nvarying vec2 vCardUv;\nvarying float vCardRand;\nvarying vec3 vCW;`)
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * normalize(iNrm);')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        vec3 transformed = vec3(position);
        {
          mat3 im = mat3(instanceMatrix);
          float s2 = dot(im[0], im[0]);
          vec2 w = windBend(iCard.xy, iCard.z, 0.16, uTime);
          w += vec2(sin(uTime * 3.1 + iCard.w * 50.0), cos(uTime * 2.7 + iCard.w * 40.0)) * 0.025 * uWind;
          transformed += transpose(im) * vec3(w.x, 0.0, w.y) / s2;
          vCardUv = uv;
          vCardRand = iCard.w;
          vCW = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        }`
      )
    const shape =
      kind === 'blossom'
        ? /* glsl */ `
          float mask = 0.0; float centre = 0.0;
          for (int i = 0; i < 6; i++) {
            float fi = float(i);
            vec2 c = vec2(0.5) + (hash22(vec2(vCardRand * 31.0 + fi, fi * 7.0)) - 0.5) * 0.62;
            float r = 0.1 + 0.06 * hash21(vec2(fi, vCardRand * 13.0));
            vec2 d = vCardUv - c;
            float a = atan(d.y, d.x) + vCardRand * 6.0 + fi;
            float petal = r * (0.62 + 0.38 * abs(cos(a * 2.5)));
            float l = length(d);
            mask = max(mask, smoothstep(petal, petal * 0.85, l));
            centre = max(centre, smoothstep(r * 0.32, r * 0.1, l));
          }
          if (mask < 0.5) discard;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.9, 0.55, 0.68), centre * 0.8);
        `
        : /* glsl */ `
          float mask = 0.0; float vein = 0.0;
          for (int i = 0; i < 5; i++) {
            float fi = float(i);
            vec2 c = vec2(0.5) + (hash22(vec2(vCardRand * 17.0 + fi, fi * 3.0)) - 0.5) * 0.5;
            float ang = hash21(vec2(fi, vCardRand * 9.0)) * 6.283;
            vec2 d = vCardUv - c;
            d = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * d;
            float e = length(d / vec2(0.1, 0.22));
            mask = max(mask, smoothstep(1.0, 0.9, e));
            vein = max(vein, smoothstep(0.012, 0.0, abs(d.x)) * step(e, 1.0));
          }
          if (mask < 0.5) discard;
          diffuseColor.rgb *= 1.0 - vein * 0.25;
        `
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${noiseGLSL}\nvarying vec2 vCardUv;\nvarying float vCardRand;\nvarying vec3 vCW;\nuniform vec3 uSunDir;\nuniform vec3 uSunColor;\nuniform float uNight;\nuniform float uTime;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${shape}`)
      .replace(
        '#include <normal_fragment_begin>',
        'float faceDirection = gl_FrontFacing ? 1.0 : -1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;'
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vCW - cameraPosition);
          float back = pow(max(dot(V, uSunDir), 0.0), 3.0);
          totalEmissiveRadiance += uSunColor * diffuseColor.rgb * back * ${kind === 'blossom' ? '0.9' : '0.5'};
          ${kind === 'blossom' ? 'totalEmissiveRadiance += vec3(1.0, 0.55, 0.75) * uNight * 0.12 * step(0.7, vCardRand) * (0.7 + 0.3 * sin(uTime * 1.3 + vCardRand * 30.0));' : ''}
        }`
      )
  }
  m.customProgramCacheKey = () => 'card-' + kind
  return m
}

function buildCards(trees, skeletons, kind, rng, cardsPerTip, sizeRange, colorFn) {
  const mats = []
  const card = []
  const nrm = []
  const cols = []
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const v = new THREE.Vector3()
  trees.forEach((t) => {
    const sk = skeletons[t.variant]
    const cosY = Math.cos(t.yaw)
    const sinY = Math.sin(t.yaw)
    // canopy centre for soft spherical shading
    const centre = new THREE.Vector3()
    sk.tips.forEach((tp) => centre.add(tp.p))
    centre.multiplyScalar(1 / sk.tips.length)
    centre.y -= 0.8
    sk.tips.forEach((tp) => {
      for (let c = 0; c < cardsPerTip; c++) {
        v.set(rng.gauss(0, 0.5), rng.gauss(0, 0.4), rng.gauss(0, 0.5)).multiplyScalar(tp.r).add(tp.p)
        const n = v.clone().sub(centre).normalize()
        // local → world (yaw, scale, translate)
        const lx = v.x * cosY + v.z * sinY
        const lz = -v.x * sinY + v.z * cosY
        const wx = t.x + lx * t.s
        const wy = t.y + v.y * t.s
        const wz = t.z + lz * t.s
        const nx = n.x * cosY + n.z * sinY
        const nz = -n.x * sinY + n.z * cosY
        e.set(rng.range(-1.2, 1.2), rng.range(0, Math.PI * 2), rng.range(-1.2, 1.2))
        q.setFromEuler(e)
        const s = rng.range(sizeRange[0], sizeRange[1]) * t.s
        m.compose(new THREE.Vector3(wx, wy, wz), q, new THREE.Vector3(s, s, s))
        mats.push(...m.elements)
        card.push(t.x, t.z, Math.min(1, v.y / sk.H), rng.random())
        nrm.push(nx, n.y + 0.35, nz)
        cols.push(...colorFn(rng, t))
      }
    })
  })
  const count = mats.length / 16
  const geo = new THREE.PlaneGeometry(1, 1)
  geo.setAttribute('iCard', new THREE.InstancedBufferAttribute(new Float32Array(card), 4))
  geo.setAttribute('iNrm', new THREE.InstancedBufferAttribute(new Float32Array(nrm), 3))
  const mesh = new THREE.InstancedMesh(geo, createCardMaterial(kind), count)
  mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(mats), 16)
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cols), 3)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  return mesh
}

function buildTrunks(trees, skeleton, shadows) {
  const items = trees.map((t) => ({ x: t.x, y: t.y, z: t.z, scale: t.s, height: skeleton.H, yaw: t.yaw, tilt: 0, bud: 0, jitter: 0, rand: Math.random(), tint: [1, 1, 1] }))
  const attrs = buildInstanceAttributes(items)
  const geo = skeleton.geo
  for (const k of ['iData', 'iTint', 'iOrient']) geo.setAttribute(k, attrs[k])
  const mats = createPlantMaterials({ kind: 'stem', flex: 0.14, stemRef: skeleton.H, translucency: 0, roughness: 0.9 })
  mats.uniforms.uTranslucency.value = 0
  const mesh = new THREE.InstancedMesh(geo, mats.material, items.length)
  mesh.instanceMatrix = attrs.matrix
  mesh.customDepthMaterial = mats.depthMaterial
  mesh.castShadow = shadows
  mesh.receiveShadow = shadows
  mesh.frustumCulled = false
  return mesh
}

export default function Trees({ quality, shadows }) {
  const objects = useMemo(() => {
    const rng = new RNG('canopy')
    const place = placeTrees(quality.trees)
    const cherrySk = [buildSkeleton('cherry', 1), buildSkeleton('cherry', 2)]
    const greenSk = [buildSkeleton('green', 1), buildSkeleton('green', 2), buildSkeleton('green', 3)]
    const assign = (list, nVar) =>
      list.map((t, i) => ({ ...t, variant: i % nVar, yaw: rng.range(0, Math.PI * 2), y: heightAt(t.x, t.z) }))
    const cherry = assign(place.cherry, 2)
    const green = assign(place.green, 3)
    const out = []
    cherrySk.forEach((sk, vi) => {
      const list = cherry.filter((t) => t.variant === vi)
      if (list.length) out.push(buildTrunks(list, sk, shadows))
    })
    greenSk.forEach((sk, vi) => {
      const list = green.filter((t) => t.variant === vi)
      if (list.length) out.push(buildTrunks(list, sk, shadows))
    })
    const cardScale = quality.label === 'Low' ? 0.6 : 1
    out.push(
      buildCards(cherry, cherrySk, 'blossom', rng, Math.round(26 * cardScale), [0.34, 0.56], (r) => {
        const k = r.random()
        return k < 0.45 ? [1, 0.78, 0.86] : k < 0.85 ? [1, 0.9, 0.93] : [0.97, 0.62, 0.77]
      })
    )
    out.push(
      buildCards(green, greenSk, 'leaf', rng, Math.round(15 * cardScale), [1.4, 2.3], (r) => {
        const k = r.range(0.75, 1.1)
        return [0.13 * k, 0.3 * k, 0.08 * k]
      })
    )
    // bushes: a single "tip" per bush
    const bushSk = { tips: [{ p: new THREE.Vector3(0, 0.55, 0), r: 0.9 }], H: 1.2 }
    const bushes = place.bushes.map((b) => ({ ...b, variant: 0, yaw: rng.range(0, 6.28), y: heightAt(b.x, b.z) }))
    out.push(
      buildCards(bushes, [bushSk], 'leaf', rng, Math.round(26 * cardScale), [0.45, 0.75], (r) => {
        const k = r.range(0.8, 1.15)
        return [0.11 * k, 0.27 * k, 0.07 * k]
      })
    )
    const flowering = bushes.filter((b) => b.flowering)
    if (flowering.length)
      out.push(
        buildCards(flowering, [{ tips: [{ p: new THREE.Vector3(0, 0.75, 0), r: 0.75 }], H: 1.2 }], 'blossom', rng, Math.round(12 * cardScale), [0.3, 0.45], (r, t) =>
          t.hue < 0.4 ? [0.55, 0.6, 1.0] : t.hue < 0.7 ? [0.78, 0.55, 1.0] : [1, 0.95, 0.95]
        )
      )
    return out
  }, [quality.trees, quality.label, shadows])

  useEffect(
    () => () =>
      objects.forEach((o) => {
        o.geometry.dispose()
        o.material.dispose()
      }),
    [objects]
  )

  return (
    <group>
      {objects.map((o) => (
        <primitive key={o.uuid} object={o} />
      ))}
    </group>
  )
}
