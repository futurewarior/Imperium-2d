import asterion from './asterion.webp?inline'
import varkos from './varkos.webp?inline'
import { worlds, type PlanetId } from '../../data/sector'

export type CapitalId = {
  [K in PlanetId]: (typeof worlds)[K]['capital'] extends true ? K : never
}[PlanetId]

// Terrain follows the world, even if its owner or orbit changes.
export const capitalArt = { asterion, varkos } as const satisfies Record<CapitalId, string>

export function isCapital(id: PlanetId): id is CapitalId {
  return worlds[id].capital
}
