// ── Shared sky model (used by the sky dome AND the lake reflections) ─────────
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunGlow;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform float uNight;
uniform float uDusk;
uniform float uReveal;
uniform float uStars;
uniform float uMoon;
uniform float uSunDisk;
uniform float uSkyTime;

float starLayer(vec3 dir, float scale, float density) {
  vec3 p = dir * scale;
  vec3 c = floor(p);
  vec3 f = fract(p) - 0.5;
  float h = hash31(c);
  if (h > density) return 0.0;
  vec3 o = (vec3(hash31(c + 7.1), hash31(c + 3.3), hash31(c + 11.7)) - 0.5) * 0.6;
  float d = length(f - o);
  float tw = 0.6 + 0.4 * sin(uSkyTime * (1.5 + h * 30.0) + h * 100.0);
  return smoothstep(0.09, 0.0, d) * tw * (0.4 + 0.6 * hash31(c + 1.9));
}

vec3 skyGradient(vec3 dir) {
  float h = dir.y;
  float up = max(h, 0.0);
  vec3 col = mix(uHorizonColor, uZenithColor, pow(up, 0.55));
  // soft brighter band hugging the horizon
  col = mix(col, uHorizonColor * 1.08, exp(-up * 14.0) * 0.5);
  // below the horizon fade to a hazy ground colour
  col = mix(col, uHorizonColor * 0.62, smoothstep(0.0, -0.12, h));
  float sd = max(dot(dir, uSunDir), 0.0);
  col += uSunGlow * (pow(sd, 6.0) * 0.32 + pow(sd, 48.0) * 0.55) * (1.0 - uNight * 0.9);
  // belt of Venus — the pink anti-twilight opposite the setting sun
  float anti = max(dot(normalize(vec3(dir.x, 0.0, dir.z)), -normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0);
  float belt = exp(-pow((h - 0.07) * 9.0, 2.0)) * (0.55 + 0.45 * anti);
  col += vec3(0.95, 0.5, 0.62) * belt * uDusk * 0.32;
  // moon halo
  float md = max(dot(dir, uMoonDir), 0.0);
  col += vec3(0.55, 0.65, 0.95) * (pow(md, 30.0) * 0.12 + pow(md, 400.0) * 0.25) * uMoon;
  return col;
}

vec4 cloudLayer(vec3 dir) {
  if (dir.y < 0.005) return vec4(0.0);
  vec2 uv = dir.xz / (dir.y + 0.12) * 1.6;
  uv += vec2(uSkyTime * 0.006, uSkyTime * 0.002);
  float n = fbm2(uv * 0.7);
  float n2 = fbm2(uv * 2.1 + 3.0);
  float cover = smoothstep(0.47, 0.78, n * 0.8 + n2 * 0.3);
  cover *= smoothstep(0.005, 0.18, dir.y);
  float sd = max(dot(dir, uSunDir), 0.0);
  float edge = smoothstep(0.75, 0.3, n2) ;
  vec3 c = mix(uCloudShade, uCloudLit, 0.45 + 0.55 * edge);
  c += uSunGlow * pow(sd, 10.0) * 0.8 * (1.0 - cover);
  float md = max(dot(dir, uMoonDir), 0.0);
  c += vec3(0.6, 0.68, 0.9) * pow(md, 12.0) * 0.35 * uMoon * edge;
  return vec4(c, cover * 0.88);
}

vec3 skyColor(vec3 dir, bool withStars) {
  vec3 col = skyGradient(dir);
  if (withStars && uStars > 0.001 && dir.y > 0.0) {
    float s = starLayer(dir, 180.0, 0.11) + starLayer(dir, 420.0, 0.08) * 0.7;
    // a faint milky way band
    vec3 band = normalize(vec3(0.3, 0.45, -1.0));
    float mw = exp(-pow(dot(dir, normalize(cross(band, vec3(0.0, 1.0, 0.2)))) * 3.2, 2.0));
    float mwn = fbm2(dir.xz * 9.0 / (dir.y + 0.3));
    col += vec3(0.5, 0.52, 0.8) * mw * mwn * 0.11 * uStars;
    s += starLayer(dir, 700.0, 0.12 * mw) * 0.8;
    col += vec3(1.0, 0.95, 0.88) * s * uStars * smoothstep(0.0, 0.25, dir.y) * 1.6;
  }
  // moon disc
  float md = dot(dir, uMoonDir);
  float rad = 0.028;
  float a = acos(clamp(md, -1.0, 1.0));
  if (uMoon > 0.001 && a < rad * 1.4) {
    vec3 t1 = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
    vec3 t2 = cross(t1, uMoonDir);
    vec2 q = vec2(dot(dir, t1), dot(dir, t2)) / rad;
    float disk = smoothstep(1.0, 0.96, length(q));
    float maria = fbm2(q * 2.2 + 4.0);
    vec3 moonCol = vec3(1.0, 0.97, 0.9) * (0.85 - 0.35 * smoothstep(0.45, 0.7, maria));
    float limb = sqrt(max(0.0, 1.0 - dot(q, q)));
    col = mix(col, moonCol * (0.55 + 0.45 * limb) * 3.2, disk * uMoon);
  }
  // sun disc
  float sd = dot(dir, uSunDir);
  col += uSunGlow * smoothstep(0.99955, 0.9998, sd) * uSunDisk * smoothstep(-0.02, 0.01, dir.y);
  return col;
}
