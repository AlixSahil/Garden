// Procedural plant geometry toolkit.
// Every petal is generated as a curved, cupped, optionally ruffled surface and tagged with
// its hinge point, hinge axis and "close angle" so the vertex shader can fold it shut (bud)
// or unfold it (bloom) individually.
import * as THREE from 'three'

const _v = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _nm = new THREE.Matrix3()

export class PlantBuilder {
  constructor() {
    this.pos = []
    this.col = []
    this.hinge = []
    this.axis = []
    this.close = []
    this.glow = []
    this.tint = []
    this.idx = []
  }
  get count() {
    return this.pos.length / 3
  }
  vertex(p, c, meta = {}) {
    const { hinge = [0, 0, 0], axis = [0, 0, 1], close = 0, glow = 0 } = meta
    this.pos.push(p[0], p[1], p[2])
    this.col.push(c[0], c[1], c[2])
    this.hinge.push(hinge[0], hinge[1], hinge[2])
    this.axis.push(axis[0], axis[1], axis[2])
    this.close.push(close)
    this.glow.push(glow)
    this.tint.push(1)
    return this.count - 1
  }
  /** Adds an (nu+1)×(nv+1) grid. fn(u, v) → { p:[x,y,z], c:[r,g,b] }, u,v ∈ [0,1]. */
  grid(nu, nv, fn, meta) {
    const start = this.count
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const { p, c } = fn(i / nu, j / nv)
        this.vertex(p, c, meta)
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = start + i * (nv + 1) + j
        const b = a + nv + 1
        this.idx.push(a, b, a + 1, b, b + 1, a + 1)
      }
    return start
  }
  tri(a, b, c) {
    this.idx.push(a, b, c)
  }
  /** Applies a Matrix4 to the positions (and hinge/axis metadata) of vertices [start, end). */
  transform(start, matrix, end = this.count) {
    _nm.setFromMatrix4(matrix)
    for (let i = start; i < end; i++) {
      _v.fromArray(this.pos, i * 3).applyMatrix4(matrix).toArray(this.pos, i * 3)
      _v.fromArray(this.hinge, i * 3).applyMatrix4(matrix).toArray(this.hinge, i * 3)
      _v.fromArray(this.axis, i * 3).applyMatrix3(_nm).normalize().toArray(this.axis, i * 3)
    }
  }
  setMeta(start, meta, end = this.count) {
    for (let i = start; i < end; i++) {
      if (meta.hinge) this.hinge.splice(i * 3, 3, ...meta.hinge)
      if (meta.axis) this.axis.splice(i * 3, 3, ...meta.axis)
      if (meta.close !== undefined) this.close[i] = meta.close
      if (meta.glow !== undefined) this.glow[i] = meta.glow
    }
  }
  /** Per-vertex tint mask: 1 = takes the instance colour (petals), 0 = keeps its own (greens). */
  setTint(start, value, end = this.count) {
    for (let i = start; i < end; i++) this.tint[i] = value
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('aHinge', new THREE.Float32BufferAttribute(this.hinge, 3))
    g.setAttribute('aAxis', new THREE.Float32BufferAttribute(this.axis, 3))
    g.setAttribute('aClose', new THREE.Float32BufferAttribute(this.close, 1))
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glow, 1))
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.tint, 1))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

// ── Shape profiles ─────────────────────────────────────────────────────────────
/** Width profile with widest point controlled by `peak` and a pointed tip. */
export const pointedProfile = (peak = 0.45, sharp = 0.8) => (u) => {
  const a = Math.log(0.5) / Math.log(peak)
  return Math.pow(Math.sin(Math.PI * Math.pow(Math.min(u, 0.999), a)), sharp)
}
/** Rounded "spoon" profile: narrow claw at the base, round tip. */
export const roundProfile = (claw = 0.25) => (u) => {
  const base = Math.min(1, Math.pow(u / claw, 0.6))
  const tip = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.55) / 0.45), 2.2)))
  return Math.max(0.04, base * tip)
}

