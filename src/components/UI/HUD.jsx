import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, Maximize, Minimize, RotateCcw, Sun, Sunset, Moon, SlidersHorizontal, Film, Compass, BookOpen, Camera, Keyboard, Music, X } from 'lucide-react'
import { useGarden, live } from '../../store/gardenStore'
import { DURATION } from '../../animation/cameraDirector'
import { TOD_PRESETS } from '../../animation/environment'
import { QUALITY } from '../../utils/performance'
import { FLOWER_INFO } from '../Flowers/flowerInfo'
import { requestPhoto } from '../Effects/PhotoCapture'
import { audio } from '../Audio/audioEngine'
import { saveSong, clearSong } from '../Audio/musicStore'

export const SPECIES_TOTAL = Object.keys(FLOWER_INFO).length

/** Saves the current frame as a signed JPEG, with a soft shutter flash. */
export async function takePhoto() {
  const flash = document.querySelector('.flash')
  flash?.classList.remove('is-on')
  void flash?.offsetWidth
  flash?.classList.add('is-on')
  const blob = await requestPhoto()
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  a.href = url
  a.download = `everbloom-${stamp}.jpg`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  useGarden.getState().notify('Photo saved', 'A moment from the garden')
}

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

/** A continuous sky slider: drag from bright noon to deep night. */
function SkySlider() {
  const tod = useGarden((s) => s.timeOfDay)
  const set = useGarden((s) => s.set)
  const ref = useRef()
  // follow the sky while a preset glides, without re-rendering React every frame
  useEffect(() => {
    let raf
    const loop = () => {
      if (ref.current && document.activeElement !== ref.current) ref.current.value = String(live.tod)
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <input
      ref={ref}
      className="hud__slider"
      type="range"
      min="0.02"
      max="0.99"
      step="0.005"
      defaultValue={typeof tod === 'number' ? tod : TOD_PRESETS[tod]}
      aria-label="Time of day"
      onInput={(e) => set({ timeOfDay: parseFloat(e.target.value) })}
    />
  )
}

/** Settings section: play a song of your own under the garden (stays on this device). */
function MusicPicker() {
  const name = useGarden((s) => s.musicName)
  const set = useGarden((s) => s.set)
  const input = useRef()
  const urlRef = useRef(null)
  const choose = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = URL.createObjectURL(f)
    audio.setMusic(urlRef.current)
    const name = f.name.replace(/\.[^.]+$/, '')
    set({ musicName: name, sound: true })
    saveSong(f, name)
    e.target.value = ''
  }
  const clear = () => {
    audio.setMusic(null)
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    set({ musicName: null })
    clearSong()
  }
  return (
    <>
      <p className="hud__menulabel">Music</p>
      <div className="hud__music">
        <button className="hud__musicpick" onClick={() => input.current?.click()} title="Play an audio file from this device under the garden">
          <Music size={14} strokeWidth={1.6} />
          <span>{name || 'Choose a song…'}</span>
        </button>
        {name && (
          <button className="hud__musicclear" onClick={clear} aria-label="Remove song">
            <X size={13} strokeWidth={1.6} />
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="audio/*" hidden onChange={choose} />
    </>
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
  const panel = useGarden((s) => s.panel)
  const hidden = useGarden((s) => s.uiHidden)
  const found = useGarden((s) => s.discovered.length)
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

  // keyboard shortcuts for everything in the dock
  useEffect(() => {
    const onKey = (e) => {
      const g = useGarden.getState()
      if (g.stage !== 'experience' || e.metaKey || e.ctrlKey || e.altKey) return
      if (/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '') && e.target.type !== 'range') return
      const k = e.key.toLowerCase()
      const toggle = (p) => g.set({ panel: g.panel === p ? null : p })
      if (k === 'escape' && g.panel) g.set({ panel: null })
      else if (k === 'h') g.set({ uiHidden: !g.uiHidden })
      else if (k === '?' || k === '/') toggle('help')
      else if (k === 'b' && g.mode === 'explore') toggle('herbarium')
      else if (k === 'c') takePhoto()
      else if (k === 'm') g.set({ sound: !g.sound })
      else if (k === 'f') toggleFs()
      else if (k === 'e') onMode(g.mode === 'explore' ? 'cinematic' : 'explore')
      else if (k === 'r' && g.mode === 'cinematic') onReplay()
      else if (g.mode === 'explore' && (k === '1' || k === '2' || k === '3')) g.set({ timeOfDay: ['day', 'sunset', 'night'][+k - 1] })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onMode, onReplay])

  if (stage !== 'experience') return null
  const hide = (idle && mode === 'cinematic' && !done && !menu) || hidden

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
            <SkySlider />
          </div>
        ) : (
          <IconButton label="Replay" onClick={onReplay}>
            <RotateCcw size={17} strokeWidth={1.6} />
          </IconButton>
        )}
        <span className="hud__divider" />
        {mode === 'explore' && (
          <button className={`hud__btn hud__btn--count ${panel === 'herbarium' ? 'is-active' : ''}`} onClick={() => set({ panel: panel === 'herbarium' ? null : 'herbarium' })} aria-label={`Herbarium, ${found} of ${SPECIES_TOTAL} discovered`} title="Herbarium (B)">
            <BookOpen size={17} strokeWidth={1.6} />
            {found > 0 && <span className="hud__badge">{found}</span>}
          </button>
        )}
        <IconButton label="Save a photo (C)" onClick={takePhoto}>
          <Camera size={17} strokeWidth={1.6} />
        </IconButton>
        <IconButton label={sound ? 'Mute sound' : 'Unmute sound'} onClick={() => set({ sound: !sound })}>
          {sound ? <Volume2 size={17} strokeWidth={1.6} /> : <VolumeX size={17} strokeWidth={1.6} />}
        </IconButton>
        {/* iPhone Safari has no Fullscreen API: don't offer a button that does nothing */}
        {document.fullscreenEnabled && (
          <IconButton label={fs ? 'Exit fullscreen' : 'Fullscreen'} onClick={toggleFs}>
            {fs ? <Minimize size={17} strokeWidth={1.6} /> : <Maximize size={17} strokeWidth={1.6} />}
          </IconButton>
        )}
        <div className="hud__menuwrap">
          <IconButton label="Settings" active={menu} onClick={() => setMenu(!menu)}>
            <SlidersHorizontal size={17} strokeWidth={1.6} />
          </IconButton>
          {menu && (
            <div className="hud__menu">
              <p className="hud__menulabel">Quality</p>
              <div className="hud__chips">
                {Object.entries(QUALITY).map(([k, q]) => (
                  <button key={k} className={`hud__chip ${quality === k ? 'is-active' : ''}`} onClick={() => set({ quality: k, autoQuality: false })}>
                    {q.label}
                  </button>
                ))}
              </div>
              <MusicPicker />
              <label className="hud__toggle">
                <input type="checkbox" checked={reduced} onChange={(e) => set({ reducedMotion: e.target.checked })} />
                <span>Reduced motion</span>
              </label>
              <button className="hud__menulink" onClick={() => (setMenu(false), set({ panel: 'help' }))}>
                <Keyboard size={14} strokeWidth={1.6} /> Keyboard shortcuts
              </button>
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
