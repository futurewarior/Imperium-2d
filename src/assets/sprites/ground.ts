import type { ArtId } from '../../data/addons/contract'
import imperiumTroop from './imperium-troop.webp?inline'
import imperiumGarrison from './imperium-garrison.webp?inline'
import chaosTroop from './chaos-troop.webp?inline'
import chaosGarrison from './chaos-garrison.webp?inline'
import klansTroop from './klans-troop.webp?inline'
import klansGarrison from './klans-garrison.webp?inline'

export type GroundSprite = 'troop' | 'garrison'

export const ground = {
  imperium: { troop: imperiumTroop, garrison: imperiumGarrison },
  chaos: { troop: chaosTroop, garrison: chaosGarrison },
  klans: { troop: klansTroop, garrison: klansGarrison },
} as const satisfies Record<ArtId, Record<GroundSprite, string>>
