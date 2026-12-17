import PlantSpecies from './PlantSpecies'
import { SPECIES } from './species'

/** Every non-sunflower species in the garden. */
export default function Flowers({ layout, shadows }) {
  return (
    <group>
      {Object.values(SPECIES).map((spec) =>
        layout[spec.key]?.length ? <PlantSpecies key={spec.key} spec={spec} items={layout[spec.key]} shadows={shadows} /> : null
      )}
    </group>
  )
}
