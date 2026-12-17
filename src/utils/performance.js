// Quality presets & device heuristics. Everything expensive in the garden scales from here.

export const QUALITY = {
  low: {
    label: 'Low',
    dpr: [0.6, 1],
    grassDensity: 0.42,
    flowerDensity: 0.45,
    sunflowerField: 0.45,
    shadows: false,
    shadowMapSize: 512,
    dof: false,
    trees: 0.6,
    particles: 0.45,
    fireflies: 650,
    heroSeeds: 520,
    msaa: 0,
  },
  medium: {
    label: 'Medium',
    dpr: [0.8, 1.5],
    grassDensity: 0.65,
    flowerDensity: 0.75,
    sunflowerField: 0.75,
    shadows: true,
    shadowMapSize: 1024,
    dof: true,
    trees: 0.85,
    particles: 0.75,
    fireflies: 1100,
    heroSeeds: 900,
    msaa: 0,
  },
  high: {
    label: 'High',
    dpr: [1, 2],
    grassDensity: 1,
    flowerDensity: 1,
    sunflowerField: 1,
    shadows: true,
    shadowMapSize: 2048,
    dof: true,
    trees: 1,
    particles: 1,
    fireflies: 1600,
    heroSeeds: 1400,
    msaa: 4,
  },
}

export function isMobileDevice() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100)
}

/** Picks a sensible starting preset; the user can override it from the settings menu. */
export function detectQuality() {
  if (typeof window === 'undefined') return 'medium'
  const q = new URLSearchParams(window.location.search).get('q')
  if (q && QUALITY[q]) return q
  if (isMobileDevice()) return 'low'
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')
    if (!gl) return 'low'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    if (/swiftshader|llvmpipe|software|basic render/i.test(renderer)) return 'low'
    if (/Intel|Mali|Adreno|PowerVR|Apple GPU/i.test(renderer) && !/Apple M\d/i.test(renderer)) return 'medium'
    const cores = navigator.hardwareConcurrency || 4
    return cores >= 8 ? 'high' : 'medium'
  } catch {
    return 'medium'
  }
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
