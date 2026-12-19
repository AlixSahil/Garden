import { useEffect, useRef, useState } from 'react'
import { X, MousePointerClick, Sparkles, Lock, Compass } from 'lucide-react'
import { useGarden, live } from '../../store/gardenStore'
import { CHAPTERS } from '../../animation/cameraDirector'
import { FLOWER_INFO } from '../Flowers/flowerInfo'
import { visitSpecies } from '../Camera/CameraDirector'

// a swatch colour per species for the herbarium and hover label
export const SWATCH = {
  sunflower: '#f6b51e', wildSunflower: '#f2c94c', sunflowerBud: '#9cbf4a', rose: '#d81e3c', peony: '#f7a1b8',
  tulip: '#f2683c', lavender: '#9d7be0', daisy: '#f6f1e4', marigold: '#f59a12', anemone: '#e8ecff', cosmos: '#f06aac',
  poppy: '#e8241a', cornflower: '#3a62f0', iris: '#7552e6', dahlia: '#e3346e', foxglove: '#d66fb0', bluebell: '#6a7cf5', forgetMeNot: '#8ab8ff',
}
const ORDER = Object.keys(FLOWER_INFO)

/** Fly to an undiscovered species (or any, once all are found). */
export function findNewFlower() {
  const g = useGarden.getState()
  const left = ORDER.filter((k) => !g.discovered.includes(k))
  const pool = left.length ? left : ORDER
  const key = pool[Math.floor(Math.random() * pool.length)]
  if (!visitSpecies(key)) g.notify('Nothing nearby', 'Try again from the path')
}

/** Chapter titles that drift in and out as the film moves between scenes. */
export function ChapterTitle() {
  const chapter = useGarden((s) => s.chapter)
  const mode = useGarden((s) => s.mode)
  const stage = useGarden((s) => s.stage)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (chapter < 0) return
    setVisible(true)
    const id = setTimeout(() => setVisible(false), chapter === 0 ? 3600 : 3800)
    return () => clearTimeout(id)
  }, [chapter])
  if (stage !== 'experience' || mode !== 'cinematic' || chapter < 0) return null
  const c = CHAPTERS[chapter]
  return (
    <div className={`chapter ${visible ? 'is-visible' : ''}`} key={chapter}>
      <span className="chapter__num">{c.numeral}</span>
      <span className="chapter__title">{c.title}</span>
    </div>
  )
}

/** The closing card after the film. */
export function EndCard({ onReplay, onMode }) {
  const done = useGarden((s) => s.cinematicDone)
  const mode = useGarden((s) => s.mode)
  if (!done || mode !== 'cinematic') return null
  return (
    <div className="endcard">
      <p className="endcard__line">Every garden is a love letter, written slowly.</p>
      <div className="endcard__actions">
        <button className="pill pill--primary" onClick={onReplay}>
          Watch again
        </button>
        <button className="pill" onClick={() => onMode('explore')}>
          Explore the garden
        </button>
      </div>
    </div>
  )
}

/** Botanical card for the selected flower. */
export function FlowerCard() {
  const selected = useGarden((s) => s.selected)
  const select = useGarden((s) => s.select)
  const found = useGarden((s) => s.discovered.length)
  const hidden = useGarden((s) => s.uiHidden)
  const [last, setLast] = useState(null)
  useEffect(() => {
    if (selected) setLast(selected)
  }, [selected])
  const info = last?.info
  if (!info) return null
  return (
    <aside className={`flowercard ${selected && !hidden ? 'is-open' : ''}`} aria-live="polite">
      <span className="flowercard__swatch" style={{ background: SWATCH[last.infoKey] }} />
      <button className="flowercard__close" onClick={() => select(null)} aria-label="Close and return to the path">
        <X size={16} strokeWidth={1.6} />
      </button>
      <p className="flowercard__eyebrow">Botanical note</p>
      <h2 className="flowercard__name">{info.name}</h2>
      <p className="flowercard__latin">{info.latin}</p>
      <p className="flowercard__desc">{info.description}</p>
      <p className="flowercard__meaning">{info.meaning}</p>
      <div className="flowercard__actions">
        <button className="flowercard__back" onClick={() => select(null)}>
          Return to the path
        </button>
        <button className="flowercard__next" onClick={findNewFlower}>
          <Compass size={14} strokeWidth={1.6} /> {found < ORDER.length ? 'Find a new flower' : 'Another flower'}
        </button>
      </div>
      <p className="flowercard__count">
        {found} of {ORDER.length} species in your herbarium
      </p>
    </aside>
  )
}

