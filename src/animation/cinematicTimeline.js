// The 35-second film as a single GSAP timeline. Every scene contributes tweens on the
// shared `live` state; the camera director, shaders and audio simply read that state.
import gsap from 'gsap'
import { live, useGarden } from '../store/gardenStore'
import { DURATION, CHAPTERS } from './cameraDirector'
import { BLOOM_ALL_CLOSED } from './bloomingController'
import { emit } from './events'
import { awakeningTimeline } from '../scenes/AwakeningScene'
import { goldenGardenTimeline } from '../scenes/GoldenGardenScene'
import { bloomingTimeline } from '../scenes/BloomingScene'
import { transformationTimeline } from '../scenes/TransformationScene'
import { finaleTimeline } from '../scenes/FinaleScene'

export function resetForCinematic() {
  gsap.killTweensOf(live)
  Object.assign(live, {
    cineT: 0,
    tod: 0.26,
    reveal: 0,
    bloomTime: BLOOM_ALL_CLOSED,
    awakenGather: 0,
    awakenGrow: 0.93,
    awakenOpen: 0,
    awakenFade: 0,
    gather: 0,
    fireflies: 0,
    petalBurst: 0,
  })
}

export function createCinematicTimeline() {
  resetForCinematic()
  const tl = gsap.timeline({
    paused: true,
    onComplete: () => useGarden.getState().set({ cinematicDone: true }),
  })
  tl.to(live, { cineT: DURATION, duration: DURATION, ease: 'none' }, 0)
  awakeningTimeline(tl)
  goldenGardenTimeline(tl)
  bloomingTimeline(tl)
  transformationTimeline(tl)
  finaleTimeline(tl)
  CHAPTERS.forEach((c, i) => tl.call(() => (useGarden.getState().set({ chapter: i }), emit('chapter', i)), null, c.t))
  return tl
}
