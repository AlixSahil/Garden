import { useMemo, useEffect } from 'react'
import * as THREE from 'three'
import { heightAt, pathDist, lakeDist, WORLD_SIZE, SUNFLOWER_FIELD } from '../../world/terrain'
import { smoothstep } from '../../utils/noise'
import { U } from '../../shaders/uniforms'
import noiseGLSL from '../../shaders/noise.glsl?raw'

// Grid that is dense in the garden and stretches toward the horizon.
const warp = (u) => WORLD_SIZE * 0.5 * (0.16 * u + 0.84 * u * u * u)

function buildTerrain(segments) {
  const n = segments + 1
  const pos = new Float32Array(n * n * 3)
  const paint = new Float32Array(n * n * 4)
  const f = SUNFLOWER_FIELD
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const x = warp((i / segments) * 2 - 1)
      const z = warp((j / segments) * 2 - 1)
      const k = i * n + j
      pos.set([x, heightAt(x, z), z], k * 3)
      const pd = pathDist(x, z)
      const ld = lakeDist(x, z)
      const field = smoothstep(0, 4, Math.min(x - f.x0, f.x1 - x, z - f.z0, f.z1 - z))
      paint.set([smoothstep(1.7, 0.6, pd), smoothstep(1.45, 0.95, ld), field, 0], k * 4)
    }
  const idx = []
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < segments; j++) {
      const a = i * n + j
      const b = a + n
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aPaint', new THREE.BufferAttribute(paint, 4))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

export default function Terrain({ quality }) {
  const geometry = useMemo(() => buildTerrain(quality.label === 'Low' ? 260 : 380), [quality.label])
  useEffect(() => () => geometry.dispose(), [geometry])

  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = U.uTime
      shader.uniforms.uNight = U.uNight
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aPaint;\nvarying vec4 vPaint;\nvarying vec3 vTWorld;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = aPaint;\nvTWorld = (modelMatrix * vec4(position,1.0)).xyz;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${noiseGLSL}\nvarying vec4 vPaint;\nvarying vec3 vTWorld;\nuniform float uTime;\nuniform float uNight;`
        )
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
          {
            vec2 p = vTWorld.xz;
            float camD = length(vTWorld - cameraPosition);
            float n1 = fbm2(p * 0.045);
            float n2 = vnoise(p * 0.6);
            float n3 = vnoise(p * 3.1);
            // lush meadow greens with sun-bleached patches
            vec3 grassA = vec3(0.06, 0.2, 0.05);
            vec3 grassB = vec3(0.14, 0.32, 0.08);
            vec3 grassC = vec3(0.3, 0.4, 0.12);
            vec3 col = mix(grassA, grassB, smoothstep(0.3, 0.7, n1));
            col = mix(col, grassC, smoothstep(0.62, 0.85, n1 + n2 * 0.15) * 0.6);
            col *= 0.85 + 0.25 * n3;
            float blades = vnoise(vec2(p.x * 38.0, p.y * 9.0)) * vnoise(vec2(p.x * 9.0, p.y * 41.0));
            col *= mix(1.0, 0.7 + 0.6 * blades, smoothstep(14.0, 2.0, camD));
            // hills: olive slopes and dark forest patches
            float r = length(p - vec2(0.0, -10.0));
            float hills = smoothstep(60.0, 140.0, r);
            float forest = smoothstep(0.5, 0.62, fbm2(p * 0.012 + 3.0)) * hills;
            col = mix(col, vec3(0.2, 0.3, 0.1) * (0.9 + 0.2 * n2), hills * 0.5);
            col = mix(col, vec3(0.04, 0.1, 0.04) * (0.7 + 0.6 * vnoise(p * 0.3)), forest * 0.85);
            // painted distant blooms: wildflower meadows & far sunflower fields on the hills
            float far = smoothstep(30.0, 70.0, camD) * (1.0 - forest);
            vec2 cell = floor(p * 1.4);
            float h = hash21(cell);
            float dotMask = smoothstep(0.42, 0.08, length(fract(p * 1.4) - 0.5));
            float meadow = smoothstep(0.52, 0.7, fbm2(p * 0.02 + 11.0));
            vec3 bloomCol = h < 0.25 ? vec3(0.95, 0.4, 0.6) : h < 0.5 ? vec3(1.0, 0.85, 0.3) : h < 0.75 ? vec3(0.95, 0.95, 0.92) : vec3(0.6, 0.45, 0.9);
            col = mix(col, bloomCol, far * meadow * step(0.45, hash21(cell + 9.0)) * dotMask * 0.75);
            float sunfield = smoothstep(0.55, 0.7, fbm2(p * 0.016 + 27.0)) * hills * (1.0 - forest);
            col = mix(col, mix(vec3(0.95, 0.62, 0.05), vec3(0.55, 0.38, 0.05), n2), sunfield * far * 0.85);
            // sunflower field soil between the stalks
            col = mix(col, mix(vec3(0.17, 0.2, 0.06), vec3(0.24, 0.22, 0.1), n2), vPaint.z * 0.55);
            // the path: warm packed earth with pebbles
            vec3 earth = mix(vec3(0.42, 0.31, 0.19), vec3(0.56, 0.44, 0.29), n2);
            earth *= 0.88 + 0.22 * smoothstep(0.75, 0.9, n3);
            col = mix(col, earth, smoothstep(0.0, 1.0, vPaint.x + (n2 - 0.5) * 0.4) * vPaint.x);
            // muddy, darker lake shore
            col = mix(col, vec3(0.2, 0.17, 0.11), vPaint.y * 0.85);
            diffuseColor.rgb = col;
          }`
        )
    }
    return m
  }, [])

  return <mesh geometry={geometry} material={material} receiveShadow />
}
