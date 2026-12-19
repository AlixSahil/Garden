import { create } from 'zustand'
import { detectQuality, prefersReducedMotion } from '../utils/performance'

const STORE_KEY = 'everbloom:herbarium'
const loadDiscovered = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '[]')
  } catch {
    return []
  }
}
const saveDiscovered = (list) => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(list))
  } catch {
    /* private mode: discoveries just aren't remembered */
  }
}
let toastId = 0

/**
 * React-facing application state. Only low-frequency changes live here
 * (mode switches, selections, chapter changes) — never per-frame values.
 */
export const useGarden = create((set, get) => ({
  stage: 'intro', // 'intro' | 'experience'
  mode: 'cinematic', // 'cinematic' | 'explore'
  ready: false,
  sound: true,
  quality: detectQuality(),
  reducedMotion: prefersReducedMotion(),
  timeOfDay: 'day', // explore-mode target: 'day' | 'sunset' | 'night' | number 0..1 (slider)
  chapter: -1,
  cinematicDone: false,
  replayToken: 0,
  selected: null, // { key, species, position:[x,y,z], normal:[x,y,z], scale }
  hovered: null, // species key under the cursor
  uiIdle: false,
  uiHidden: false, // H: hide every overlay for a clean view
  panel: null, // 'herbarium' | 'help' | null
  discovered: loadDiscovered(), // info keys the visitor has met
  toast: null, // { id, title, text }
  musicName: null, // name of the background song, if one is loaded
  autoQuality: true, // false once the visitor picks a preset themselves

  set: (partial) => set(partial),
  enter: () => set({ stage: 'experience', mode: 'cinematic', cinematicDone: false, chapter: 0 }),
  setMode: (mode) => {
    if (get().mode === mode) return
    set({ mode, selected: null, hovered: null, cinematicDone: false, ...(mode === 'cinematic' ? { replayToken: get().replayToken + 1, chapter: 0 } : {}) })
  },
  replay: () => set({ mode: 'cinematic', selected: null, cinematicDone: false, chapter: 0, replayToken: get().replayToken + 1 }),
  select: (selected) => {
    set({ selected })
    const key = selected?.infoKey
    if (key && !get().discovered.includes(key)) {
      const discovered = [...get().discovered, key]
      saveDiscovered(discovered)
      set({ discovered })
      get().notify('Added to your herbarium', selected.info?.name)
    }
  },
  notify: (title, text) => set({ toast: { id: ++toastId, title, text } }),
  resetHerbarium: () => (saveDiscovered([]), set({ discovered: [] })),
}))

/**
 * Mutable per-frame state shared between the timeline, the camera director, shaders
 * and audio. Mutated freely inside useFrame / GSAP; never triggers React renders.
 */
export const live = {
  time: 0,
  // cinematic master clock (seconds into the 35s film)
  cineT: 0,
  // 0 = bright afternoon … 0.35 golden hour … 0.6 sunset … 0.8 blue hour … 1 night
  tod: 0.22,
  // scene reveal from black (awakening)
  reveal: 1,
  // seconds since the blooming wave started (large = everything open)
  bloomTime: 999,
  // awakening sequence 0..1 phases
  awakenGather: 0,
  awakenGrow: 1,
  awakenOpen: 1,
  awakenFade: 1,
  // fireflies → "FOR YOU"
  gather: 0,
  fireflies: 0,
  // depth of field
  focus: { x: 0, y: 1, z: 0 },
  bokeh: 0,
  // pollen / petals intensity
  petalBurst: 0,
  // pointer in NDC
  pointer: { x: 0, y: 0, active: false },
  // camera world position, mirrored for audio & LOD
  camPos: { x: 0, y: 5, z: 20 },
  exposure: 1,
  fade: 1,
}
