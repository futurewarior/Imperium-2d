import type { Seat } from '../../data/atlas'
import imperiumTroop from './imperium-troop.webp?inline'
import imperiumGarrison from './imperium-garrison.webp?inline'
import chaosTroop from './chaos-troop.webp?inline'
import chaosGarrison from './chaos-garrison.webp?inline'

export type GroundSprite = 'troop' | 'garrison'

export const ground = {
  imperium: { troop: imperiumTroop, garrison: imperiumGarrison },
  chaos: { troop: chaosTroop, garrison: chaosGarrison },
} as const satisfies Record<Seat, Record<GroundSprite, string>>
