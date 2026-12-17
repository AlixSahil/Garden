import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, Maximize, Minimize, RotateCcw, Sun, Sunset, Moon, SlidersHorizontal, Film, Compass } from 'lucide-react'
import { useGarden, live } from '../../store/gardenStore'
import { DURATION } from '../../animation/cameraDirector'
import { QUALITY } from '../../utils/performance'

function useFullscreen() {
  const [fs, setFs] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const f = () => setFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  const toggle = () => {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }
  return [fs, toggle]
}

function IconButton({ label, onClick, active, children }) {
  return (
    <button className={`hud__btn ${active ? 'is-active' : ''}`} onClick={onClick} aria-label={label} title={label}>
      {children}
    </button>
  )
}

export default function HUD({ onReplay, onMode }) {
  const stage = useGarden((s) => s.stage)
  const mode = useGarden((s) => s.mode)
  const sound = useGarden((s) => s.sound)
  const tod = useGarden((s) => s.timeOfDay)
  const quality = useGarden((s) => s.quality)
  const reduced = useGarden((s) => s.reducedMotion)
  const done = useGarden((s) => s.cinematicDone)
  const set = useGarden((s) => s.set)
  const [fs, toggleFs] = useFullscreen()
  const [menu, setMenu] = useState(false)
  const [idle, setIdle] = useState(false)
  const bar = useRef()

  // the timeline progress line is updated outside React
  useEffect(() => {
    let raf
    const loop = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, live.cineT / DURATION)})`
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [])

  // fade the interface away while the film plays and the mouse is still
  useEffect(() => {
    let id
    const wake = () => {
      setIdle(false)
      clearTimeout(id)
      id = setTimeout(() => setIdle(true), 2600)
    }
    wake()
    window.addEventListener('pointermove', wake)
    window.addEventListener('keydown', wake)
    return () => (clearTimeout(id), window.removeEventListener('pointermove', wake), window.removeEventListener('keydown', wake))
  }, [])

  if (stage !== 'experience') return null
  const hide = idle && mode === 'cinematic' && !done && !menu

  return (
    <div className={`hud ${hide ? 'is-idle' : ''}`}>
      <div className="hud__brand">
        <span className="hud__mark">EVERBLOOM</span>
        <span className="hud__tag">A Garden Beyond Time</span>
      </div>

      <div className="hud__dock" role="toolbar" aria-label="Garden controls">
        <div className="hud__seg">
          <button className={`hud__segbtn ${mode === 'cinematic' ? 'is-active' : ''}`} onClick={() => onMode('cinematic')}>
            <Film size={15} strokeWidth={1.6} /> <span>Cinematic</span>
          </button>
          <button className={`hud__segbtn ${mode === 'explore' ? 'is-active' : ''}`} onClick={() => onMode('explore')}>
            <Compass size={15} strokeWidth={1.6} /> <span>Explore</span>
          </button>
        </div>
        <span className="hud__divider" />
        {mode === 'explore' ? (
          <div className="hud__tod" role="radiogroup" aria-label="Time of day">
            <IconButton label="Day" active={tod === 'day'} onClick={() => set({ timeOfDay: 'day' })}>
              <Sun size={17} strokeWidth={1.6} />
            </IconButton>
            <IconButton label="Sunset" active={tod === 'sunset'} onClick={() => set({ timeOfDay: 'sunset' })}>
              <Sunset size={17} strokeWidth={1.6} />
            </IconButton>
            <IconButton label="Night" active={tod === 'night'} onClick={() => set({ timeOfDay: 'night' })}>
              <Moon size={17} strokeWidth={1.6} />
            </IconButton>
          </div>
        ) : (
          <IconButton label="Replay" onClick={onReplay}>
            <RotateCcw size={17} strokeWidth={1.6} />
          </IconButton>
        )}
        <span className="hud__divider" />
        <IconButton label={sound ? 'Mute sound' : 'Unmute sound'} onClick={() => set({ sound: !sound })}>
          {sound ? <Volume2 size={17} strokeWidth={1.6} /> : <VolumeX size={17} strokeWidth={1.6} />}
        </IconButton>
        <IconButton label={fs ? 'Exit fullscreen' : 'Fullscreen'} onClick={toggleFs}>
          {fs ? <Minimize size={17} strokeWidth={1.6} /> : <Maximize size={17} strokeWidth={1.6} />}
        </IconButton>
        <div className="hud__menuwrap">
          <IconButton label="Settings" active={menu} onClick={() => setMenu(!menu)}>
            <SlidersHorizontal size={17} strokeWidth={1.6} />
          </IconButton>
          {menu && (
            <div className="hud__menu">
              <p className="hud__menulabel">Quality</p>
              <div className="hud__chips">
                {Object.entries(QUALITY).map(([k, q]) => (
                  <button key={k} className={`hud__chip ${quality === k ? 'is-active' : ''}`} onClick={() => set({ quality: k })}>
                    {q.label}
                  </button>
                ))}
              </div>
              <label className="hud__toggle">
                <input type="checkbox" checked={reduced} onChange={(e) => set({ reducedMotion: e.target.checked })} />
                <span>Reduced motion</span>
              </label>
            </div>
          )}
        </div>
      </div>

      {mode === 'cinematic' && (
        <div className="hud__progress" aria-hidden>
          <div ref={bar} className="hud__progressbar" />
        </div>
      )}
    </div>
  )
}
