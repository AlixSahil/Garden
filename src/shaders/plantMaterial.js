// Turns stock three.js materials into living plant materials by patching their shaders.
// Keeps the full PBR lighting, shadows and fog while adding, on the GPU:
//   • per-petal unfolding around a hinge (blooming)            • wind bending & flutter
//   • heads that tilt / track the sun                          • back-lit petal translucency
//   • a night-time glow on selected flowers                    • a hover highlight per instance
// A matching depth material keeps shadows in sync with the animated geometry.
import * as THREE from 'three'
import { U } from './uniforms'
import noiseGLSL from './noise.glsl?raw'
import windGLSL from './wind.glsl?raw'

const VERT_HEADER = /* glsl */ `
${windGLSL}
attribute vec4 iData;   // x: bloom jitter (s)  y: random  z: stem height (m)  w: bud state
attribute vec3 iTint;
attribute vec2 iOrient; // x: head tilt  y: yaw
#ifdef PLANT_HEAD
attribute vec3 aHinge;
attribute vec3 aAxis;
attribute float aClose;
#endif
attribute float aGlow;
attribute float aTint;
uniform float uBloomTime;
uniform vec2 uBloomCenter;
uniform float uSunYaw;
uniform float uOpen;
uniform float uGrow;
uniform float uFlex;
uniform float uStemRef;
uniform float uNeck;
uniform float uHoverId;
float gBloom = 1.0;
float gPetal = 0.0;
#ifndef PLANT_DEPTH
varying float vBud;
varying vec3 vPlantWorld;
varying float vGlow;
varying float vHover;
varying vec3 vTint;
varying float vRand;
#endif

vec3 rotAxis(vec3 v, vec3 k, float a) {
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }

float plantBloom(vec2 root) {
  float bud = iData.w;
  float delay = length(root - uBloomCenter) / 6.5 + iData.x;
  float wave = smoothstep(0.0, 1.0, (uBloomTime - delay) / 2.6);
  float b = bud < 0.5 ? 1.0 : (bud < 1.5 ? wave : 0.06 + 0.22 * wave);
  return uOpen >= 0.0 ? uOpen : b;
}

void plantDeform(inout vec3 p, inout vec3 n) {
  vec2 root = instanceMatrix[3].xz;
  float s = length(instanceMatrix[0].xyz);
  float stemH = iData.z;
  float ratio = stemH / uStemRef;
  float t = uTime;
  float yaw = iOrient.y;
  #ifdef SUN_TRACK
    yaw += uSunYaw;
  #endif
  mat3 RY = rotY(yaw);
  #ifdef PLANT_HEAD
    float bloom = plantBloom(root);
    float isPetal = step(0.001, abs(aClose));
    gBloom = bloom;
    gPetal = isPetal;
    float flutter = sin(t * 2.3 + dot(aHinge, vec3(13.1, 7.7, 5.3)) * 3.0 + iData.y * 30.0) * 0.05 * uWind * isPetal;
    float ang = aClose * (1.0 - bloom) + flutter * sign(aClose);
    vec3 q = p - aHinge;
    p = aHinge + rotAxis(q, aAxis, ang);
    n = rotAxis(n, aAxis, ang);
    p *= mix(0.62, 1.0, bloom) * uGrow;
    float tilt = iOrient.x * mix(1.25, 1.0, bloom) + sin(t * 1.1 + iData.y * 20.0) * 0.04 * uWind;
    mat3 R = RY * rotX(tilt);
    p = R * p;
    n = R * n;
    p.y += stemH * uGrow;
    p += RY * vec3(0.0, 0.0, uNeck * mix(1.0, ratio, 0.35) * uGrow);
    float k = 1.0;
  #else
    float k = clamp(p.y / uStemRef, 0.0, 1.0);
    p.y *= ratio * uGrow;
    p.xz *= mix(1.0, ratio, 0.35) * max(uGrow, 0.001);
    p = RY * p;
    n = RY * n;
  #endif
  vec2 w = windBend(root, k, uFlex, t);
  float droop = dot(w, w) * 0.5 / max(stemH, 0.2);
  p += vec3(w.x, -droop, w.y) / s;
}
`

