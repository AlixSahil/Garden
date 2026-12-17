import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, DepthOfField } from '@react-three/postprocessing'
import { KernelSize } from 'postprocessing'
import * as THREE from 'three'
import { GradeEffect } from './GradeEffect'
import { live, useGarden } from '../../store/gardenStore'
import { U } from '../../shaders/uniforms'

/** Bloom for the glows, cinematic depth of field driven by the camera director, and grading. */
export default function PostFX({ quality }) {
  const grade = useMemo(() => new GradeEffect(), [])
  const dof = useRef()
  const bloom = useRef()
  const reduced = useGarden((s) => s.reducedMotion)

  useFrame((state, dt) => {
    const u = grade.uniforms
    u.get('uExposure').value = live.exposure
    u.get('uNight').value = U.uNight.value
    u.get('uDusk').value = U.uDusk.value
    u.get('uTime').value = state.clock.elapsedTime
    u.get('uFade').value = live.fade ?? 1
    if (dof.current) {
      const e = dof.current
      e.target.set(live.focus.x, live.focus.y, live.focus.z)
      const target = reduced ? live.bokeh * 0.5 : live.bokeh
      e.bokehScale = THREE.MathUtils.damp(e.bokehScale, target, 3, dt)
      const dist = state.camera.position.distanceTo(e.target)
      e.cocMaterial.worldFocusRange = Math.max(0.35, dist * 0.55)
    }
    if (bloom.current) bloom.current.intensity = 0.75 + U.uNight.value * 0.55
  })

  return (
    <EffectComposer multisampling={quality.msaa} disableNormalPass>
      {quality.dof ? <DepthOfField ref={dof} target={[0, 0, 0]} worldFocusRange={4} bokehScale={0} resolutionScale={0.5} /> : <></>}
      <Bloom ref={bloom} mipmapBlur luminanceThreshold={0.82} luminanceSmoothing={0.25} intensity={0.8} radius={0.72} kernelSize={KernelSize.LARGE} />
      <primitive object={grade} />
    </EffectComposer>
  )
}
