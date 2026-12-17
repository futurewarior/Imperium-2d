import { defaultMap } from './mapProfiles'
export * from './mapProfiles'

// Existing simulation, rendering and v4 saves use the classic atlas.
export const { worlds, planetIds } = defaultMap
export type PlanetId = typeof planetIds[number]
export const home = 'asterion' satisfies PlanetId
export const target = 'varkos' satisfies PlanetId

export function perPlanet<T>(create: (id: PlanetId) => T): Record<PlanetId, T> {
  return Object.fromEntries(planetIds.map(id => [id, create(id)])) as Record<PlanetId, T>
}

export const routes = [
  { id: 'a-h', ticks: 8, from: 'asterion', to: 'helion' },
  { id: 'a-n', ticks: 10, from: 'asterion', to: 'nivis' },
  { id: 'h-n', ticks: 6, from: 'helion', to: 'nivis' },
  { id: 'h-v', ticks: 12, from: 'helion', to: 'varkos' },
  { id: 'n-v', ticks: 8, from: 'nivis', to: 'varkos' },
  { id: 'a-k', ticks: 6, from: 'asterion', to: 'karth' },
  { id: 'k-h', ticks: 7, from: 'karth', to: 'helion' },
  { id: 'k-l', ticks: 10, from: 'karth', to: 'lyra' },
  { id: 'l-v', ticks: 7, from: 'lyra', to: 'varkos' },
  { id: 'a-s', ticks: 7, from: 'asterion', to: 'silex' },
  { id: 's-m', ticks: 10, from: 'silex', to: 'moros' },
  { id: 'm-n', ticks: 6, from: 'moros', to: 'nivis' },
  { id: 'm-v', ticks: 6, from: 'moros', to: 'varkos' },
] as const satisfies readonly { id: string; from: PlanetId; to: PlanetId; ticks: number }[]

export function routeBetween(from: PlanetId, to: PlanetId): typeof routes[number] | undefined {
  return routes.find(route =>
    (route.from === from && route.to === to) || (route.from === to && route.to === from))
}

export function neighbours(id: PlanetId): PlanetId[] {
  return routes.flatMap(({ from, to }) => from === id ? [to] : to === id ? [from] : [])
}
