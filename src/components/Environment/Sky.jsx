import { useMemo } from 'react'
import * as THREE from 'three'
import { U } from '../../shaders/uniforms'
import { SKY } from './skyUniforms'
import noiseGLSL from '../../shaders/noise.glsl?raw'
import skyGLSL from '../../shaders/sky.glsl?raw'

/** Sky dome: gradient, sun, belt of Venus, drifting clouds, stars, milky way and moon. */
export default function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...SKY, uSunDir: U.uSunDir, uMoonDir: U.uMoonDir, uNight: U.uNight, uDusk: U.uDusk, uReveal: U.uReveal },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_Position = p.xyww;
          }`,
        fragmentShader: /* glsl */ `
          ${noiseGLSL}
          ${skyGLSL}
          varying vec3 vDir;
          void main() {
            vec3 dir = normalize(vDir);
            vec3 col = skyColor(dir, true);
            vec4 cl = cloudLayer(dir);
            col = mix(col, cl.rgb, cl.a * (1.0 - uNight * 0.55));
            gl_FragColor = vec4(col * uReveal, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    []
  )
  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false} onUpdate={(m) => m.layers.enableAll()}>
      <sphereGeometry args={[1800, 48, 24]} />
    </mesh>
  )
}

// keep the dome centred on the camera
Sky.follow = true
