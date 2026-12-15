import type { PlanetId } from '../data/sector'
import { group, join, ranks, type Formation } from './formations'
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

export function fleetAt(state: GameState, id: PlanetId, side: Side = 'imperium') {
  return group(shipsAt(state, id, side), state.rosters[id][side].fleet)
}

export function aboardAt(state: GameState, id: PlanetId, side: Side = 'imperium') {
  return group(cargoAt(state, id, side), state.rosters[id][side].troops)
}

export function groundAt(state: GameState, id: PlanetId) {
  return group(state.production[id].units.troop, state.rosters[id].ground)
}

export function station(state: GameState, planet: PlanetId, side: Side, fleet: Formation, aboard: Formation): GameState {
  const mixed = { fleet: ranks(fleet), troops: ranks(aboard) }
  const rosters = { ...state.rosters, [planet]: { ...state.rosters[planet], [side]: mixed } }
  const ships = fleet.total
  const troops = aboard.total
  const cargo = { ...state.cargo, [side]: { ...state.cargo[side], [planet]: troops } }
  if (state.owners[planet] === side) {
    const site = state.production[planet]
    const units = { ...site.units, ship: ships }
    return { ...state, rosters, cargo, production: { ...state.production, [planet]: { ...site, units } } }
  }
  const visitors = side === 'imperium' ? 'visitingShips' : 'chaosVisitors'
  return { ...state, rosters, cargo, [visitors]: { ...state[visitors], [planet]: ships } }
}

export function setOrbit(state: GameState, planet: PlanetId, side: Side, ships: number, troops: number): GameState {
  return station(state, planet, side, group(ships), group(troops))
}

export function setGround(state: GameState, planet: PlanetId, troops: number | Formation): GameState {
  const force = typeof troops === 'number' ? group(troops) : troops
  const rosters = { ...state.rosters, [planet]: { ...state.rosters[planet], ground: ranks(force) } }
  const site = state.production[planet]
  const units = { ...site.units, troop: force.total }
  return { ...state, rosters, production: { ...state.production, [planet]: { ...site, units } } }
}

// Returning cargo stays aboard until its faction controls both ground and orbit.
export function unload(state: GameState, planet: PlanetId): GameState {
  const owner = state.owners[planet]
  if (owner === 'neutral' || shipsAt(state, planet, opponent(owner))) return state
  const troops = cargoAt(state, planet, owner)
  if (!troops) return state
  const next = station(state, planet, owner, fleetAt(state, planet, owner), group(0))
  return setGround(next, planet, join(groundAt(state, planet), aboardAt(state, planet, owner)))
}
