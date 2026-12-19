import { Suspense, useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import World from './World'
import Intro from './components/UI/Intro'
import HUD from './components/UI/HUD'
import { ChapterTitle, EndCard, FlowerCard, ExploreHints, Herbarium, Toast, HelpSheet, HiddenNote } from './components/UI/Overlays'
import AudioController from './components/Audio/AudioController'
import { enterGarden, replay, switchMode, setCurtain, pauseFilm } from './components/UI/ExperienceDirector'
import { useGarden } from './store/gardenStore'
import { QUALITY } from './utils/performance'

export default function App() {
  const qKey = useGarden((s) => s.quality)
  const q = QUALITY[qKey]
  const curtain = useRef()
  const declines = useRef(0)
  // sustained low frame-rate → step down one preset (never during the film, never after a manual choice)
  const onDecline = () => {
    const g = useGarden.getState()
    if (!g.autoQuality || (g.stage === 'experience' && g.mode === 'cinematic' && !g.cinematicDone)) return
    if (++declines.current < 2) return
    declines.current = 0
    const next = g.quality === 'high' ? 'medium' : g.quality === 'medium' ? 'low' : null
    if (!next) return
    g.set({ quality: next })
    if (g.stage === 'experience') g.notify('Smoothing things out', `Quality set to ${QUALITY[next].label}`)
  }
  useEffect(() => {
    setCurtain(curtain.current)
  }, [])

  // pause the film when the tab is hidden so the story never runs on unseen
  useEffect(() => {
    const vis = () => pauseFilm(document.hidden)
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
  }, [])

  return (
    <div className="app">
      <div className="canvas-wrap">
        <Canvas
          key={qKey}
          dpr={q.dpr}
          shadows={q.shadows ? { type: THREE.PCFSoftShadowMap } : false}
          camera={{ fov: 45, near: 0.05, far: 4000, position: [10, 15, 36] }}
          gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
          onCreated={({ gl }) => {
            gl.setClearColor('#05060d')
          }}
        >
          <PerformanceMonitor flipflops={3} bounds={(r) => [r > 90 ? 45 : 36, r > 90 ? 90 : 60]} onIncline={() => (declines.current = 0)} onDecline={onDecline}>
            <AdaptiveDpr pixelated={false} />
          </PerformanceMonitor>
          <Suspense fallback={null}>
            <World />
          </Suspense>
        </Canvas>
      </div>
      <ChapterTitle />
      <ExploreHints />
      <FlowerCard />
      <EndCard onReplay={replay} onMode={switchMode} />
      <Herbarium />
      <HUD onReplay={replay} onMode={switchMode} />
      <Toast />
      <HelpSheet />
      <HiddenNote />
      <div className="flash" />
      <Intro onEnter={enterGarden} />
      <div ref={curtain} className="curtain" />
      <AudioController />
    </div>
  )
}
