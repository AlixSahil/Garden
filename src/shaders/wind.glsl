// ── GPU wind ──────────────────────────────────────────────────────────
// Layered travelling waves + gust fronts sweeping across the valley, a small
// high-frequency flutter, and a soft push away from the visitor's cursor.
uniform float uTime;
uniform float uWind;
uniform vec3 uPointer;

vec2 windField(vec2 p, float t) {
  float gust = 0.55 + 0.45 * sin(t * 0.23 + p.x * 0.021 + p.y * 0.013);
  gust += 0.65 * pow(max(0.0, sin(t * 0.41 - p.x * 0.045 - p.y * 0.03)), 8.0);
  float w = sin(t * 1.25 + p.x * 0.31 + p.y * 0.19) * 0.55
          + sin(t * 2.10 + p.x * 0.83 - p.y * 0.57) * 0.22
          + sin(t * 0.63 - p.y * 0.11) * 0.45;
  vec2 dir = vec2(0.8, -0.6);
  return dir * (0.35 + w * 0.5) * gust * uWind
       + vec2(-dir.y, dir.x) * sin(t * 1.7 + p.x * 1.3 + p.y * 0.7) * 0.12 * uWind;
}

// Horizontal displacement for a point at normalised height k (0 root … 1 tip).
vec2 windBend(vec2 root, float k, float flex, float t) {
  vec2 d = windField(root, t) * flex * k * k;
  d += vec2(sin(t * 6.1 + root.x * 7.0), cos(t * 5.3 + root.y * 6.0)) * 0.012 * flex * k * uWind;
  vec2 dp = root - uPointer.xz;
  float dl = length(dp);
  d += (dl > 1e-3 ? dp / dl : vec2(0.0)) * uPointer.y * smoothstep(2.4, 0.0, dl) * 0.55 * k * flex;
  return d;
}
