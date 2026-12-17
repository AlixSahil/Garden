import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { U } from '../../shaders/uniforms'
import { RNG } from '../../utils/random'
import { live } from '../../store/gardenStore'

/** Petals tumbling on the breeze — cherry pink, rose, and golden sunflower rays. */
export default function Petals({ count = 520 }) {
  const { mesh, uAmount } = useMemo(() => {
    const rng = new RNG('petals')
    // a small curved petal
    const g = new THREE.PlaneGeometry(1, 1, 3, 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      p.setZ(i, x * x * 0.6 + y * y * 0.25)
      p.setX(i, x * (1 - Math.abs(y) * 0.5))
    }
    g.computeVertexNormals()
    const seed = new Float32Array(count * 4)
    const col = new Float32Array(count * 3)
    const palette = [[1, 0.72, 0.82], [1, 0.86, 0.9], [0.98, 0.45, 0.6], [1, 0.76, 0.18], [1, 0.95, 0.9]]
    for (let i = 0; i < count; i++) {
      seed.set([rng.random(), rng.random(), rng.random(), i / count], i * 4)
      col.set(rng.weighted(palette.map((c, k) => [c, k === 3 ? 1.6 : 1])), i * 3)
    }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4))
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3))
    const uAmount = { value: 0.35 }
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uNight: U.uNight, uReveal: U.uReveal, uAmount, uFogColor: U.uFogColor },
      vertexShader: /* glsl */ `
        uniform float uTime, uAmount;
        attribute vec4 aSeed; attribute vec3 aCol;
        varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vVis;
        mat3 rot(vec3 a) {
          float cx = cos(a.x), sx = sin(a.x), cy = cos(a.y), sy = sin(a.y), cz = cos(a.z), sz = sin(a.z);
          return mat3(cy*cz, cy*sz, -sy, sx*sy*cz - cx*sz, sx*sy*sz + cx*cz, sx*cy, cx*sy*cz + sx*sz, cx*sy*sz - sx*cz, cx*cy);
        }
        void main() {
          vVis = step(aSeed.w, uAmount);
          vec3 box = vec3(22.0, 7.0, 22.0);
          float t = uTime + aSeed.x * 100.0;
          vec3 base = (aSeed.xyz - 0.5) * 2.0 * box;
          vec3 drift = vec3(t * 0.9 + sin(t * 0.7) * 1.5, -t * 0.32 + sin(t * 1.3) * 0.3, -t * 0.5 + cos(t * 0.5) * 1.2);
          vec3 p = base + drift;
          vec3 cam = cameraPosition;
          p.xz = mod(p.xz - cam.xz + box.xz, box.xz * 2.0) - box.xz + cam.xz;
          float floorY = max(cam.y - 4.0, -1.0);
          p.y = mod(p.y - floorY, box.y * 1.4) + floorY;
          mat3 R = rot(vec3(t * 1.7, t * 1.1 + aSeed.y * 6.0, t * 0.9));
          float s = 0.045 + aSeed.z * 0.04;
          vec3 lp = R * (position * vec3(s, s * 1.4, s)) * vVis;
          vN = R * normal;
          vW = p + lp;
          vCol = aCol;
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir, uSunColor, uFogColor; uniform float uNight, uReveal;
        varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vVis;
        void main() {
          if (vVis < 0.5) discard;
          if (length(vW - cameraPosition) < 1.4) discard;
          vec3 n = normalize(vN);
          vec3 V = normalize(vW - cameraPosition);
          float diff = abs(dot(n, uSunDir)) * 0.7 + 0.3;
          float back = pow(max(dot(V, uSunDir), 0.0), 3.0);
          vec3 night = vec3(0.25, 0.3, 0.55);
          vec3 col = vCol * (uSunColor * diff + vec3(0.35, 0.4, 0.5) * 0.6) + vCol * uSunColor * back * 0.8;
          col = mix(col, vCol * night * 0.7, uNight);
          float d = length(vW - cameraPosition);
          col = mix(col, uFogColor, smoothstep(10.0, 24.0, d) * 0.6);
          gl_FragColor = vec4(col * uReveal, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.InstancedMesh(g, m, count)
    mesh.frustumCulled = false
    return { mesh, uAmount }
  }, [count])

  useFrame((_, dt) => {
    const target = 0.22 + 0.78 * live.petalBurst
    uAmount.value = THREE.MathUtils.damp(uAmount.value, target, 1.2, dt)
  })
  return <primitive object={mesh} />
}
