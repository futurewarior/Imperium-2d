import { planetIds, routeBetween, worlds, type PlanetId } from '../data/sector'
import { TICK_MS } from './clock'
import type { Result } from './commands'
import type { GameState } from './state'

export interface Flight {
  readonly id: number
  readonly from: PlanetId
  readonly to: PlanetId
  readonly ships: number
  readonly durationMs: number
  readonly remainingMs: number
}

export interface MovePlan {
  readonly from: PlanetId
  readonly to: PlanetId | null
  readonly ships: number
}

export type MovementCommand =
  | { type: 'beginMove' }
  | { type: 'previewMove', to: PlanetId }
  | { type: 'changeDestination' }
  | { type: 'cancelMove' }
  | { type: 'sendFleet' }

export function shipsAt(state: GameState, planet: PlanetId): number {
  return worlds[planet].faction === 'imperium'
    ? state.production[planet].units.ship
    : state.visitingShips[planet]
}

export function knownEnemies(state: GameState, planet: PlanetId): { ship: number, troop: number } {
  return worlds[planet].faction === 'chaos'
    ? { ...state.production[planet].units }
    : { ship: 0, troop: 0 }
}

export function moveBlocker(state: GameState, planet: PlanetId): string | null {
  if (!planetIds.includes(planet)) return 'Unbekannter Planet.'
  if (shipsAt(state, planet) < 1) return 'Keine imperialen Schiffe im Orbit.'
  return null
}

// Imperial visitors never become part of a foreign world's native inventory.
function changeShips(state: GameState, planet: PlanetId, delta: number): GameState {
  const ship = shipsAt(state, planet) + delta
  if (worlds[planet].faction !== 'imperium') {
    return { ...state, visitingShips: { ...state.visitingShips, [planet]: ship } }
  }
  const site = state.production[planet]
  const units = { ...site.units, ship }
  return { ...state, production: { ...state.production, [planet]: { ...site, units } } }
}

export function handleMovement(state: GameState, command: MovementCommand): Result {
  const blocked = (reason: string): Result => ({ ok: false, state, reason })
  const { plan, selected } = state
  if (command.type === 'beginMove') {
    if (plan) return blocked('Verlegung bereits in Planung.')
    const reason = moveBlocker(state, selected)
    if (reason) return blocked(reason)
    const next = { from: selected, to: null, ships: shipsAt(state, selected) }
    return { ok: true, state: { ...state, plan: next } }
  }
  if (!plan) return blocked('Keine Verlegung geplant.')
  if (command.type === 'cancelMove') return { ok: true, state: { ...state, plan: null } }
  if (command.type === 'changeDestination') {
    return { ok: true, state: { ...state, plan: { ...plan, to: null } } }
  }

  const { from, ships } = plan
  const to = command.type === 'previewMove' ? command.to : plan.to
  if (to === null && command.type === 'sendFleet') return blocked('Zuerst ein Ziel wählen.')
  if (to === null || !planetIds.includes(to)) return blocked('Unbekannter Zielplanet.')
  const route = routeBetween(from, to)
  if (!route) return blocked('Keine direkte Warp-Route zum Ziel.')
  if (command.type === 'previewMove') {
    return { ok: true, state: { ...state, plan: { ...plan, to } } }
  }

  // Production or arrivals may have increased the inventory since the preview.
  if (shipsAt(state, from) < ships) return blocked('Nicht genügend imperiale Schiffe im Orbit.')
  const id = state.lastFlightId + 1
  if (!Number.isSafeInteger(id)) return blocked('Keine weitere Flugnummer verfügbar.')
  const durationMs = route.ticks * TICK_MS
  const flight = { id, from, to, ships, durationMs, remainingMs: durationMs }
  return {
    ok: true,
    state: {
      ...changeShips(state, from, -ships),
      plan: null, flights: [...state.flights, flight], lastFlightId: id,
    },
  }
}

// A fleet starts at confirmation, even when the current tick is already partly spent.
export function advanceFlights(state: GameState, simulatedMs: number): GameState {
  if (!state.flights.length) return state
  let next = state
  const flights: Flight[] = []
  for (const flight of state.flights) {
    if (flight.remainingMs <= simulatedMs) next = changeShips(next, flight.to, flight.ships)
    else flights.push({ ...flight, remainingMs: flight.remainingMs - simulatedMs })
  }
  return { ...next, flights }
}
