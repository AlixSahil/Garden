import { useMemo, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGarden } from './store/gardenStore'
import { QUALITY } from './utils/performance'
import { buildLayout } from './world/layout'
import { updateBloom } from './animation/bloomingController'
import Sky from './components/Environment/Sky'
import Mountains from './components/Environment/Mountains'
import Terrain from './components/Environment/Terrain'
import Water from './components/Environment/Water'
import Grass from './components/Environment/Grass'
import Trees from './components/Environment/Trees'
import Flowers from './components/Flowers/Flowers'
import Sunflowers from './components/Sunflowers/Sunflowers'
import Butterflies from './components/Creatures/Butterflies'
import Birds from './components/Creatures/Birds'
import Pollen from './components/Particles/Pollen'
import Petals from './components/Particles/Petals'
import Fireflies from './components/Particles/Fireflies'
import EnvironmentController from './components/Lighting/EnvironmentController'
import CameraDirector from './components/Camera/CameraDirector'
import PostFX from './components/Effects/PostFX'
import PhotoCapture from './components/Effects/PhotoCapture'
import AwakeningScene from './scenes/AwakeningScene'
import { LightShafts } from './scenes/GoldenGardenScene'

/** Signals readiness once shaders are compiled and a few frames have rendered. */
function ReadySignal() {
  const { gl, scene, camera } = useThree()
  const frames = useRef(0)
  useEffect(() => {
    try {
      gl.compile(scene, camera)
    } catch {
      /* compile lazily */
    }
  }, [gl, scene, camera])
  useFrame(() => {
    frames.current++
    if (frames.current === 4) useGarden.getState().set({ ready: true })
  })
  return null
}

function BloomClock() {
  useFrame(() => updateBloom())
  return null
}

export default function World() {
  const qKey = useGarden((s) => s.quality)
  const quality = QUALITY[qKey]
  const layout = useMemo(() => buildLayout(quality.flowerDensity), [quality.flowerDensity])
  const shadows = quality.shadows

  return (
    <>
      <EnvironmentController shadows={shadows} shadowMapSize={quality.shadowMapSize} />
      <CameraDirector />
      <BloomClock />
      <Sky />
      <Mountains />
      <Terrain quality={quality} />
      <Water />
      <Grass quality={quality} />
      <Trees quality={quality} shadows={shadows} />
      <Flowers layout={layout} shadows={shadows} />
      <Sunflowers layout={layout} quality={quality} shadows={shadows} />
      <AwakeningScene quality={quality} />
      <LightShafts count={Math.round(16 * quality.particles) + 4} />
      <Pollen count={Math.round(2600 * quality.particles)} />
      <Petals count={Math.round(560 * quality.particles)} />
      <Butterflies layout={layout} count={Math.round(30 * quality.particles) + 6} />
      <Birds />
      <Fireflies count={quality.fireflies} />
      <PostFX quality={quality} />
      <PhotoCapture />
      <ReadySignal />
    </>
  )
}