const lerp = (a, b, t) => a + (b - a) * t
export const mixColor = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const hex = (h) => {
  const c = new THREE.Color(h)
  return [c.r, c.g, c.b]
}

/**
 * Adds one petal. Petal space: base at origin, grows along +X, width along Z, +Y is the
 * flower axis. The petal is then rotated by `theta` around Y and pushed out to radius r0.
 */
export function addPetal(b, o) {
  const {
    length = 0.1,
    width = 0.04,
    nu = 5,
    nv = 3,
    profile = pointedProfile(),
    elevation = 0.2, // start angle above horizontal (rad)
    curl = 0.2, // extra bend along the length (rad)
    cup = 0.25, // concavity across the width
    ruffle = 0,
    ruffleFreq = 9,
    twist = 0,
    roll = 0, // outward roll of the edges toward the tip (roses)
    theta = 0,
    r0 = 0,
    y0 = 0,
    close = 1.2, // fold angle for the closed bud
    glow = 0,
    color = () => [1, 1, 1],
    seed = 0,
    tint = 1,
  } = o
  const start = b.count
  const steps = 24
  // integrate the centre line
  const centre = []
  let cx = 0
  let cy = 0
  for (let s = 0; s <= steps; s++) {
    const u = s / steps
    const a = elevation + curl * u * u
    centre.push([cx, cy, a])
    cx += (Math.cos(a) * length) / steps
    cy += (Math.sin(a) * length) / steps
  }
  b.grid(nu, nv, (u, vv) => {
    const v = vv * 2 - 1
    const fi = Math.min(steps, Math.round(u * steps))
    const [px, py, a] = centre[fi]
    const w = width * 0.5 * profile(u)
    const tw = twist * u
    const nx = -Math.sin(a)
    const ny = Math.cos(a)
    const off = cup * v * v * w * 2 + ruffle * Math.sin(v * ruffleFreq + u * 7 + seed) * Math.abs(v) * w * u - roll * Math.pow(Math.abs(v), 3) * u * u * w * 2
    const z = v * w * Math.cos(tw)
    const yTw = v * w * Math.sin(tw)
    return {
      p: [px + nx * (off + yTw), py + ny * (off + yTw), z],
      c: color(u, v),
    }
  })
  _m.makeRotationY(theta).setPosition(r0 * Math.cos(theta), y0, -r0 * Math.sin(theta))
  // hinge metadata is set in petal space, then transformed with the petal
  b.setMeta(start, { hinge: [0, 0, 0], axis: [0, 0, 1], close, glow })
  b.transform(start, _m)
  if (tint !== 1) b.setTint(start, tint)
  return start
}

/** A domed disc (flower centre). colorFn(r) with r ∈ [0,1] from centre to rim. */
export function addDisk(b, { radius = 0.05, dome = 0.2, rings = 5, segs = 20, y = 0, color = () => [1, 1, 0], glow = 0, tint = 0 }) {
  const start = b.count
  b.grid(rings, segs, (u, v) => {
    const r = u * radius
    const a = v * Math.PI * 2
    const h = y + dome * radius * (1 - u * u)
    return { p: [Math.cos(a) * r, h, -Math.sin(a) * r], c: color(u, a) }
  }, { glow })
  b.setTint(start, tint)
  return start
}

/** A tube following spine(t) → [x,y,z], t ∈ [0,1]. */
export function addTube(b, { spine, radius = (t) => 0.01, segments = 8, radial = 5, color = () => [0.2, 0.5, 0.2], glow = 0, tint = 0 }) {
  const start = b.count
  const pts = []
  for (let i = 0; i <= segments; i++) pts.push(new THREE.Vector3(...spine(i / segments)))
  const tangents = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]
    const c = pts[Math.min(pts.length - 1, i + 1)]
    return c.clone().sub(a).normalize()
  })
  let ref = new THREE.Vector3(1, 0, 0)
  b.grid(segments, radial, (u, v) => {
    const i = Math.round(u * segments)
    const t = tangents[i]
    if (Math.abs(t.dot(ref)) > 0.95) ref = new THREE.Vector3(0, 0, 1)
    const nA = new THREE.Vector3().crossVectors(t, ref).normalize()
    const nB = new THREE.Vector3().crossVectors(t, nA).normalize()
    const a = v * Math.PI * 2
    const r = radius(u)
    const p = pts[i].clone().addScaledVector(nA, Math.cos(a) * r).addScaledVector(nB, Math.sin(a) * r)
    return { p: [p.x, p.y, p.z], c: color(u, v) }
  }, { glow })
  b.setTint(start, tint)
  return start
}

