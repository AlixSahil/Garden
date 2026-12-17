import { useMemo } from 'react'
import * as THREE from 'three'
import { createNoise2D } from '../../utils/noise'
import { U } from '../../shaders/uniforms'
import { SKY } from './skyUniforms'

const noise = createNoise2D(2024)

function ring(radius, height, seed, segs = 900) {
  const pos = []
  const idx = []
  const rows = 18
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2
    const cx = Math.cos(a) * 2.2 + seed
    const cz = Math.sin(a) * 2.2 + seed
    // broad massifs with softened ridges
    const broad = 0.5 + 0.5 * noise(cx * 0.6, cz * 0.6)
    // smooth crests: gaussian ridges instead of creased |noise| ridges
    let pr = 0
    let amp = 0.6
    let f = 1
    for (let o = 0; o < 4; o++) {
      const n = noise(cx * f + o * 7.3, cz * f - o * 3.1)
      pr += Math.exp(-n * n * 2.2) * amp
      amp *= 0.38
      f *= 2.1
    }
    const peak = height * (0.12 + broad * 0.5 + pr * 0.5)
    for (let r = 0; r <= rows; r++) {
      const t = r / rows
      const rr = radius + (1 - t) * 160
      // concave slopes that flatten into foothills, with gentle erosion detail
      const prof = Math.pow(t, 1.8) * (3 - 2 * t) * 0.5 + Math.pow(t, 2.6) * 0.5
      const erosion = 1 + 0.06 * noise(a * 60 + seed, t * 6) + 0.03 * noise(a * 160, t * 14)
      const y = -40 + (peak + 40) * prof * erosion
      pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr)
    }
  }
  for (let i = 0; i < segs; i++)
    for (let r = 0; r < rows; r++) {
      const a = i * (rows + 1) + r
      const b = a + rows + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Two layered mountain rings fading into aerial perspective. */
export default function Mountains() {
  const layers = useMemo(
    () =>
      [
        { r: 1250, h: 250, seed: 3, haze: 0.8 },
        { r: 860, h: 140, seed: 11, haze: 0.6 },
      ].map((l) => ({
        geo: ring(l.r, l.h, l.seed),
        mat: new THREE.ShaderMaterial({
          uniforms: { uHaze: { value: l.haze }, uHorizonColor: SKY.uHorizonColor, uZenithColor: SKY.uZenithColor, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uNight: U.uNight, uReveal: U.uReveal, uMoonDir: U.uMoonDir },
          vertexShader: /* glsl */ `
            varying vec3 vN; varying float vH; varying vec3 vW;
            void main(){ vN = normal; vH = position.y; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
          fragmentShader: /* glsl */ `
            uniform float uHaze, uNight, uReveal; uniform vec3 uHorizonColor, uZenithColor, uSunDir, uSunColor, uMoonDir;
            varying vec3 vN; varying float vH; varying vec3 vW;
            void main(){
              vec3 n = normalize(vN);
              vec3 rock = mix(vec3(0.16,0.2,0.24), vec3(0.3,0.33,0.36), smoothstep(40.0, 160.0, vH));
              float snow = smoothstep(170.0, 230.0, vH + n.y * 40.0) * smoothstep(0.2, 0.7, n.y);
              rock = mix(rock, vec3(0.9,0.92,0.96), snow);
              float lit = max(dot(n, normalize(uSunDir + vec3(0.0,0.2,0.0))), 0.0);
              float moonLit = max(dot(n, uMoonDir), 0.0) * uNight;
              vec3 col = rock * (uSunColor * lit * 0.55 + uZenithColor * 0.45 + vec3(0.35,0.42,0.6) * moonLit * 0.4);
              float h = clamp(vH / 240.0, 0.0, 1.0);
              vec3 haze = mix(uHorizonColor, uZenithColor, h * 0.35);
              col = mix(col, haze, uHaze - h * 0.2);
              gl_FragColor = vec4(col * uReveal, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
          fog: false,
        }),
      })),
    []
  )
  return (
    <group>
      {layers.map((l, i) => (
        <mesh key={i} geometry={l.geo} material={l.mat} renderOrder={-5} frustumCulled={false} />
      ))}
    </group>
  )
}
