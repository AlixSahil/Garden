// Deterministic, seeded randomness. Every procedural decision in the garden flows
// through these helpers so the world is identical on every visit.

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Small seeded RNG with convenience helpers. */
export class RNG {
  constructor(seed = 1) {
    this.next = mulberry32(typeof seed === 'string' ? hashString(seed) : seed)
  }
  random() { return this.next() }
  range(a, b) { return a + (b - a) * this.next() }
  int(a, b) { return Math.floor(this.range(a, b + 1)) }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)] }
  chance(p) { return this.next() < p }
  sign() { return this.next() < 0.5 ? -1 : 1 }
  /** Approximately normal distribution (Box–Muller). */
  gauss(mean = 0, sd = 1) {
    const u = 1 - this.next()
    const v = this.next()
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }
  /** Weighted pick: items = [[value, weight], ...] */
  weighted(items) {
    let total = 0
    for (const [, w] of items) total += w
    let r = this.next() * total
    for (const [v, w] of items) {
      if ((r -= w) <= 0) return v
    }
    return items[items.length - 1][0]
  }
}

export function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
