import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { evaluateShot } from '../../animation/cameraDirector'
import { PATH, heightAt } from '../../world/terrain'
import { live, useGarden } from '../../store/gardenStore'
import { pickFlower, setHover, findNearest } from '../Flowers/picking'
import { FLOWER_INFO } from '../Flowers/flowerInfo'
import { U } from '../../shaders/uniforms'

const damp = THREE.MathUtils.damp
const EXPLORE_START = 0.26
const S_MIN = 0.04
const S_MAX = 0.86

function infoKeyFor(hit) {
  const base = hit.entry.spec.info
  const item = hit.entry.items[hit.index]
  if ((base === 'sunflower' || base === 'wildSunflower') && item?.bud === 2) return 'sunflowerBud'
  return base
}

// The live director registers itself here so UI (the herbarium) can steer the camera.
let director = null

function selectionFor(hit) {
  const infoKey = infoKeyFor(hit)
  const item = hit.entry.items[hit.index]
  const spec = hit.entry.spec
  const facing = spec.sunTrack ? [Math.sin(U.uSunYaw.value + item.yaw), 0, Math.cos(U.uSunYaw.value + item.yaw)] : null
  return { key: hit.key, infoKey, info: FLOWER_INFO[infoKey], index: hit.index, position: hit.position.toArray(), radius: hit.entry.radius[hit.index], facing }
}

/** Walks the path to the nearest flower of a species and opens its botanical card. */
export function visitSpecies(infoKey) {
  if (!director) return false
  return director.visit(infoKey)
}

/**
 * One camera, three behaviours:
 *  • intro      — a slow, dreamy drift over the night garden behind the title card
 *  • cinematic  — plays the shot list from live.cineT with a whisper of hand-held motion
 *  • explore    — scroll to wander the path, mouse to look, click a flower to fly to it
 * Changes of behaviour cross-fade the pose so the camera never jumps.
 */
