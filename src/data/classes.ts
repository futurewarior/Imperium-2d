import { byArmy, packs, type Army } from './addons/registry'
import { classes, rankOf, theatreOf, type ClassId } from './archetypes'

export * from './archetypes'
export type { Army }

export const designs = byArmy(id => packs[id].units)

export const bonus = 3
export function classStats(id: ClassId) {
  const rank = rankOf[id]
  const ids = classes[theatreOf(id)]
  return {
    power: rank + 2,
    strong: ids[rank === 0 ? 2 : rank - 1]!,
    weak: ids[rank === 2 ? 0 : rank + 1]!,
  }
}

export function unitStats(side: Army, id: ClassId) {
  return { ...designs[side][id], ...classStats(id) }
}
