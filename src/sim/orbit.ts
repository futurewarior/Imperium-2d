import type { PlanetId } from '../data/sector'
import type { GameState } from './state'

export type Side = 'imperium' | 'chaos'

export function opponent(side: Side): Side {
  return side === 'imperium' ? 'chaos' : 'imperium'
}

export function shipsAt(state: GameState, planet: PlanetId, side: Side = 'imperium'): number {
  if (state.owners[planet] === side) return state.production[planet].units.ship
  return side === 'imperium' ? state.visitingShips[planet] : state.chaosVisitors[planet]
}

export function cargoAt(state: GameState, planet: PlanetId, side: Side = 'imperium'): number {
  return state.cargo[side][planet]
}

export function setOrbit(state: GameState, planet: PlanetId, side: Side, ships: number, troops: number): GameState {
  const cargo = { ...state.cargo, [side]: { ...state.cargo[side], [planet]: troops } }
  if (state.owners[planet] === side) {
    const site = state.production[planet]
    const units = { ...site.units, ship: ships }
    return { ...state, cargo, production: { ...state.production, [planet]: { ...site, units } } }
  }
  const visitors = side === 'imperium' ? 'visitingShips' : 'chaosVisitors'
  return { ...state, cargo, [visitors]: { ...state[visitors], [planet]: ships } }
}

export function setGround(state: GameState, planet: PlanetId, troop: number): GameState {
  const site = state.production[planet]
  const units = { ...site.units, troop }
  return { ...state, production: { ...state.production, [planet]: { ...site, units } } }
}

// Returning cargo stays aboard until its faction controls both ground and orbit.
export function unload(state: GameState, planet: PlanetId): GameState {
  const owner = state.owners[planet]
  if (owner === 'neutral' || shipsAt(state, planet, opponent(owner))) return state
  const troops = cargoAt(state, planet, owner)
  if (!troops) return state
  const next = setOrbit(state, planet, owner, shipsAt(state, planet, owner), 0)
  return setGround(next, planet, state.production[planet].units.troop + troops)
}