/**
 * A leaf with a folded midrib, arching droop and darker veins.
 * Placed at attach point `at`, pointing in direction `yaw` with an upward `pitch`.
 */
export function addLeaf(b, o) {
  const {
    length = 0.15,
    width = 0.05,
    nu = 6,
    nv = 4,
    at = [0, 0, 0],
    yaw = 0,
    pitch = 0.6,
    droop = 0.9,
    fold = 0.25,
    profile = pointedProfile(0.35, 0.9),
    base = [0.16, 0.42, 0.14],
    tip = [0.32, 0.58, 0.2],
    veins = 6,
    serrate = 0,
  } = o
  const start = b.count
  b.grid(nu, nv, (u, vv) => {
    const v = vv * 2 - 1
    const a = pitch - droop * u * u
    // integrate approx centre line analytically (small-angle friendly)
    const px = (length * (Math.sin(pitch) - Math.sin(a))) / Math.max(1e-3, droop * u + 1e-3) * u
    const along = length * u
    const cxp = Math.cos((pitch + a) * 0.5) * along
    const cyp = Math.sin((pitch + a) * 0.5) * along
    let w = width * 0.5 * profile(u)
    if (serrate) w *= 1 + serrate * Math.abs(Math.sin(u * 40))
    const z = v * w
    const y = cyp + Math.abs(v) * w * fold
    // veins: darker midrib + lateral veins
    const mid = Math.exp(-Math.abs(v) * 9)
    const lat = Math.pow(Math.abs(Math.sin((u * veins - Math.abs(v) * 0.9) * Math.PI)), 12) * (1 - mid)
    const shade = 1 - 0.22 * mid - 0.12 * lat
    const c = mixColor(base, tip, u * 0.7 + Math.abs(v) * 0.3)
    void px
    return { p: [cxp, y, z], c: [c[0] * shade + mid * 0.05, c[1] * shade + mid * 0.08, c[2] * shade] }
  })
  _m.makeRotationY(yaw).setPosition(at[0], at[1], at[2])
  b.transform(start, _m)
  b.setTint(start, o.tint ?? 0)
  return start
}

/** Low-poly elongated bump (seed, bud, floret) pointing along `dir`. */
export function addBump(b, { at, dir = [0, 1, 0], size = 0.004, height = 0.006, color = [0.3, 0.2, 0.1], tip = null, glow = 0, sides = 4, rot = 0, tint = 0 }) {
  const start = b.count
  const d = new THREE.Vector3(...dir).normalize()
  const t1 = new THREE.Vector3(1, 0, 0)
  if (Math.abs(d.dot(t1)) > 0.9) t1.set(0, 0, 1)
  const u = new THREE.Vector3().crossVectors(d, t1).normalize()
  const w = new THREE.Vector3().crossVectors(d, u).normalize()
  const base = []
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2
    const p = new THREE.Vector3(...at).addScaledVector(u, Math.cos(a) * size).addScaledVector(w, Math.sin(a) * size)
    base.push(b.vertex([p.x, p.y, p.z], color, { glow }))
  }
  const top = new THREE.Vector3(...at).addScaledVector(d, height)
  const ti = b.vertex([top.x, top.y, top.z], tip || color, { glow })
  for (let i = 0; i < sides; i++) b.tri(base[i], base[(i + 1) % sides], ti)
  if (tint) b.setTint(start, tint)
  return start
}
