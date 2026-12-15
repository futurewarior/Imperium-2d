import type { ArtId } from '../../data/addons/contract'
import imperiumMap from './imperium-map.webp?inline'
import imperiumOrbit from './imperium-orbit.webp?inline'
import chaosMap from './chaos-map.webp?inline'
import chaosOrbit from './chaos-orbit.webp?inline'
import klansMap from './klans-map.webp?inline'
import klansOrbit from './klans-orbit.webp?inline'

interface FleetArt {
  readonly map: string
  readonly orbit: string
  readonly engine: string
}

// Explicit imports keep production media and unselected exports out of the bundle.
export const fleets = {
  imperium: { map: imperiumMap, orbit: imperiumOrbit, engine: '#72eeff' },
  chaos: { map: chaosMap, orbit: chaosOrbit, engine: '#ff5939' },
  klans: { map: klansMap, orbit: klansOrbit, engine: '#70efb0' },
} as const satisfies Record<ArtId, FleetArt>
