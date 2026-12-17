import { useMemo } from 'react'
import * as THREE from 'three'
import { U } from '../../shaders/uniforms'
import { RNG } from '../../utils/random'
import noiseGLSL from '../../shaders/noise.glsl?raw'

/**
 * Pollen & dust drifting in a volume that wraps around the camera. Motes brighten when
 * they cross the slanted light shafts and when the camera looks toward the sun.
 */
export default function Pollen({ count = 2600 }) {
  const { geometry, material } = useMemo(() => {
    const rng = new RNG('pollen')
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      pos.set([rng.range(-1, 1), rng.range(0, 1), rng.range(-1, 1)], i * 3)
      seed.set([rng.random(), rng.random(), rng.random(), rng.random()], i * 4)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5)
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uNight: U.uNight, uReveal: U.uReveal, uPixel: { value: 1 } },
      vertexShader: /* glsl */ `
        ${noiseGLSL}
        uniform float uTime, uNight, uReveal, uPixel;
        uniform vec3 uSunDir, uSunColor;
        attribute vec4 aSeed;
        varying float vA; varying vec3 vC;
        void main() {
          vec3 box = vec3(36.0, 9.0, 36.0);
          vec3 drift = vec3(sin(uTime * 0.21 + aSeed.x * 40.0) * 1.6 + uTime * 0.35, sin(uTime * 0.37 + aSeed.y * 30.0) * 0.6 + uTime * 0.05, cos(uTime * 0.17 + aSeed.z * 50.0) * 1.6 - uTime * 0.22);
          vec3 p = position * box + drift;
          vec3 cam = cameraPosition;
          p.xz = mod(p.xz - cam.xz + box.xz, box.xz * 2.0) - box.xz + cam.xz;
          p.y = mod(p.y - max(cam.y - 3.0, 0.0), box.y) + max(cam.y - 3.0, 0.0) - 0.2;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float d = -mv.z;
          // light shafts: stripes across planes perpendicular to the sun
          vec3 sd = normalize(uSunDir);
          vec3 s1 = normalize(cross(sd, vec3(0.0, 1.0, 0.0)));
          float shaft = smoothstep(0.55, 0.95, vnoise(vec2(dot(p, s1) * 0.35, uTime * 0.03)));
          vec3 V = normalize(p - cam);
          float fwd = pow(max(dot(V, sd), 0.0), 4.0);
          float day = (1.0 - uNight);
          vA = (0.18 + shaft * 0.7 + fwd * 1.1) * day * uReveal * smoothstep(0.4, 2.0, d) * smoothstep(34.0, 18.0, d);
          vA += uNight * 0.18 * step(0.85, aSeed.w) * (0.6 + 0.4 * sin(uTime * 2.0 + aSeed.x * 60.0)) * smoothstep(30.0, 10.0, d);
          vC = mix(mix(vec3(1.0, 0.88, 0.55), uSunColor * 1.2 + 0.2, 0.5), vec3(0.6, 0.75, 1.0), uNight);
          gl_PointSize = min((1.0 + aSeed.w * 1.8) * uPixel * 55.0 / d, 7.0 * uPixel);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying vec3 vC;
        void main() {
          vec2 q = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.0, length(q));
          gl_FragColor = vec4(vC * a * vA * 1.4, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    return { geometry: g, material: m }
  }, [count])
  return <points geometry={geometry} material={material} frustumCulled={false} onBeforeRender={(gl) => (material.uniforms.uPixel.value = gl.getPixelRatio())} />
}
