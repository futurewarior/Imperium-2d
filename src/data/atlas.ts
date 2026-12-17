import { defaultMap } from './mapProfiles'
export * from './mapProfiles'

// Existing simulation, rendering and v4 saves use the classic atlas.
export const { worlds, planetIds, routes, routeBetween, neighbours } = defaultMap
export type PlanetId = typeof planetIds[number]
export const home = 'asterion' satisfies PlanetId
export const target = 'varkos' satisfies PlanetId

export function perPlanet<T>(create: (id: PlanetId) => T): Record<PlanetId, T> {
  return Object.fromEntries(planetIds.map(id => [id, create(id)])) as Record<PlanetId, T>
}
