import { useMemo } from 'react'
import PlantSpecies from '../Flowers/PlantSpecies'
import { buildSunflowerHead, buildSunflowerStem } from './sunflowerGeometry'

const SUN_YAW = Math.atan2(0.42, 1)

/** Three sunflower variants: giant heroes, the great field, wild meadow sunflowers & buds. */
export default function Sunflowers({ layout, quality, shadows }) {
  const specs = useMemo(
    () => ({
      hero: {
        key: 'sunflower',
        info: 'sunflower',
        head: () => buildSunflowerHead('hero', 0.25, quality.heroSeeds),
        stem: () => buildSunflowerStem('hero', 2.8, 0.3),
        stemRef: 2.8,
        neck: 0.3,
        flex: 0.3,
        sunTrack: true,
        sunYaw: SUN_YAW,
        translucency: 0.9,
        glow: '#ffa53d',
        glowStrength: 1.6,
        castShadow: true,
        pickRadius: 0.45,
      },
      field: {
        key: 'sunflowerField',
        info: 'sunflower',
        head: () => buildSunflowerHead('field', 0.17),
        stem: () => buildSunflowerStem('field', 1.9, 0.2),
        stemRef: 1.9,
        neck: 0.2,
        flex: 0.26,
        sunTrack: true,
        sunYaw: SUN_YAW,
        translucency: 0.9,
        glow: '#ffa53d',
        glowStrength: 1.3,
        castShadow: quality.label === 'High',
        pickRadius: 0.3,
      },
      wild: {
        key: 'sunflowerWild',
        info: 'wildSunflower',
        head: () => buildSunflowerHead('field', 0.17),
        stem: () => buildSunflowerStem('field', 1.9, 0.2),
        stemRef: 1.9,
        neck: 0.2,
        flex: 0.3,
        sunTrack: true,
        sunYaw: SUN_YAW,
        translucency: 0.9,
        glow: '#ffa53d',
        glowStrength: 1.2,
        castShadow: false,
        pickRadius: 0.3,
      },
    }),
    [quality]
  )
  return (
    <group>
      <PlantSpecies spec={specs.hero} items={layout.sunflowerHero} shadows={shadows} />
      <PlantSpecies spec={specs.field} items={layout.sunflowerField} shadows={shadows} />
      <PlantSpecies spec={specs.wild} items={layout.sunflowerWild} shadows={shadows} />
    </group>
  )
}
