import { useMemo } from 'react'
import * as THREE from 'three'
import { LAKE } from '../../world/terrain'
import { U } from '../../shaders/uniforms'
import { SKY } from './skyUniforms'
import noiseGLSL from '../../shaders/noise.glsl?raw'
import skyGLSL from '../../shaders/sky.glsl?raw'

/**
 * The lake: animated ripple normals, Fresnel reflection of the real sky model
 * (clouds, stars and moon included), a glittering sun/moon path and dark shore reflections.
 */
export default function Water() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...SKY,
          uSunDir: U.uSunDir,
          uMoonDir: U.uMoonDir,
          uNight: U.uNight,
          uDusk: U.uDusk,
          uReveal: U.uReveal,
          uTime: U.uTime,
          uSunColor: U.uSunColor,
          uFogColor: U.uFogColor,
          uFogDensity: U.uFogDensity,
          uLake: { value: new THREE.Vector4(LAKE.x, LAKE.z, LAKE.rx, LAKE.rz) },
          uRot: { value: LAKE.rot },
        },
        vertexShader: /* glsl */ `
          varying vec3 vW;
          void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          ${noiseGLSL}
          ${skyGLSL}
          uniform float uTime, uRot, uFogDensity;
          uniform vec3 uSunColor, uFogColor;
          uniform vec4 uLake;
          varying vec3 vW;
          float waves(vec2 p) {
            float t = uTime;
            return vnoise(p * 1.3 + vec2(t * 0.35, t * 0.2)) * 0.5
                 + vnoise(p * 3.1 - vec2(t * 0.5, -t * 0.3)) * 0.3
                 + vnoise(p * 7.7 + vec2(-t * 0.8, t * 0.6)) * 0.2;
          }
          void main(){
            vec2 p = vW.xz;
            float e = 0.06;
            float h0 = waves(p);
            vec3 n = normalize(vec3(-(waves(p + vec2(e,0.0)) - h0) / e * 0.08, 1.0, -(waves(p + vec2(0.0,e)) - h0) / e * 0.08));
            vec3 V = normalize(vW - cameraPosition);
            vec3 R = reflect(V, n);
            R.y = abs(R.y);
            float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-V, n), 0.0), 5.0);
            vec3 refl = skyColor(R, true);
            vec4 cl = cloudLayer(R);
            refl = mix(refl, cl.rgb, cl.a * (1.0 - uNight * 0.55));
            // shoreline: the garden's dark reflection
            vec2 d = p - uLake.xy;
            float c = cos(uRot), s = sin(uRot);
            vec2 lr = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
            vec2 l = lr / uLake.zw;
            float ang = atan(lr.y, lr.x);
            float wob = 1.0 + 0.1 * sin(ang * 3.0 + 1.2) + 0.06 * sin(ang * 5.0 - 0.4);
            float ld = length(l) / wob;
            if (ld > 1.12) discard;
            float shore = smoothstep(0.55, 1.05, ld);
            refl = mix(refl, vec3(0.03, 0.07, 0.04) * (1.0 - uNight * 0.6), shore * 0.75);
            vec3 deep = mix(vec3(0.02, 0.07, 0.08), vec3(0.01, 0.015, 0.04), uNight);
            vec3 col = mix(deep, refl, fres);
            // glitter paths
            float sg = pow(max(dot(R, uSunDir), 0.0), 600.0) * 40.0 + pow(max(dot(R, uSunDir), 0.0), 60.0) * 0.6;
            col += uSunColor * sg * smoothstep(-0.02, 0.05, uSunDir.y);
            float mg = pow(max(dot(R, uMoonDir), 0.0), 300.0) * 6.0 + pow(max(dot(R, uMoonDir), 0.0), 40.0) * 0.25;
            col += vec3(0.75, 0.82, 1.0) * mg * uMoon;
            float dist = length(vW - cameraPosition);
            float fog = 1.0 - exp(-pow(uFogDensity * dist, 2.0));
            col = mix(col, uFogColor, fog);
            gl_FragColor = vec4(col * uReveal, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    []
  )
  return (
    <mesh position={[LAKE.x, LAKE.level, LAKE.z]} rotation={[-Math.PI / 2, 0, 0]} material={material} receiveShadow={false}>
      <circleGeometry args={[Math.max(LAKE.rx, LAKE.rz) * 1.5, 64]} />
    </mesh>
  )
}
