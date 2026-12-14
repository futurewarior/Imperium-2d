import imperiumTroop from './imperium-troop.webp?inline'
import imperiumGarrison from './imperium-garrison.webp?inline'
import chaosTroop from './chaos-troop.webp?inline'
import chaosGarrison from './chaos-garrison.webp?inline'
import type { Side } from '../../sim/orbit'

export type GroundSprite = 'troop' | 'garrison'

export const ground = {
  imperium: { troop: imperiumTroop, garrison: imperiumGarrison },
  chaos: { troop: chaosTroop, garrison: chaosGarrison },
} as const satisfies Record<Side, Record<GroundSprite, string>>
