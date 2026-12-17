import { Effect } from 'postprocessing'
import { Uniform } from 'three'

// Cinematic finishing: exposure, ACES filmic tone curve, split-toning that drifts from
// warm gold (day) to moonlit blue (night), gentle saturation, vignette and film grain.
const fragment = /* glsl */ `
uniform float uExposure;
uniform float uNight;
uniform float uDusk;
uniform float uTime;
uniform float uVignette;
uniform float uGrain;
uniform float uFade;

vec3 acesFilm(vec3 x) {
  x *= 0.6;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb * uExposure;
  c = acesFilm(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // split toning
  vec3 shadowTint = mix(vec3(0.98, 0.97, 1.04), vec3(0.86, 0.92, 1.16), uNight);
  vec3 highTint = mix(vec3(1.05, 1.0, 0.9), vec3(1.02, 0.97, 1.0), uNight);
  highTint = mix(highTint, vec3(1.06, 0.96, 0.95), uDusk * 0.6);
  c *= mix(shadowTint, highTint, smoothstep(0.05, 0.7, l));
  // saturation
  c = mix(vec3(l), c, 1.08 + 0.06 * uDusk);
  // lifted, slightly coloured blacks for a filmic look
  c = c * 0.97 + mix(vec3(0.012, 0.01, 0.008), vec3(0.006, 0.008, 0.02), uNight);
  // vignette
  vec2 q = uv - 0.5;
  float v = 1.0 - dot(q, q) * uVignette;
  c *= clamp(v, 0.0, 1.0);
  // grain
  c += (rand(uv * 1000.0 + fract(uTime * 7.13)) - 0.5) * uGrain;
  c *= uFade;
  outputColor = vec4(c, inputColor.a);
}
`

export class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', fragment, {
      uniforms: new Map([
        ['uExposure', new Uniform(1)],
        ['uNight', new Uniform(0)],
        ['uDusk', new Uniform(0)],
        ['uTime', new Uniform(0)],
        ['uVignette', new Uniform(0.9)],
        ['uGrain', new Uniform(0.022)],
        ['uFade', new Uniform(1)],
      ]),
    })
  }
}
