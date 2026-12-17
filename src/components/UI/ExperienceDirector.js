// Orchestrates the high-level flow: intro → film → explore, replays and mode switches.
// Keeps every transition soft: a curtain fade or a tween of the shared live state.
import gsap from 'gsap'
import { live, useGarden } from '../../store/gardenStore'
import { createCinematicTimeline } from '../../animation/cinematicTimeline'
import { BLOOM_ALL_OPEN } from '../../animation/bloomingController'
import { audio } from '../Audio/audioEngine'

let timeline = null
let curtainEl = null
export const setCurtain = (el) => (curtainEl = el)
const curtain = (down) => curtainEl?.classList.toggle('is-down', down)

function playFilm() {
  timeline?.kill()
  timeline = createCinematicTimeline()
  timeline.play(0)
}

function settleForExplore() {
  timeline?.kill()
  timeline = null
  gsap.killTweensOf(live)
  const tod = live.tod
  const preset = tod < 0.45 ? 'day' : tod < 0.8 ? 'sunset' : 'night'
  useGarden.getState().set({ timeOfDay: preset })
  const start = live.bloomTime < 0 ? 0 : live.bloomTime
  live.bloomTime = start
  gsap.to(live, { bloomTime: start + 10, duration: 4, ease: 'sine.inOut', onComplete: () => (live.bloomTime = BLOOM_ALL_OPEN) })
  gsap.to(live, { reveal: 1, awakenOpen: 1, awakenGrow: 1, awakenFade: 1, awakenGather: 1, gather: 0, fireflies: 0, petalBurst: 0.25, duration: 2.5, ease: 'sine.inOut' })
}

export function enterGarden(mode = 'cinematic') {
  const g = useGarden.getState()
  if (g.sound) audio.start()
  curtain(true)
  setTimeout(() => {
    if (mode === 'explore') {
      g.set({ stage: 'experience', mode: 'explore', chapter: -1, timeOfDay: 'day' })
      Object.assign(live, { reveal: 1, bloomTime: BLOOM_ALL_OPEN, awakenOpen: 1, awakenGrow: 1, awakenFade: 1, awakenGather: 1, gather: 0, fireflies: 0, tod: 0.24 })
    } else {
      g.enter()
      playFilm()
    }
    setTimeout(() => curtain(false), 120)
  }, 1000)
}

export function replay() {
  curtain(true)
  setTimeout(() => {
    useGarden.getState().replay()
    playFilm()
    setTimeout(() => curtain(false), 150)
  }, 900)
}

export function switchMode(mode) {
  const g = useGarden.getState()
  if (g.mode === mode) return
  if (mode === 'cinematic') return replay()
  g.setMode('explore')
  settleForExplore()
}

export function pauseFilm(paused) {
  if (!timeline) return
  paused ? timeline.pause() : timeline.resume()
}

/** Debug/inspection hook: jump the film to a moment (also handy for capturing stills). */
export function seekFilm(t, pause = true) {
  if (!timeline) {
    useGarden.getState().enter()
    timeline = createCinematicTimeline()
  }
  timeline.seek(t, false)
  pause ? timeline.pause() : timeline.play()
}
if (typeof window !== 'undefined') {
  window.__everbloom = { seek: seekFilm, enter: enterGarden, switchMode, live, store: useGarden }
}
