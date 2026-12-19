import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createPlantMaterials } from '../../shaders/plantMaterial'
import { registerPickable } from './picking'

/** Builds the per-instance GPU attributes shared by a species' head and stem meshes. */
export function buildInstanceAttributes(items) {
  const n = items.length
  const matrix = new Float32Array(n * 16)
  const data = new Float32Array(n * 4)
  const tint = new Float32Array(n * 3)
  const orient = new Float32Array(n * 2)
  const m = new THREE.Matrix4()
  items.forEach((it, i) => {
    m.makeScale(it.scale, it.scale, it.scale).setPosition(it.x, it.y, it.z)
    m.toArray(matrix, i * 16)
    data.set([it.jitter, it.rand, it.height, it.bud], i * 4)
    tint.set(it.tint, i * 3)
    orient.set([it.tilt, it.yaw], i * 2)
  })
  return {
    matrix: new THREE.InstancedBufferAttribute(matrix, 16),
    iData: new THREE.InstancedBufferAttribute(data, 4),
    iTint: new THREE.InstancedBufferAttribute(tint, 3),
    iOrient: new THREE.InstancedBufferAttribute(orient, 2),
  }
}

/**
 * One species = one instanced head mesh + one instanced stem mesh sharing all instance data.
 * spec: { key, head(), stem(), stemRef, neck, flex, translucency, glow, glowStrength, sunTrack,
 *         castShadow, pickRadius, infoKey(item) }
 */
export default function PlantSpecies({ spec, items, interactive = true, shadows = true }) {
  const built = useMemo(() => {
    const attrs = buildInstanceAttributes(items)
    const common = { flex: spec.flex, stemRef: spec.stemRef, neck: spec.neck || 0, sunTrack: !!spec.sunTrack }
    const parts = []
    const make = (geo, kind, extra) => {
      for (const k of ['iData', 'iTint', 'iOrient']) geo.setAttribute(k, attrs[k])
      const mats = createPlantMaterials({ kind, ...common, ...extra })
      const mesh = new THREE.InstancedMesh(geo, mats.material, items.length)
      mesh.instanceMatrix = attrs.matrix
      mesh.customDepthMaterial = mats.depthMaterial
      mesh.frustumCulled = false
      mesh.castShadow = shadows && !!spec.castShadow
      mesh.receiveShadow = shadows
      mesh.name = `${spec.key}-${kind}`
      parts.push({ mesh, mats, geo })
    }
    if (spec.head) {
      make(spec.head(), 'head', {
        translucency: spec.translucency ?? 0.6,
        glowColor: spec.glow ?? '#ffd27a',
        glowStrength: spec.glowStrength ?? 0.3,
        roughness: spec.roughness ?? 0.55,
      })
    }
    if (spec.stem) {
      make(spec.stem(), 'stem', {
        translucency: spec.stemTranslucency ?? 0.35,
        glowColor: spec.glow ?? '#ffd27a',
        glowStrength: spec.stemGlow ?? 0,
        roughness: 0.75,
      })
    }
    return { parts, attrs }
  }, [spec, items, shadows])

  // register heads for picking (approximate head positions, ignoring wind)
  useEffect(() => {
    if (!interactive || !spec.pickRadius) return
    const heads = new Float32Array(items.length * 3)
    const radius = new Float32Array(items.length)
    items.forEach((it, i) => {
      const neck = (spec.neck || 0) * it.scale
      const yaw = it.yaw + (spec.sunTrack ? spec.sunYaw ?? 0.4 : 0)
      heads[i * 3] = it.x + Math.sin(yaw) * neck
      heads[i * 3 + 1] = it.y + it.height * it.scale * (spec.pickAt ?? 1)
      heads[i * 3 + 2] = it.z + Math.cos(yaw) * neck
      radius[i] = spec.pickRadius * it.scale
    })
    return registerPickable(spec.key, {
      heads,
      radius,
      items,
      spec,
      setHover: (id) => built.parts.forEach((p) => (p.mats.uniforms.uHoverId.value = id)),
    })
  }, [built, items, spec, interactive])

  useEffect(
    () => () => {
      built.parts.forEach(({ geo, mats }) => {
        geo.dispose()
        mats.material.dispose()
        mats.depthMaterial.dispose()
      })
    },
    [built]
  )

  return (
    <group>
      {built.parts.map((p) => (
        <primitive key={p.mesh.uuid} object={p.mesh} />
      ))}
    </group>
  )
}