/** Hover label + first-time explore hints. */
export function ExploreHints() {
  const mode = useGarden((s) => s.mode)
  const stage = useGarden((s) => s.stage)
  const hovered = useGarden((s) => s.hovered)
  const selected = useGarden((s) => s.selected)
  const hidden = useGarden((s) => s.uiHidden)
  const [hint, setHint] = useState(false)
  const label = useRef()
  // the hover label floats beside the cursor, eased so it never jitters
  useEffect(() => {
    let raf
    const p = { x: innerWidth / 2, y: innerHeight / 2 }
    const loop = () => {
      const tx = (live.pointer.x * 0.5 + 0.5) * innerWidth + 18
      const ty = (-live.pointer.y * 0.5 + 0.5) * innerHeight - 14
      p.x += (tx - p.x) * 0.3
      p.y += (ty - p.y) * 0.3
      if (label.current) label.current.style.transform = `translate3d(${Math.min(p.x, innerWidth - 260)}px, ${p.y}px, 0) translateY(-100%)`
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [])
  useEffect(() => {
    if (mode !== 'explore' || stage !== 'experience') return
    setHint(true)
    const id = setTimeout(() => setHint(false), 8000)
    return () => clearTimeout(id)
  }, [mode, stage])
  if (mode !== 'explore' || stage !== 'experience') return null
  return (
    <>
      <div className={`hint ${hint && !selected ? 'is-visible' : ''}`}>
        <MousePointerClick size={15} strokeWidth={1.6} />
        <span>Scroll or W/S to wander · drag to look · click a flower to meet it · B for your herbarium</span>
      </div>
      <div ref={label} className={`hoverlabel ${hovered && !selected && !hidden ? 'is-visible' : ''}`}>
        {hovered && (
          <>
            <span className="hoverlabel__dot" style={{ background: SWATCH[hovered] }} />
            <span className="hoverlabel__name">{FLOWER_INFO[hovered]?.name}</span>
            <span className="hoverlabel__latin">{FLOWER_INFO[hovered]?.latin}</span>
          </>
        )}
      </div>
    </>
  )
}

/** The herbarium: every species in the garden, the ones you've met and the ones still hidden. */
export function Herbarium() {
  const panel = useGarden((s) => s.panel)
  const mode = useGarden((s) => s.mode)
  const discovered = useGarden((s) => s.discovered)
  const set = useGarden((s) => s.set)
  const open = panel === 'herbarium' && mode === 'explore'
  const visit = (k) => {
    set({ panel: null })
    if (!visitSpecies(k)) useGarden.getState().notify('Nothing nearby', 'Try again from the path')
  }
  return (
    <aside className={`herbarium ${open ? 'is-open' : ''}`} aria-hidden={!open} aria-label="Herbarium">
      <header className="herbarium__head">
        <div>
          <p className="flowercard__eyebrow">Your herbarium</p>
          <h2 className="herbarium__title">
            {discovered.length} <span>of {ORDER.length} species</span>
          </h2>
        </div>
        <button className="flowercard__close" onClick={() => set({ panel: null })} aria-label="Close herbarium" tabIndex={open ? 0 : -1}>
          <X size={16} strokeWidth={1.6} />
        </button>
      </header>
      <div className="herbarium__bar">
        <div style={{ transform: `scaleX(${discovered.length / ORDER.length})` }} />
      </div>
      <ul className="herbarium__list">
        {ORDER.map((k) => {
          const known = discovered.includes(k)
          const info = FLOWER_INFO[k]
          return (
            <li key={k}>
              <button className={`herbarium__item ${known ? 'is-known' : ''}`} onClick={() => visit(k)} tabIndex={open ? 0 : -1}>
                <span className="herbarium__dot" style={{ background: known ? SWATCH[k] : 'transparent', borderColor: SWATCH[k] }} />
                <span className="herbarium__text">
                  <span className="herbarium__name">{known ? info.name : 'Undiscovered'}</span>
                  <span className="herbarium__latin">{known ? info.latin : 'Click to be guided to it'}</span>
                </span>
                {known ? <Sparkles size={13} strokeWidth={1.6} /> : <Lock size={13} strokeWidth={1.6} />}
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

/** Small transient notifications (discoveries, photos, quality changes). */
export function Toast() {
  const toast = useGarden((s) => s.toast)
  const [shown, setShown] = useState(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!toast) return
    setShown(toast)
    setVisible(true)
    const id = setTimeout(() => setVisible(false), 3400)
    return () => clearTimeout(id)
  }, [toast])
  if (!shown) return null
  return (
    <div className={`toast ${visible ? 'is-visible' : ''}`} role="status">
      <Sparkles size={15} strokeWidth={1.6} />
      <span className="toast__title">{shown.title}</span>
      {shown.text && <span className="toast__text">{shown.text}</span>}
    </div>
  )
}

const SHORTCUTS = [
  ['Scroll · W / S · ↑ ↓', 'Wander along the path'],
  ['Drag · A / D · ← →', 'Look around'],
  ['Click', 'Meet a flower'],
  ['B', 'Open your herbarium'],
  ['1 · 2 · 3', 'Day · sunset · night'],
  ['C', 'Save a photo'],
  ['H', 'Hide / show the interface'],
  ['E', 'Switch cinematic / explore'],
  ['R', 'Replay the film'],
  ['M · F', 'Sound · fullscreen'],
  ['Esc', 'Close / return to the path'],
]

export function HelpSheet() {
  const panel = useGarden((s) => s.panel)
  const set = useGarden((s) => s.set)
  if (panel !== 'help') return null
  return (
    <div className="helpsheet" onClick={() => set({ panel: null })}>
      <div className="helpsheet__card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Keyboard shortcuts">
        <button className="flowercard__close" onClick={() => set({ panel: null })} aria-label="Close">
          <X size={16} strokeWidth={1.6} />
        </button>
        <p className="flowercard__eyebrow">Ways to wander</p>
        <h2 className="herbarium__title">Shortcuts</h2>
        <dl className="helpsheet__list">
          {SHORTCUTS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}

/** A brief note when the interface is hidden, so nobody gets lost. */
export function HiddenNote() {
  const hidden = useGarden((s) => s.uiHidden)
  const stage = useGarden((s) => s.stage)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!hidden) return setShow(false)
    setShow(true)
    const id = setTimeout(() => setShow(false), 2200)
    return () => clearTimeout(id)
  }, [hidden])
  if (stage !== 'experience') return null
  return <div className={`hiddennote ${show ? 'is-visible' : ''}`}>Press H to bring the interface back</div>
}
