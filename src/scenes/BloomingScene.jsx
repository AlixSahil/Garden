// SCENE III — THE BLOOMING MOMENT (12.8–18.8s)
// A wave of blooming rolls outward through the beds; petals lift into the air,
// the light warms and the lens goes macro.
import { live } from '../store/gardenStore'
import { emit } from '../animation/events'

export function bloomingTimeline(tl) {
  tl.fromTo(live, { bloomTime: 0 }, { bloomTime: 22.2, duration: 22.2, ease: 'none', immediateRender: false }, 12.8)
  tl.to(live, { petalBurst: 1, duration: 2.5, ease: 'sine.out' }, 13.2)
  tl.to(live, { tod: 0.42, duration: 6, ease: 'sine.inOut' }, 12.8)
  tl.to(live, { petalBurst: 0.35, duration: 4, ease: 'sine.inOut' }, 18.5)
  tl.call(() => emit('cue', 'bloomWave'), null, 13.0)
}
