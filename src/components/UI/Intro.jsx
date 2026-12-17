import { useEffect, useState } from 'react'
import { useGarden } from '../../store/gardenStore'

/** Opening title card over the softly lit night garden. */
export default function Intro({ onEnter }) {
  const ready = useGarden((s) => s.ready)
  const stage = useGarden((s) => s.stage)
  const [leaving, setLeaving] = useState(false)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setShown(true), 60)
    return () => clearTimeout(id)
  }, [])
  if (stage !== 'intro' && !leaving) return null

  const enter = (mode) => {
    if (!ready || leaving) return
    setLeaving(true)
    onEnter(mode)
    setTimeout(() => setLeaving(false), 1600)
  }

  return (
    <div className={`intro ${shown ? 'is-shown' : ''} ${leaving ? 'is-leaving' : ''}`}>
      <div className="intro__veil" />
      <div className="intro__content">
        <p className="intro__eyebrow">An interactive botanical dream</p>
        <h1 className="intro__title" aria-label="Everbloom">
          {'EVERBLOOM'.split('').map((c, i) => (
            <span key={i} style={{ transitionDelay: `${0.25 + i * 0.07}s` }}>
              {c}
            </span>
          ))}
        </h1>
        <p className="intro__subtitle">A Garden Beyond Time</p>
        <div className="intro__rule" />
        <p className="intro__quote">“Somewhere between dreams and nature, a world of endless blooms awaits.”</p>
        <button className="intro__enter" onClick={() => enter('cinematic')} disabled={!ready}>
          <span>{ready ? 'Enter the Garden' : 'The garden is growing…'}</span>
        </button>
        <button className="intro__secondary" onClick={() => enter('explore')} disabled={!ready}>
          or wander freely
        </button>
        <p className="intro__note">Best with sound · headphones recommended</p>
      </div>
    </div>
  )
}
