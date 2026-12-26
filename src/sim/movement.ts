import { travelTicks } from '../sim/intel'
import { hostileFort } from './defenses'
import { packs, playerOf, rivalOf } from '../data/addons/registry'
import { land, naval, type LandId } from '../data/classes'
import { planetIds, routeBetween, type PlanetId } from '../data/sector'
import { TICK_MS } from './clock'
import { outcome, record } from './campaign'
import type { Result } from './commands'
import { aboardAt, fleetAt, groundAt, setGround, shipsAt, station, type Side } from './orbit'
import { batch, contains, group, join, quantity, ranks, remove, specialists, strongest,
  type Formation, type Manifest } from './formations'
import type { GameState } from './state'

export { cargoAt, shipsAt, type Side } from './orbit'

export interface Flight {
  readonly retreat?: { readonly battleId: number, readonly at: number }
  readonly manifest?: Manifest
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
  readonly manifest?: Manifest
  readonly from: PlanetId
  readonly to: PlanetId | null
  readonly ships: number
  /** Fixed number of local troops to embark, excluding units already in orbit. */
  readonly troopsToLoad: number
}

export type MovementCommand =
  | { type: 'beginMove' }
  | { type: 'previewMove', to: PlanetId }
  | { type: 'setShips', count: number, unit?: typeof naval[number] }
  | { type: 'setCargo', count: number }
  | { type: 'setLoad', unit: LandId, count: number }
  | { type: 'changeDestination' }
  | { type: 'cancelMove' }
  | { type: 'sendFleet' }

export function knownEnemies(state: GameState, planet: PlanetId): { ship: number, troop: number } {
  const troop = state.owners[planet] === rivalOf(state) ? state.production[planet].units.troop : 0
  return { ship: shipsAt(state, planet, rivalOf(state)), troop }
}

export function moveBlocker(state: GameState, planet: PlanetId): string | null {
  if (outcome(state)) return 'Die Kampagne ist beendet.'
  if (!planetIds.includes(planet)) return 'Unbekannter Planet.'
  if (hostileFort(state, planet, 'orbit', playerOf(state)) && shipsAt(state, planet)) return 'Orbitalverteidigung aktiv.'
  if (shipsAt(state, planet) < 1) return packs[playerOf(state)].noFleet
  return null
}

export function availableTroops(state: GameState, planet: PlanetId, side: Side = playerOf(state)): number {
  return state.owners[planet] === side ? state.production[planet].units.troop : 0
}

export function withManifest(fleet: Formation, troops: Formation) {
  return specialists(fleet) || specialists(troops)
    ? { manifest: { fleet: ranks(fleet), troops: ranks(troops) } } : {}
}

export function planFleet(plan: MovePlan) {
  return group(plan.ships, plan.manifest?.fleet)
}

export function planLoad(plan: MovePlan) {
  return group(plan.troopsToLoad, plan.manifest?.troops)
}

export function localAt(state: GameState, from: PlanetId, side: Side = playerOf(state)) {
  return state.owners[from] === side ? groundAt(state, from) : group(0)
}

export function embarked(state: GameState, plan: MovePlan, side: Side = playerOf(state)) {
  return join(aboardAt(state, plan.from, side), planLoad(plan))
}

function revise(plan: MovePlan, to: PlanetId | null, soldiers = group(0), fleet = planFleet(plan)): MovePlan {
  return { from: plan.from, to, ships: fleet.total, troopsToLoad: soldiers.total, ...withManifest(fleet, soldiers) }
}

export function plannedTroops(state: GameState): number {
  return state.plan ? embarked(state, state.plan).total : 0
}

