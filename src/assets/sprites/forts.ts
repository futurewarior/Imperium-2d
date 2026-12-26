import type { ArtId } from '../../data/addons/contract'
import type { Theatre } from '../../data/archetypes'
import imperiumOrbit from './imperium-fort-orbit.webp?inline'
import imperiumGround from './imperium-fort-ground.webp?inline'
import chaosOrbit from './chaos-fort-orbit.webp?inline'
import chaosGround from './chaos-fort-ground.webp?inline'
import klansOrbit from './klans-fort-orbit.webp?inline'
import klansGround from './klans-fort-ground.webp?inline'

export const forts = {
  imperium: { orbit: imperiumOrbit, ground: imperiumGround },
  chaos: { orbit: chaosOrbit, ground: chaosGround },
  klans: { orbit: klansOrbit, ground: klansGround },
} as const satisfies Record<ArtId, Record<Theatre, string>>
