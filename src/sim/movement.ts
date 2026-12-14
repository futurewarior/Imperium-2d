import { planetIds, routeBetween, type PlanetId } from '../data/sector'
import { TICK_MS } from './clock'
import { outcome, record } from './campaign'
import type { Result } from './commands'
import { cargoAt, setGround, setOrbit, shipsAt, type Side } from './orbit'
import type { GameState } from './state'

export { cargoAt, shipsAt, type Side } from './orbit'

export interface Flight {
  readonly id: number
  readonly faction: Side
  readonly from: PlanetId
  readonly to: PlanetId
  readonly ships: number
  readonly troops: number
  readonly durationMs: number
  readonly remainingMs: number
}

export interface MovePlan {
  readonly from: PlanetId
  readonly to: PlanetId | null
  readonly ships: number
  readonly loadCargo: boolean
}

export type MovementCommand =
  | { type: 'beginMove' }
  | { type: 'previewMove', to: PlanetId }
  | { type: 'setCargo', enabled: boolean }
  | { type: 'changeDestination' }
  | { type: 'cancelMove' }
  | { type: 'sendFleet' }

export function knownEnemies(state: GameState, planet: PlanetId): { ship: number, troop: number } {
  const troop = state.owners[planet] === 'chaos' ? state.production[planet].units.troop : 0
  return { ship: shipsAt(state, planet, 'chaos'), troop }
}

export function moveBlocker(state: GameState, planet: PlanetId): string | null {
  if (outcome(state)) return 'Die Kampagne ist beendet.'
  if (!planetIds.includes(planet)) return 'Unbekannter Planet.'
  if (shipsAt(state, planet) < 1) return 'Keine imperialen Schiffe im Orbit.'
  return null
}

function payload(state: GameState, plan: MovePlan, side: Side): number {
  const local = plan.loadCargo && state.owners[plan.from] === side
    ? state.production[plan.from].units.troop : 0
  return cargoAt(state, plan.from, side) + local
}

export function plannedTroops(state: GameState): number {
  return state.plan ? payload(state, state.plan, 'imperium') : 0
}

export function handleMovement(state: GameState, command: MovementCommand, aiPlan?: MovePlan): Result {
  const blocked = (reason: string): Result => ({ ok: false, state, reason })
  const plan = aiPlan ?? state.plan
  const side = aiPlan ? 'chaos' : 'imperium'
  const { selected } = state
  if (command.type === 'beginMove') {
    if (plan) return blocked('Verlegung bereits in Planung.')
    const reason = moveBlocker(state, selected)
    if (reason) return blocked(reason)
    const next = { from: selected, to: null, ships: shipsAt(state, selected), loadCargo: false }
    return { ok: true, state: { ...state, plan: next } }
  }
  if (!plan) return blocked('Keine Verlegung geplant.')
  if (command.type === 'cancelMove') return { ok: true, state: { ...state, plan: null } }
  if (command.type === 'changeDestination') {
    return { ok: true, state: { ...state, plan: { ...plan, to: null, loadCargo: false } } }
  }

  const { from, ships } = plan
  const to = command.type === 'previewMove' ? command.to : plan.to
  if (to === null && command.type !== 'previewMove') return blocked('Zuerst ein Ziel wählen.')
  if (to === null || !planetIds.includes(to)) return blocked('Unbekannter Zielplanet.')
  const route = routeBetween(from, to)
  if (!route) return blocked('Keine direkte Warp-Route zum Ziel.')
  if (command.type === 'previewMove') {
    return { ok: true, state: { ...state, plan: { ...plan, to, loadCargo: false } } }
  }
  const local = state.owners[from] === side && state.production[from].units.troop > 0
  if (command.type === 'setCargo') {
    if (typeof command.enabled !== 'boolean') return blocked('Ungültige Transportauswahl.')
    if (command.enabled && !local) return blocked('Keine eigenen Bodentruppen zum Einschiffen.')
    return { ok: true, state: { ...state, plan: { ...plan, loadCargo: command.enabled } } }
  }

  if (!Number.isSafeInteger(ships) || ships < 1 || shipsAt(state, from, side) < ships) {
    return blocked('Nicht genügend Schiffe im Orbit.')
  }
  if (plan.loadCargo && !local) return blocked('Keine eigenen Bodentruppen zum Einschiffen.')
  const id = state.lastFlightId + 1
  if (!Number.isSafeInteger(id)) return blocked('Keine weitere Flugnummer verfügbar.')
  const durationMs = route.ticks * TICK_MS
  const troops = payload(state, plan, side)
  const flight: Flight = { id, faction: side, from, to, ships, troops, durationMs, remainingMs: durationMs }
  const departing = setOrbit(state, from, side, shipsAt(state, from, side) - ships, 0)
  return {
    ok: true,
    state: record({
      ...(plan.loadCargo ? setGround(departing, from, 0) : departing),
      plan: aiPlan ? state.plan : null, flights: [...state.flights, flight], lastFlightId: id,
    }, 'departure', to, side),
  }
}

// Flights are appended in ID order, which also breaks simultaneous arrival ties.
export function advanceFlights(state: GameState, simulatedMs: number): GameState {
  if (!state.flights.length) return state
  let next = state
  const flights: Flight[] = []
  for (const flight of state.flights) {
    const { to, faction, troops } = flight
    if (flight.remainingMs > simulatedMs) {
      flights.push({ ...flight, remainingMs: flight.remainingMs - simulatedMs })
      continue
    }
    const cargo = cargoAt(next, to, faction) + troops
    next = setOrbit(next, to, faction, shipsAt(next, to, faction) + flight.ships, cargo)
  }
  return { ...next, flights }
}
