import type { ArtId } from '../../data/addons/contract'
import type { BuildingId } from '../../data/production'
import imperiumTroop from './imperium-troop.webp?inline'
import imperiumGarrison from './imperium-garrison.webp?inline'
import imperiumShipyard from './imperium-shipyard.webp?inline'
import chaosTroop from './chaos-troop.webp?inline'
import chaosGarrison from './chaos-garrison.webp?inline'
import chaosShipyard from './chaos-shipyard.webp?inline'
import klansTroop from './klans-troop.webp?inline'
import klansGarrison from './klans-garrison.webp?inline'
import klansShipyard from './klans-shipyard.webp?inline'

export type GroundSprite = 'troop' | BuildingId

export const ground = {
  imperium: { troop: imperiumTroop, garrison: imperiumGarrison, shipyard: imperiumShipyard },
  chaos: { troop: chaosTroop, garrison: chaosGarrison, shipyard: chaosShipyard },
  klans: { troop: klansTroop, garrison: klansGarrison, shipyard: klansShipyard },
} as const satisfies Record<ArtId, Record<GroundSprite, string>>
