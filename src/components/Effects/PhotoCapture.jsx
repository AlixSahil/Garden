import { useFrame, useThree } from '@react-three/fiber'

// Photo mode: grabs the frame right after post-processing has drawn it (same task, so the
// drawing buffer is still valid without preserveDrawingBuffer) and signs it.
let pending = null

/** Resolves with a JPEG Blob of the next rendered frame. */
export function requestPhoto() {
  return new Promise((resolve) => (pending = resolve))
}

export default function PhotoCapture() {
  const gl = useThree((s) => s.gl)
  useFrame(() => {
    if (!pending) return
    const resolve = pending
    pending = null
    const src = gl.domElement
    const c = document.createElement('canvas')
    c.width = src.width
    c.height = src.height
    const ctx = c.getContext('2d')
    ctx.drawImage(src, 0, 0)
    // a quiet signature in the corner
    const s = Math.max(12, Math.round(c.height * 0.022))
    ctx.font = `500 ${s}px "Cormorant Garamond", Georgia, serif`
    ctx.letterSpacing = `${Math.round(s * 0.35)}px`
    ctx.fillStyle = 'rgba(255, 248, 235, 0.78)'
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
    ctx.shadowBlur = s
    ctx.textAlign = 'right'
    ctx.fillText('EVERBLOOM', c.width - s * 1.6, c.height - s * 1.5)
    c.toBlob((b) => resolve(b), 'image/jpeg', 0.93)
  }, 10)
  return null
}