export function handleMovement(state: GameState, command: MovementCommand, aiPlan?: MovePlan): Result {
  const blocked = (reason: string): Result => ({ ok: false, state, reason })
  const plan = aiPlan ?? state.plan
  const side = aiPlan ? rivalOf(state) : playerOf(state)
  const { selected } = state
  if (command.type === 'beginMove') {
    if (plan) return blocked('Verlegung bereits in Planung.')
    const reason = moveBlocker(state, selected)
    if (reason) return blocked(reason)
    const fleet = fleetAt(state, selected)
    const next = { from: selected, to: null, ships: fleet.total, troopsToLoad: 0, ...withManifest(fleet, group(0)) }
    return { ok: true, state: { ...state, plan: next } }
  }
  if (!plan) return blocked('Keine Verlegung geplant.')
  if (command.type === 'cancelMove') return { ok: true, state: { ...state, plan: null } }
  if (command.type === 'changeDestination') {
    return { ok: true, state: { ...state, plan: revise(plan, null) } }
  }

  const { from, ships } = plan
  if (command.type === 'setShips') {
    // A plan is an explicit selection. Reinforcements join only when selected again.
    const { count, unit } = command
    const stock = fleetAt(state, from, side)
    if (!Number.isSafeInteger(count) || count < 0 || count > stock.total
      || unit !== undefined && (!naval.includes(unit) || count > quantity(stock, unit))) {
      return blocked('Ungültige Schiffsklasse oder zu wenige Schiffe im Orbit.')
    }
    const selected = planFleet(plan)
    const fleet = unit === undefined ? strongest(stock, count)
      : join(remove(selected, batch(unit, quantity(selected, unit))), batch(unit, count))
    if (!fleet.total) return blocked('Mindestens ein Schiff muss mitfliegen.')
    if (!contains(stock, fleet)) return blocked('Die gewählte Flotte ist nicht mehr verfügbar.')
    return { ok: true, state: { ...state, plan: revise(plan, plan.to, planLoad(plan), fleet) } }
  }
  const to = command.type === 'previewMove' ? command.to : plan.to
  if (to === null && command.type !== 'previewMove') return blocked('Zuerst ein Ziel wählen.')
  if (to === null || !planetIds.includes(to)) return blocked('Unbekannter Zielplanet.')
  const route = routeBetween(from, to)
  if (!route) return blocked('Keine direkte Warp-Route zum Ziel.')
  if (command.type === 'previewMove') {
    if (to === plan.to) return { ok: true, state }
    return { ok: true, state: { ...state, plan: revise(plan, to) } }
  }
  // Validate again at departure. A preview never reserves units or follows new recruits.
  const stock = localAt(state, from, side)
  const local = stock.total
  if (command.type === 'setLoad') {
    const { unit, count } = command
    if (!land.includes(unit) || !Number.isSafeInteger(count) || count < 0 || count > quantity(stock, unit)) {
      return blocked('Ungültige Klasse oder zu wenige Trupps vor Ort.')
    }
    const loaded = planLoad(plan)
    const updated = join(remove(loaded, batch(unit, quantity(loaded, unit))), batch(unit, count))
    return { ok: true, state: { ...state, plan: revise(plan, to, updated) } }
  }
  const count = command.type === 'setCargo' ? command.count : plan.troopsToLoad
  if (!Number.isSafeInteger(count) || count < 0) return blocked('Ungültige Anzahl an Bodentrupps.')
  if (count > local) return blocked(local ? 'Nur ' + local + ' vor Ort verfügbar.' : 'Keine eigenen Bodentruppen zum Einschiffen.')
  if (command.type === 'setCargo') {
    return { ok: true, state: { ...state, plan: revise(plan, to, strongest(stock, count)) } }
  }

  if (hostileFort(state, from, 'orbit', side)) return blocked('Orbitalverteidigung aktiv.')
  const fleet = planFleet(plan)
  if (!Number.isSafeInteger(ships) || ships < 1 || !contains(fleetAt(state, from, side), fleet)) {
    return blocked('Nicht genügend Schiffe im Orbit.')
  }
  if (!contains(stock, planLoad(plan))) return blocked('Die gewählte Klasse ist nicht mehr verfügbar.')
  const id = state.lastFlightId + 1
  if (!Number.isSafeInteger(id)) return blocked('Keine weitere Flugnummer verfügbar.')
  const durationMs = travelTicks(state, route) * TICK_MS
  const payload = embarked(state, plan, side)
  const flight: Flight = { id, faction: side, from, to, ships, troops: payload.total, durationMs, remainingMs: durationMs,
    ...withManifest(fleet, payload) }
  const departing = station(state, from, side, remove(fleetAt(state, from, side), fleet), group(0))
  return {
    ok: true,
    state: record({
      ...(count ? setGround(departing, from, remove(stock, planLoad(plan))) : departing),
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
    const cargo = join(aboardAt(next, to, faction), group(troops, flight.manifest?.troops))
    const fleet = join(fleetAt(next, to, faction), group(flight.ships, flight.manifest?.fleet))
    next = station(next, to, faction, fleet, cargo)
  }
  return { ...next, flights }
}
