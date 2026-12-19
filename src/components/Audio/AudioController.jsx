import { useEffect } from 'react'
import { useGarden, live } from '../../store/gardenStore'
import { audio } from './audioEngine'
import { loadSong } from './musicStore'
import { on } from '../../animation/events'
import { U } from '../../shaders/uniforms'

/** Bridges application state to the sound engine (outside the render loop). */
export default function AudioController() {
  const sound = useGarden((s) => s.sound)
  const stage = useGarden((s) => s.stage)
  const selected = useGarden((s) => s.selected)

  useEffect(() => {
    audio.setMuted(!sound)
    if (sound && stage === 'experience') audio.start()
  }, [sound, stage])

  useEffect(() => on('cue', (name) => audio.cue(name)), [])

  // site-owner music: if public/music/background.mp3 (or .m4a/.ogg) is deployed, it plays by default.
  // The content-type check matters: SPA hosts answer missing files with index.html.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      // a song this visitor picked before, remembered in this browser
      const saved = await loadSong()
      if (cancelled) return
      if (saved?.blob) {
        audio.setMusic(URL.createObjectURL(saved.blob))
        useGarden.getState().set({ musicName: saved.name || 'Your song' })
        return
      }
      for (const name of ['background.mp3', 'background.m4a', 'background.ogg']) {
        try {
          const r = await fetch(`/music/${name}`, { method: 'HEAD' })
          if (cancelled) return
          if (r.ok && /^audio\//.test(r.headers.get('content-type') || '')) {
            if (!useGarden.getState().musicName) {
              audio.setMusic(`/music/${name}`)
              useGarden.getState().set({ musicName: 'Garden soundtrack' })
            }
            return
          }
        } catch {
          /* offline or blocked: ambience only */
        }
      }
    })()
    return () => (cancelled = true)
  }, [])
  useEffect(() => {
    if (selected) audio.cue('select')
  }, [selected])

  useEffect(() => {
    const id = setInterval(() => {
      const night = U.uNight.value
      audio.setEnvironment(Math.max(0, 1 - night * 1.4) * live.reveal, night)
    }, 250)
    const vis = () => {
      audio.pauseForHidden(document.hidden)
      if (!audio.ctx) return
      if (document.hidden) audio.ctx.suspend()
      else if (useGarden.getState().sound) audio.ctx.resume()
    }
    document.addEventListener('visibilitychange', vis)
    return () => (clearInterval(id), document.removeEventListener('visibilitychange', vis))
  }, [])
  return null
}