export default function CameraDirector() {
  const { camera, gl } = useThree()
  const st = useMemo(
    () => ({
      shot: { position: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40, focus: 10, bokeh: 0 },
      pos: new THREE.Vector3(10, 15, 36),
      look: new THREE.Vector3(0, 1, 0),
      fov: 45,
      fromPos: new THREE.Vector3(),
      fromLook: new THREE.Vector3(),
      fromFov: 45,
      blend: 1,
      s: EXPLORE_START,
      sT: EXPLORE_START,
      yaw: 0,
      pitch: 0,
      yawT: 0,
      pitchT: 0,
      dragYaw: 0,
      dragYawT: 0,
      drag: null,
      focusBlend: 0,
      focusPos: new THREE.Vector3(),
      focusLook: new THREE.Vector3(),
      lastPick: 0,
      ndc: new THREE.Vector2(),
      ray: new THREE.Raycaster(),
      tmp: new THREE.Vector3(),
      tmp2: new THREE.Vector3(),
      ground: new THREE.Vector3(),
      pointerOn: 0,
      hoverHit: null,
      vel: 0, // path velocity (momentum scrolling)
      yawVel: 0, // drag inertia
      keys: new Set(),
      refAspect: 16 / 9,
      lastMove: null,
    }),
    []
  )
  const blendTween = useRef()
  const focusTween = useRef()

  const startBlend = (dur = 2.4) => {
    st.fromPos.copy(st.pos)
    st.fromLook.copy(st.look)
    st.fromFov = st.fov
    st.blend = 0
    blendTween.current?.kill()
    blendTween.current = gsap.to(st, { blend: 1, duration: dur, ease: 'power2.inOut' })
  }

  // cross-fade whenever the behaviour changes
  useEffect(
    () =>
      useGarden.subscribe((s, prev) => {
        if (s.mode !== prev.mode || s.stage !== prev.stage) {
          if (s.mode === 'explore') {
            st.sT = st.s = EXPLORE_START
            st.dragYawT = st.dragYaw = 0
            st.vel = st.yawVel = 0
          }
          startBlend(s.mode === 'explore' ? 2.8 : 0.01)
        }
        if (s.replayToken !== prev.replayToken) startBlend(0.01)
        if (s.selected !== prev.selected) {
          focusTween.current?.kill()
          if (s.selected) {
            const h = new THREE.Vector3(...s.selected.position)
            const r = s.selected.radius
            const dist = THREE.MathUtils.clamp(r * 5.5, 0.55, 3.2)
            const dir = st.tmp.copy(camera.position).sub(h).setY(0).normalize()
            if (s.selected.facing) dir.lerp(new THREE.Vector3(...s.selected.facing), 0.7).normalize()
            st.focusLook.copy(h)
            st.focusPos.copy(h).addScaledVector(dir, dist).add(new THREE.Vector3(0, dist * 0.32, 0))
            focusTween.current = gsap.to(st, { focusBlend: 1, duration: 2.0, ease: 'power3.inOut' })
          } else {
            focusTween.current = gsap.to(st, { focusBlend: 0, duration: 1.7, ease: 'power3.inOut' })
          }
        }
      }),
    [camera]
  )

  // ── explore input ──
  useEffect(() => {
    const el = gl.domElement
    const g = () => useGarden.getState()
    const exploring = () => g().stage === 'experience' && g().mode === 'explore'
    const setNdc = (e) => {
      const r = el.getBoundingClientRect()
      st.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      live.pointer.x = st.ndc.x
      live.pointer.y = st.ndc.y
      live.pointer.active = true
    }
    const leaveFocus = () => g().selected && g().select(null)
    const onWheel = (e) => {
      if (!exploring()) return
      e.preventDefault()
      leaveFocus()
      // trackpads send many small deltas, mice a few large ones: both feed one velocity
      const d = THREE.MathUtils.clamp(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, -160, 160)
      st.vel = THREE.MathUtils.clamp(st.vel + d * 0.00042, -0.09, 0.09)
    }
    const onDown = (e) => {
      setNdc(e)
      st.drag = { x: e.clientX, y: e.clientY, yaw: st.dragYawT, s: st.sT, moved: 0, touch: e.pointerType === 'touch' }
    }
    const onMove = (e) => {
      setNdc(e)
      if (st.drag && exploring()) {
        const dx = e.clientX - st.drag.x
        const dy = e.clientY - st.drag.y
        st.drag.moved = Math.max(st.drag.moved, Math.hypot(dx, dy))
        if (st.drag.moved > 6) {
          const now = performance.now()
          if (st.lastMove) {
            const dtm = Math.max(1, now - st.lastMove.t)
            st.yawVel = THREE.MathUtils.lerp(st.yawVel, ((e.clientX - st.lastMove.x) * 0.004 * 1000) / dtm, 0.35)
          }
          st.lastMove = { t: now, x: e.clientX }
          st.dragYawT = st.drag.yaw + dx * 0.004
          if (st.drag.touch) st.sT = THREE.MathUtils.clamp(st.drag.s + dy * 0.0006, S_MIN, S_MAX)
        }
      }
    }
    const onUp = (e) => {
      const d = st.drag
      st.drag = null
      // a fling keeps turning a little after release
      if (st.lastMove && performance.now() - st.lastMove.t > 90) st.yawVel = 0
      st.lastMove = null
      if (!d || d.moved > 6 || !exploring()) return
      setNdc(e)
      st.ray.setFromCamera(st.ndc, camera)
      // what the visitor sees highlighted is what they get
      const hit = st.hoverHit || pickFlower(st.ray.ray, 26)
      if (hit) g().select(selectionFor(hit))
      else leaveFocus()
    }
    const onLeave = () => {
      st.hoverHit = null
      live.pointer.active = false
      st.drag = null
    }
    // held keys walk continuously (applied per frame), so movement is smooth, not stepped
    const MOVE_KEYS = { ArrowUp: 'f', w: 'f', W: 'f', ArrowDown: 'b', s: 'b', S: 'b', ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' }
    const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '')
    const onKey = (e) => {
      if (!exploring() || typing(e)) return
      if (e.key === 'Escape') leaveFocus()
      const k = MOVE_KEYS[e.key]
      if (k) {
        e.preventDefault()
        if (k === 'f' || k === 'b') leaveFocus()
        st.keys.add(k)
      }
    }
    const onKeyUp = (e) => {
      const k = MOVE_KEYS[e.key]
      if (k) st.keys.delete(k)
    }
    const onBlur = () => st.keys.clear()
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    el.addEventListener('pointerleave', onLeave)
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('keydown', onKey)
    }
  }, [gl, camera])

  // let the UI steer: fly to the nearest flower of a species
  useEffect(() => {
    director = {
      visit: (infoKey) => {
        const g = useGarden.getState()
        if (g.stage !== 'experience' || g.mode !== 'explore') return false
        const hit = findNearest(infoKey, camera.position, (h) => infoKeyFor(h) === infoKey)
        if (!hit) return false
        // walk the path to the point closest to that flower, so "return" is a short step
        let best = st.sT
        let bestD = Infinity
        for (let i = 0; i <= 240; i++) {
          const u = S_MIN + ((S_MAX - S_MIN) * i) / 240
          const p = PATH.getPointAt(u)
          const d = (p.x - hit.position.x) ** 2 + (p.z - hit.position.z) ** 2
          if (d < bestD) (bestD = d), (best = u)
        }
        st.sT = best
        st.vel = 0
        g.select(selectionFor(hit))
        return true
      },
    }
    return () => (director = null)
  }, [camera])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1)
    const t = state.clock.elapsedTime
    const g = useGarden.getState()
    const reduced = g.reducedMotion
    const desiredPos = st.tmp
    const desiredLook = st.tmp2
    let fov = 45

    if (g.stage === 'intro') {
      const a = t * 0.02
      desiredPos.set(14 + Math.sin(a) * 6, 16 + Math.sin(t * 0.07) * 0.6, 40 + Math.cos(a) * 3)
      desiredLook.set(-2, 6, -30)
      fov = 50
      live.focus.x = 0
      live.bokeh = 0
    } else if (g.mode === 'cinematic') {
      evaluateShot(live.cineT, st.shot)
      desiredPos.copy(st.shot.position)
      desiredLook.copy(st.shot.look)
      // a whisper of hand-held breathing
      if (!reduced) {
        const k = 0.6 + Math.min(1, st.shot.focus / 6) * 0.4
        desiredPos.x += Math.sin(t * 0.53) * 0.025 * k
        desiredPos.y += Math.sin(t * 0.71 + 1.3) * 0.02 * k
        desiredLook.x += Math.sin(t * 0.37 + 2.1) * 0.02 * k
      }
      fov = st.shot.fov
      live.bokeh = st.shot.bokeh
    } else {
      // ── explore ──
      // momentum: velocity glides and decays; held keys push it continuously
      if (st.keys.has('f')) st.vel = Math.min(0.05, st.vel + 0.09 * dt)
      if (st.keys.has('b')) st.vel = Math.max(-0.05, st.vel - 0.09 * dt)
      if (st.keys.has('l')) st.dragYawT += 1.3 * dt
      if (st.keys.has('r')) st.dragYawT -= 1.3 * dt
      if (Math.abs(st.vel) > 1e-5) {
        if (g.selected && Math.abs(st.vel) > 0.004) g.select(null)
        st.sT = THREE.MathUtils.clamp(st.sT + st.vel * dt, S_MIN, S_MAX)
        if (st.sT === S_MIN || st.sT === S_MAX) st.vel *= 0.5
        st.vel *= Math.exp(-dt * (st.keys.size ? 1.5 : 3.2))
      }
      if (!st.drag && Math.abs(st.yawVel) > 1e-4) {
        st.dragYawT += st.yawVel * dt
        st.yawVel *= Math.exp(-dt * 4.5)
      }
      st.s = damp(st.s, st.sT, 3.0, dt)
      st.yawT = live.pointer.active ? -st.ndc.x * 0.28 : 0
      st.pitchT = live.pointer.active ? st.ndc.y * 0.12 : 0
      st.yaw = damp(st.yaw, st.yawT, 2.5, dt)
      st.pitch = damp(st.pitch, st.pitchT, 2.5, dt)
      st.dragYaw = damp(st.dragYaw, st.dragYawT, 4, dt)
      const p = PATH.getPointAt(st.s)
      const ahead = PATH.getPointAt(Math.min(1, st.s + 0.02))
      const sway = reduced ? 0 : Math.sin(t * 0.6) * 0.03
      desiredPos.set(p.x, heightAt(p.x, p.z) + 1.75 + sway, p.z)
      const dir = new THREE.Vector3(ahead.x - p.x, 0, ahead.z - p.z).normalize()
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), st.yaw + st.dragYaw)
      desiredLook.copy(desiredPos).addScaledVector(dir, 10)
      desiredLook.y = desiredPos.y - 0.9 + st.pitch * 10
      fov = 52
      // flower focus
      if (st.focusBlend > 0.001) {
        const f = st.focusBlend
        desiredPos.lerp(st.focusPos, f)
        desiredLook.lerp(st.focusLook, f)
        fov = THREE.MathUtils.lerp(fov, 36, f)
      }
      live.bokeh = st.focusBlend * 3
    }

    // cross-fade between behaviours
    if (st.blend < 1) {
      const b = st.blend
      desiredPos.lerpVectors(st.fromPos, desiredPos, b)
      desiredLook.lerpVectors(st.fromLook, desiredLook, b)
      fov = THREE.MathUtils.lerp(st.fromFov, fov, b)
    }
    // never dip below the ground
    const floor = heightAt(desiredPos.x, desiredPos.z) + 0.25
    if (desiredPos.y < floor) desiredPos.y = floor
    st.pos.copy(desiredPos)
    st.look.copy(desiredLook)
    st.fov = fov

    // Portrait screens: the film is composed for 16:9, so keep that horizontal view by widening the
    // vertical field of view (capped). Explore mode keeps a gentler reference. Eased, so switching
    // modes never snaps the lens.
    const wantRef = g.stage === 'intro' || g.mode === 'cinematic' ? 16 / 9 : 1.15
    st.refAspect = damp(st.refAspect, wantRef, 1.5, dt)
    if (camera.aspect < st.refAspect) {
      const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * st.refAspect)
      fov = Math.min(92, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / camera.aspect)))
    }

    camera.position.copy(st.pos)
    camera.lookAt(st.look)
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    live.focus.x = st.look.x
    live.focus.y = st.look.y
    live.focus.z = st.look.z

    // pointer: hover picking + wind push (throttled)
    if (g.stage === 'experience' && g.mode === 'explore' && live.pointer.active && t - st.lastPick > 0.08) {
      st.lastPick = t
      st.ray.setFromCamera(st.ndc, camera)
      const hit = st.drag ? null : pickFlower(st.ray.ray, 26)
      st.hoverHit = hit
      setHover(hit)
      const key = hit ? infoKeyFor(hit) : null
      if (key !== g.hovered) g.set({ hovered: key })
      gl.domElement.style.cursor = hit ? 'pointer' : st.drag ? 'grabbing' : 'grab'
      // ground point under the cursor for the wind push
      const r = st.ray.ray
      let found = false
      for (let d = 0.5; d < 40; d += d < 8 ? 0.25 : 0.8) {
        r.at(d, st.ground)
        if (st.ground.y < heightAt(st.ground.x, st.ground.z) + 0.4) {
          found = true
          break
        }
      }
      st.pointerOn = found ? 1 : 0
      if (found) U.uPointer.value.set(st.ground.x, U.uPointer.value.y, st.ground.z)
    } else if (!(g.mode === 'explore')) {
      st.pointerOn = 0
      if (g.hovered) {
        setHover(null)
        g.set({ hovered: null })
      }
    }
    U.uPointer.value.y = damp(U.uPointer.value.y, st.pointerOn, 4, dt)
  })

  return null
}

if (typeof window !== 'undefined') window.__everbloomVisit = visitSpecies
