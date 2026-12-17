// SCENE V — THE GRAND FINALE (25.2–35s)
// The camera rises over the moonlit garden; thousands of fireflies lift from the flowers
// and write a message inside a glowing heart.
import { live } from '../store/gardenStore'
import { emit } from '../animation/events'

export function finaleTimeline(tl) {
  tl.to(live, { tod: 1, duration: 6, ease: 'sine.inOut' }, 25.2)
  tl.to(live, { gather: 1, duration: 5.2, ease: 'power1.inOut' }, 26.2)
  tl.call(() => emit('cue', 'gather'), null, 26.4)
  tl.call(() => emit('cue', 'message'), null, 30.2)
}
