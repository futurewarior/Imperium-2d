import type { ArtId } from '../../data/addons/contract'
import type { ClassId } from '../../data/archetypes'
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
  klans: { map: klansMap, orbit: klansOrbit, engine: '#db6f1b' },
} as const satisfies Record<ArtId, FleetArt>

// Facing belongs to the painted hull, independent of campaign seat and player.
export function bowPointsLeft(art: ArtId, id: ClassId) {
  return id === 'battleship' && (art === 'chaos' || art === 'klans')
}

// Fraction of portrait height measured from the top. The other ships have
// exhaust trails in the render itself and need no second plume on the canvas.
export const exhaustHeight: Record<ArtId, Partial<Record<ClassId, number>>> = {
  imperium: { ship: .62 },
  chaos: { ship: .60, cruiser: .60 },
  klans: { cruiser: .51 },
}
