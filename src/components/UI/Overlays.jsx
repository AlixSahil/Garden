import { useEffect, useState } from 'react'
import { X, MousePointerClick } from 'lucide-react'
import { useGarden } from '../../store/gardenStore'
import { CHAPTERS } from '../../animation/cameraDirector'
import { FLOWER_INFO } from '../Flowers/flowerInfo'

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
  const [last, setLast] = useState(null)
  useEffect(() => {
    if (selected) setLast(selected)
  }, [selected])
  const info = last?.info
  if (!info) return null
  return (
    <aside className={`flowercard ${selected ? 'is-open' : ''}`} aria-live="polite">
      <button className="flowercard__close" onClick={() => select(null)} aria-label="Close and return to the path">
        <X size={16} strokeWidth={1.6} />
      </button>
      <p className="flowercard__eyebrow">Botanical note</p>
      <h2 className="flowercard__name">{info.name}</h2>
      <p className="flowercard__latin">{info.latin}</p>
      <p className="flowercard__desc">{info.description}</p>
      <p className="flowercard__meaning">{info.meaning}</p>
      <button className="flowercard__back" onClick={() => select(null)}>
        Return to the path
      </button>
    </aside>
  )
}

/** Hover label + first-time explore hints. */
export function ExploreHints() {
  const mode = useGarden((s) => s.mode)
  const stage = useGarden((s) => s.stage)
  const hovered = useGarden((s) => s.hovered)
  const selected = useGarden((s) => s.selected)
  const [hint, setHint] = useState(false)
  useEffect(() => {
    if (mode !== 'explore' || stage !== 'experience') return
    setHint(true)
    const id = setTimeout(() => setHint(false), 6500)
    return () => clearTimeout(id)
  }, [mode, stage])
  if (mode !== 'explore' || stage !== 'experience') return null
  return (
    <>
      <div className={`hint ${hint && !selected ? 'is-visible' : ''}`}>
        <MousePointerClick size={15} strokeWidth={1.6} />
        <span>Scroll to wander · drag to look around · click a flower to meet it</span>
      </div>
      <div className={`hoverlabel ${hovered && !selected ? 'is-visible' : ''}`}>{hovered ? FLOWER_INFO[hovered]?.name : ''}</div>
    </>
  )
}