const FRAG_HEADER = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;
uniform float uTranslucency;
uniform vec3 uGlowColor;
uniform float uGlowStrength;
varying vec3 vPlantWorld;
varying float vGlow;
varying float vHover;
varying vec3 vTint;
varying float vRand;
varying float vBud;
`

function patchVertex(shader, depth) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_HEADER}`)
    .replace(
      '#include <begin_vertex>',
      /* glsl */ `
      vec3 transformed = vec3(position);
      vec3 _plantN = vec3(0.0, 1.0, 0.0);
      plantDeform(transformed, _plantN);
      ${
        depth
          ? ''
          : `vPlantWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      vRand = iData.y;
      vBud = gPetal * (1.0 - smoothstep(0.15, 0.85, gBloom));
      vTint = mix(vec3(1.0), iTint, aTint);
      vGlow = aGlow * (iData.y > 0.55 ? 1.0 : 0.22);
      vHover = abs(float(gl_InstanceID) - uHoverId) < 0.5 ? 1.0 : 0.0;`
      }
      `
    )
  if (!depth) {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      /* glsl */ `
      vec3 objectNormal = vec3(normal);
      vec3 _plantP = vec3(position);
      plantDeform(_plantP, objectNormal);
      #ifdef USE_TANGENT
        vec3 objectTangent = vec3(tangent.xyz);
      #endif
      `
    )
  }
}

/**
 * @param {object} o
 * @param {'head'|'stem'} o.kind
 * @param {boolean} [o.sunTrack]
 * @param {number} [o.flex]  wind response
 * @param {number} [o.stemRef] reference stem height the geometry was built at
 * @param {number} [o.neck] forward offset of the head (nodding sunflowers)
 * @param {number} [o.translucency]
 * @param {THREE.ColorRepresentation} [o.glowColor]
 * @param {number} [o.glowStrength]
 */
export function createPlantMaterials(o) {
  const {
    kind = 'head',
    sunTrack = false,
    flex = 0.2,
    stemRef = 1,
    neck = 0,
    translucency = 0.6,
    glowColor = '#ffd27a',
    glowStrength = 0,
    roughness = 0.62,
    sheen = 0,
    lambert = false,
    side = THREE.DoubleSide,
    open = -1,
    grow = 1,
  } = o

  const local = {
    uOpen: { value: open },
    uGrow: { value: grow },
    uFlex: { value: flex },
    uStemRef: { value: stemRef },
    uNeck: { value: neck },
    uHoverId: { value: -1 },
    uTranslucency: { value: translucency },
    uGlowColor: { value: new THREE.Color(glowColor) },
    uGlowStrength: { value: glowStrength },
  }
  const defines = {}
  if (kind === 'head') defines.PLANT_HEAD = ''
  if (sunTrack) defines.SUN_TRACK = ''

  const material = lambert
    ? new THREE.MeshLambertMaterial({ vertexColors: true, side })
    : new THREE.MeshStandardMaterial({ vertexColors: true, side, roughness, metalness: 0 })
  if (!lambert && sheen) material.roughness = roughness
  material.defines = { ...defines }
  material.userData.plantUniforms = local

  const key = `plant-${kind}-${sunTrack}-${lambert}`
  material.customProgramCacheKey = () => key
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, local)
    patchVertex(shader, false)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_HEADER}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb *= vTint;
 #ifdef SUN_TRACK
 diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.82, 0.32), vBud * 0.85);
 #endif`)
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vPlantWorld - cameraPosition);
          float back = pow(max(dot(V, uSunDir), 0.0), 3.0);
          vec3 Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          float thru = max(0.0, -dot(normal, Lv));
          totalEmissiveRadiance += uSunColor * diffuseColor.rgb * (back * 0.85 + thru * 0.4) * uTranslucency;
          float pulse = 0.72 + 0.28 * sin(uTime * 1.6 + vRand * 40.0);
          totalEmissiveRadiance += uGlowColor * vGlow * uNight * uGlowStrength * pulse;
          #ifdef PLANT_HEAD
          totalEmissiveRadiance += vec3(1.0, 0.86, 0.6) * vHover * 0.28;
          #else
          totalEmissiveRadiance += vec3(1.0, 0.86, 0.6) * vHover * 0.09;
          #endif
        }`
      )
  }

  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side })
  depthMaterial.defines = { ...defines, PLANT_DEPTH: '' }
  depthMaterial.customProgramCacheKey = () => key + '-depth'
  depthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, local)
    patchVertex(shader, true)
  }

  return { material, depthMaterial, uniforms: local }
}

export { noiseGLSL }
