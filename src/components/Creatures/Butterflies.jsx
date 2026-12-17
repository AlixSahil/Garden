import { useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { U } from '../../shaders/uniforms'
import { RNG } from '../../utils/random'
import { heightAt } from '../../world/terrain'

function wingGeometry() {
  // two hinged wings (aSide ±1) + a slender body (aSide 0)
  const pos = []
  const uv = []
  const side = []
  const idx = []
  const quad = (s) => {
    const b = pos.length / 3
    const xs = [0, s, s, 0]
    const zs = [-0.75, -0.75, 0.95, 0.95]
    for (let i = 0; i < 4; i++) {
      pos.push(xs[i], 0, zs[i])
      uv.push(Math.abs(xs[i]), zs[i])
      side.push(s)
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  quad(-1)
  quad(1)
  // body: thin diamond prism
  const b = pos.length / 3
  const body = [[0, 0.04, 0.7], [0.05, 0, 0], [0, 0.05, -0.55], [-0.05, 0, 0], [0, -0.04, 0]]
  body.forEach((p) => (pos.push(...p), uv.push(0, 0), side.push(0)))
  idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 4, b + 1, b, b + 4, b + 3, b)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1))
  g.setIndex(idx)
  return g
}

/** Butterflies that drift from flower to flower, settle, slowly fan their wings and fly on. */
export default function Butterflies({ layout, count = 26 }) {
  const targets = useMemo(() => {
    const pts = []
    const add = (list, h0 = 0) =>
      list?.forEach((it) => {
        if (Math.hypot(it.x, it.z - 8) < 34) pts.push(new THREE.Vector3(it.x, it.y + it.height * it.scale + h0, it.z))
      })
    ;['rose', 'peony', 'cosmos', 'tulip', 'marigold', 'sunflowerHero', 'sunflowerWild', 'daisy'].forEach((k) => add(layout[k]?.slice(0, 160), 0.04))
    return pts
  }, [layout])

  const { mesh, flies, wingAttr } = useMemo(() => {
    const rng = new RNG('butterflies')
    const g = wingGeometry()
    const wing = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) wing.set([rng.int(0, 3), rng.random() * 10, 1, rng.random()], i * 4)
    const wingAttr = new THREE.InstancedBufferAttribute(wing, 4)
    wingAttr.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('iWing', wingAttr)
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uNight: U.uNight, uReveal: U.uReveal, uFogColor: U.uFogColor },
      vertexShader: /* glsl */ `
        uniform float uTime; attribute float aSide; attribute vec4 iWing;
        varying vec2 vUv; varying float vSide; varying vec4 vWing; varying vec3 vN; varying vec3 vW;
        void main() {
          float flap = iWing.z;
          float a = (sin(uTime * (11.0 + iWing.w * 5.0) * flap + iWing.y) * 0.5 + 0.5);
          float ang = mix(-0.25, 1.25, a) * flap + (1.0 - flap) * (0.55 + 0.45 * sin(uTime * 1.4 + iWing.y));
          vec3 p = position;
          vec3 n = vec3(0.0, 1.0, 0.0);
          if (aSide != 0.0) {
            float c = cos(ang), s = sin(ang);
            p = vec3(p.x * c, abs(p.x) * s, p.z);
            n = normalize(vec3(-sign(p.x) * s, c, 0.0));
          }
          vUv = uv; vSide = aSide; vWing = iWing;
          vN = normalize(mat3(instanceMatrix) * n);
          vec4 w = instanceMatrix * vec4(p, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight, uReveal; uniform vec3 uSunDir, uSunColor, uFogColor;
        varying vec2 vUv; varying float vSide; varying vec4 vWing; varying vec3 vN; varying vec3 vW;
        float ell(vec2 q, vec2 c, vec2 r, float rot) {
          q -= c; float cs = cos(rot), sn = sin(rot);
          q = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
          return length(q / r);
        }
        void main() {
          vec3 col;
          if (vSide == 0.0) {
            col = vec3(0.05, 0.04, 0.04);
          } else {
            vec2 q = vUv;
            float fore = ell(q, vec2(0.5, 0.32), vec2(0.56, 0.4), -0.5);
            float hind = ell(q, vec2(0.36, -0.32), vec2(0.4, 0.36), 0.3);
            float e = min(fore, hind);
            if (e > 1.0) discard;
            float border = smoothstep(0.76, 0.84, e);
            float ang = atan(q.y, q.x);
            float veins = smoothstep(0.035, 0.0, abs(fract(ang * 2.2 + length(q) * 0.6) - 0.5) - 0.44);
            float dots = smoothstep(0.05, 0.02, length(fract(vec2(ang * 3.0, e * 9.0)) - 0.5)) * border;
            int kind = int(vWing.x + 0.5);
            vec3 base; vec3 edge = vec3(0.03);
            if (kind == 0) { base = mix(vec3(1.0, 0.42, 0.02), vec3(1.0, 0.62, 0.12), e); }
            else if (kind == 1) {
              vec3 V = normalize(vW - cameraPosition);
              float iri = pow(1.0 - abs(dot(V, normalize(vN))), 1.5);
              base = mix(vec3(0.05, 0.25, 0.95), vec3(0.3, 0.85, 1.0), iri);
            }
            else if (kind == 2) { base = vec3(0.98, 0.96, 0.88); edge = vec3(0.15, 0.13, 0.12); border *= step(0.0, q.y) * smoothstep(0.5, 0.8, q.x); veins *= 0.15; }
            else { base = mix(vec3(0.85, 0.62, 1.0), vec3(1.0, 0.7, 0.85), e); veins *= 0.3; }
            col = mix(base, edge, max(border, veins * 0.8));
            col = mix(col, vec3(1.0), dots * 0.9);
            if (kind == 3) col = mix(col, vec3(0.2, 0.1, 0.3), smoothstep(0.1, 0.06, ell(q, vec2(0.55, 0.4), vec2(1.0), 0.0)));
          }
          vec3 n = normalize(vN);
          float diff = abs(dot(n, uSunDir)) * 0.75 + 0.25;
          vec3 V = normalize(vW - cameraPosition);
          float back = pow(max(dot(V, uSunDir), 0.0), 3.0);
          vec3 lit = col * (uSunColor * diff * 1.4 + vec3(0.32, 0.36, 0.45)) + col * uSunColor * back * 1.2;
          float d = length(vW - cameraPosition);
          lit = mix(lit, uFogColor, 1.0 - exp(-pow(0.0045 * d, 2.0)));
          gl_FragColor = vec4(lit * uReveal, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.InstancedMesh(g, mat, count)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    const flies = Array.from({ length: count }, (_, i) => {
      const p = new THREE.Vector3(rng.range(-14, 14), 0, rng.range(-4, 30))
      p.y = heightAt(p.x, p.z) + rng.range(0.6, 2)
      return {
        p,
        v: new THREE.Vector3(),
        target: null,
        rest: 0,
        timer: rng.range(0, 3),
        size: rng.range(0.055, 0.085),
        seed: rng.random() * 100,
        yaw: rng.random() * 6.28,
        flap: 1,
      }
    })
    return { mesh, flies, wingAttr }
  }, [count])

  useEffect(() => () => (mesh.geometry.dispose(), mesh.material.dispose()), [mesh])

  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), s: new THREE.Vector3(), d: new THREE.Vector3() }), [])
  const rng = useMemo(() => new RNG('butterfly-run'), [])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = state.clock.elapsedTime
    const visible = Math.max(0, 1 - U.uNight.value * 1.6) * U.uReveal.value
    flies.forEach((f, i) => {
      if (!f.target && targets.length) {
        // choose a nearby flower
        let best = null
        for (let k = 0; k < 8; k++) {
          const c = targets[Math.floor(rng.random() * targets.length)]
          const d = c.distanceTo(f.p)
          if (d > 1 && d < 14 && (!best || rng.random() < 0.5)) best = c
        }
        f.target = best || targets[Math.floor(rng.random() * targets.length)]
      }
      if (f.rest > 0) {
        f.rest -= dt
        f.flap = THREE.MathUtils.damp(f.flap, 0, 6, dt)
        f.v.set(0, 0, 0)
        if (f.rest <= 0) f.target = null
      } else if (f.target) {
        f.flap = THREE.MathUtils.damp(f.flap, 1, 6, dt)
        tmp.d.copy(f.target).sub(f.p)
        const dist = tmp.d.length()
        tmp.d.normalize().multiplyScalar(Math.min(1.5, 0.6 + dist * 0.5))
        // fluttery, erratic path
        tmp.d.x += Math.sin(t * 3.1 + f.seed) * 0.8
        tmp.d.y += Math.sin(t * 4.3 + f.seed * 2) * 0.7 + (dist > 3 ? 0.3 : 0)
        tmp.d.z += Math.cos(t * 2.7 + f.seed) * 0.8
        f.v.lerp(tmp.d, 1 - Math.exp(-dt * 3))
        f.p.addScaledVector(f.v, dt)
        const floor = heightAt(f.p.x, f.p.z) + 0.25
        if (f.p.y < floor) f.p.y = floor
        if (dist < 0.12) {
          f.rest = rng.range(2.5, 6)
          f.p.copy(f.target)
        }
        if (f.v.lengthSq() > 0.01) {
          let dy = Math.atan2(f.v.x, f.v.z) - f.yaw
          dy = Math.atan2(Math.sin(dy), Math.cos(dy))
          f.yaw += dy * (1 - Math.exp(-dt * 6))
        }
      }
      tmp.e.set(f.rest > 0 ? -0.1 : -0.25 - f.v.y * 0.2, f.yaw, Math.sin(t * 2 + f.seed) * 0.15 * f.flap)
      tmp.q.setFromEuler(tmp.e)
      const s = f.size * visible
      tmp.s.set(s, s, s)
      tmp.m.compose(f.p, tmp.q, tmp.s)
      mesh.setMatrixAt(i, tmp.m)
      wingAttr.array[i * 4 + 2] = f.flap
    })
    mesh.instanceMatrix.needsUpdate = true
    wingAttr.needsUpdate = true
  })

  return <primitive object={mesh} />
}
