import { Suspense, useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import World from './World'
import Intro from './components/UI/Intro'
import HUD from './components/UI/HUD'
import { ChapterTitle, EndCard, FlowerCard, ExploreHints } from './components/UI/Overlays'
import AudioController from './components/Audio/AudioController'
import { enterGarden, replay, switchMode, setCurtain, pauseFilm } from './components/UI/ExperienceDirector'
import { useGarden } from './store/gardenStore'
import { QUALITY } from './utils/performance'

export default function App() {
  const qKey = useGarden((s) => s.quality)
  const q = QUALITY[qKey]
  const curtain = useRef()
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
          <PerformanceMonitor flipflops={3} onDecline={() => {}}>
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
      <HUD onReplay={replay} onMode={switchMode} />
      <Intro onEnter={enterGarden} />
      <div ref={curtain} className="curtain" />
      <AudioController />
    </div>
  )
}
