import { useEffect } from 'react'
import { useGarden, live } from '../../store/gardenStore'
import { audio } from './audioEngine'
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
  useEffect(() => {
    if (selected) audio.cue('select')
  }, [selected])

  useEffect(() => {
    const id = setInterval(() => {
      const night = U.uNight.value
      audio.setEnvironment(Math.max(0, 1 - night * 1.4) * live.reveal, night)
    }, 250)
    const vis = () => {
      if (!audio.ctx) return
      if (document.hidden) audio.ctx.suspend()
      else if (useGarden.getState().sound) audio.ctx.resume()
    }
    document.addEventListener('visibilitychange', vis)
    return () => (clearInterval(id), document.removeEventListener('visibilitychange', vis))
  }, [])
  return null
}
