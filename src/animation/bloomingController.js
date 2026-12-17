// The blooming wave: buds open in a ring that travels outward from BLOOM_CENTER.
// Shaders compute each flower's opening from uBloomTime; this module only drives the clock.
import { U } from '../shaders/uniforms'
import { BLOOM_CENTER } from '../world/terrain'
import { live } from '../store/gardenStore'

U.uBloomCenter.value.set(BLOOM_CENTER.x, BLOOM_CENTER.z)

export const BLOOM_ALL_OPEN = 999
export const BLOOM_ALL_CLOSED = -60

export function updateBloom() {
  U.uBloomTime.value = live.bloomTime
}
