// Samples the target points for the finale: the words "FOR YOU" and a heart around them.
import * as THREE from 'three'
import { RNG } from '../../utils/random'

export function sampleMessage({ text = 'FOR YOU', textPoints = 700, heartPoints = 380, width = 12.5 }) {
  const rng = new RNG('message')
  const W = 1200
  const H = 300
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '600 210px "Cormorant Garamond", "Playfair Display", Georgia, serif'
  // letter-spaced rendering
  const letters = text.split('')
  const spacing = 26
  const widths = letters.map((l) => ctx.measureText(l).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (letters.length - 1)
  let x = (W - total) / 2
  letters.forEach((l, i) => {
    ctx.fillText(l, x + widths[i] / 2, H / 2 + 8)
    x += widths[i] + spacing
  })
  const img = ctx.getImageData(0, 0, W, H).data
  const filled = []
  for (let y = 0; y < H; y += 3)
    for (let xx = 0; xx < W; xx += 3) if (img[(y * W + xx) * 4] > 140) filled.push([xx, y])
  const pts = []
  const scale = width / Math.max(1, total)
  for (let i = 0; i < textPoints && filled.length; i++) {
    const [px, py] = filled[Math.floor(rng.random() * filled.length)]
    pts.push(new THREE.Vector3((px - W / 2) * scale, -(py - H / 2) * scale + 0.6, rng.range(-0.15, 0.15)))
  }
  // heart outline (classic parametric heart), a soft double stroke
  const hs = width / 28
  for (let i = 0; i < heartPoints; i++) {
    const t = (i / heartPoints) * Math.PI * 2 + rng.range(-0.004, 0.004)
    const hx = 16 * Math.pow(Math.sin(t), 3)
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    const j = rng.gauss(0, 0.12)
    pts.push(new THREE.Vector3(hx * hs * 1.12 + j, (hy + 3.2) * hs * 1.12 + j, rng.range(-0.25, 0.25)))
  }
  return { points: pts, textCount: Math.min(textPoints, pts.length - heartPoints) }
}
