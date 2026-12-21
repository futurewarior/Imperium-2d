import { playerOf, type Army } from '../data/addons/registry'
import type { PlanetId } from '../data/atlas'
import { weather, type Weather } from './events'
import { shipsAt } from './orbit'
import type { GameState } from './state'

export function travelTicks(s: GameState, route: { from: PlanetId, to: PlanetId, ticks: number }) {
  return travelDuring(weather(s), route)
}

export function travelDuring(w: Weather | null, route: { from: PlanetId, to: PlanetId, ticks: number }) {
  return route.ticks + Number(w?.kind === 'gale' && (w.planet === route.from || w.planet === route.to))
}

// Public transit data, ownership and fixed installations remain visible.
export function shadow(s: GameState, id: PlanetId, side: Army = playerOf(s)) {
  const w = weather(s)
  return w?.kind === 'gale' && w.planet === id && s.owners[id] !== side
    && !shipsAt(s, id, side) && s.battle?.planet !== id
}
