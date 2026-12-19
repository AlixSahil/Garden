import { useRef, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { U } from '../../shaders/uniforms'
import { SKY } from '../Environment/skyUniforms'
import { colorAt, numAt, sunDirection, moonDirection, TOD_PRESETS } from '../../animation/environment'
import { live, useGarden } from '../../store/gardenStore'

/**
 * Drives the whole atmosphere from live.tod and live.reveal: sky, fog, key light (sun → moon),
 * hemisphere fill, exposure, shadow frustum that follows the camera, and the shared uniforms.
 */
export default function EnvironmentController({ shadows, shadowMapSize }) {
  const { scene, camera } = useThree()
  const key = useRef()
  const hemi = useRef()
  const tmp = useMemo(
    () => ({ sun: new THREE.Vector3(), moon: new THREE.Vector3(), dir: new THREE.Vector3(), c: new THREE.Color(), c2: new THREE.Color(), fwd: new THREE.Vector3(), target: new THREE.Vector3() }),
    []
  )
  const fog = useMemo(() => new THREE.FogExp2('#bcd3df', 0.0045), [])
  scene.fog = fog

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    live.time = t
    U.uTime.value = t
    SKY.uSkyTime.value = t

    // in explore mode the visitor's day/sunset/night choice is eased toward continuously
    const g = useGarden.getState()
    if (g.mode === 'explore' || g.stage === 'intro') {
      const target = g.stage === 'intro' ? 0.93 : typeof g.timeOfDay === 'number' ? g.timeOfDay : TOD_PRESETS[g.timeOfDay] ?? 0.24
      // the slider is followed closely; presets glide slowly like a real sky
      const rate = typeof g.timeOfDay === 'number' ? 3.2 : 0.55
      live.tod = THREE.MathUtils.damp(live.tod, target, rate, Math.min(dt, 0.1))
    }
    const tod = live.tod
    const reveal = live.reveal

    sunDirection(tod, tmp.sun)
    moonDirection(tod, tmp.moon)
    U.uSunDir.value.copy(tmp.sun)
    U.uMoonDir.value.copy(tmp.moon)
    U.uSunYaw.value = Math.atan2(tmp.sun.x, tmp.sun.z)

    const night = numAt('night', tod)
    const dusk = numAt('dusk', tod)
    U.uNight.value = night
    U.uDusk.value = dusk
    U.uReveal.value = reveal

    colorAt('zenith', tod, SKY.uZenithColor.value)
    colorAt('horizon', tod, SKY.uHorizonColor.value)
    colorAt('sunGlow', tod, SKY.uSunGlow.value)
    colorAt('cloudLit', tod, SKY.uCloudLit.value)
    colorAt('cloudShade', tod, SKY.uCloudShade.value)
    SKY.uStars.value = numAt('stars', tod) * reveal
    SKY.uMoon.value = THREE.MathUtils.smoothstep(tod, 0.55, 0.8) * reveal
    SKY.uSunDisk.value = 10 * (1 - night)

    // sun colour seen by plants (translucency) & by mountains
    const sunI = numAt('sunIntensity', tod)
    colorAt('sunColor', tod, tmp.c)
    U.uSunColor.value.copy(tmp.c).multiplyScalar(Math.min(1, sunI / 2.2) * reveal)

    // fog matches the horizon so the land dissolves into the sky
    colorAt('fog', tod, fog.color).multiplyScalar(reveal)
    fog.density = numAt('fogDensity', tod) * (0.6 + 0.4 * reveal)
    U.uFogColor.value.copy(fog.color)
    U.uFogDensity.value = fog.density

    // key light: the sun by day, the moon by night
    const moonI = numAt('moonIntensity', tod)
    const moonW = moonI / Math.max(1e-3, moonI + sunI)
    tmp.dir.copy(tmp.sun).lerp(tmp.moon, moonW)
    tmp.dir.y = Math.max(tmp.dir.y, 0.12)
    tmp.dir.normalize()
    if (key.current) {
      const L = key.current
      tmp.c2.set('#9fb4ff')
      L.color.copy(tmp.c).lerp(tmp.c2, moonW)
      L.intensity = (sunI + moonI * 1.1) * reveal
      // shadow frustum follows what the camera is looking at
      camera.getWorldDirection(tmp.fwd)
      tmp.target.copy(camera.position).addScaledVector(tmp.fwd, 14)
      tmp.target.y = 0
      L.target.position.copy(tmp.target)
      L.position.copy(tmp.target).addScaledVector(tmp.dir, 90)
      L.target.updateMatrixWorld()
    }
    if (hemi.current) {
      colorAt('hemiSky', tod, hemi.current.color)
      colorAt('hemiGround', tod, hemi.current.groundColor)
      hemi.current.intensity = numAt('hemiIntensity', tod) * reveal
    }
    live.exposure = numAt('exposure', tod)
    live.camPos.x = camera.position.x
    live.camPos.y = camera.position.y
    live.camPos.z = camera.position.z
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#bcd6ff', '#5b7a32', 1]} />
      <directionalLight
        ref={key}
        castShadow={shadows}
        intensity={3}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={1}
        shadow-camera-far={220}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      >
        <object3D attach="target" />
      </directionalLight>
    </>
  )
}
