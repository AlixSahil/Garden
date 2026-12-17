// SCENE IV — THE MAGICAL TRANSFORMATION (18.8–25.2s)
// The sun sinks behind the lake; the sky slides from gold through rose and violet to
// blue hour; stars, the moon, glowing sunflower hearts and the first fireflies arrive.
import { live } from '../store/gardenStore'
import { emit } from '../animation/events'

export function transformationTimeline(tl) {
  tl.to(live, { tod: 0.86, duration: 6.6, ease: 'sine.inOut' }, 18.6)
  tl.to(live, { fireflies: 1, duration: 4, ease: 'sine.inOut' }, 20.8)
  tl.call(() => emit('cue', 'dusk'), null, 19.0)
  tl.call(() => emit('cue', 'stars'), null, 22.5)
}
