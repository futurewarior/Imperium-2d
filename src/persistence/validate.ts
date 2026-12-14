import { DAILY_INCOME, START_REQUISITION } from '../data/economy'
import { products, starting } from '../data/production'
import { home, planetIds, routeBetween, target } from '../data/sector'
import { dayOf, TICK_MS } from '../sim/clock'
import { availableTroops } from '../sim/movement'
import { cargoAt, shipsAt } from '../sim/orbit'
import { isBuilding } from '../sim/production'
import type { GameState } from '../sim/state'
import { validEncounters } from './encounters'

function validProduction(state: GameState, budget: number): boolean {
  const ids = new Set<number>()
  let spent = 0
  for (const planet of planetIds) {
    const { buildings, queue, units } = state.production[planet]
    const owner = state.owners[planet]
    if (owner !== 'imperium' && queue.length) return false
    if (owner === 'neutral' && (buildings.length || units.ship || units.troop)) return false
    const slots = new Set(buildings)
    if (slots.size !== buildings.length) return false
    let previous = 0
    for (const { id, elapsedTicks, product } of queue) {
      if (id <= previous || id > state.lastDebitId || ids.has(id)) return false
      const { ticks, requires, cost } = products[product]
      if (elapsedTicks >= ticks || elapsedTicks > state.ticks || (previous && elapsedTicks)) return false
      if (requires && !buildings.includes(requires)) return false
      if (isBuilding(product)) {
        if (slots.has(product)) return false
        slots.add(product)
      }
      ids.add(id)
      previous = id
      spent += cost
    }
    if (slots.size > starting[planet].slots) return false
  }
  return spent <= budget - state.requisition
}

function validMovement(state: GameState, budget: number): boolean {
  const { plan, battle, pendingBattles } = state
  const contested = new Set(pendingBattles.map(contact => contact.planet))
  if (battle?.kind === 'orbit' && !battle.report) contested.add(battle.planet)
  let units = 0
  for (const planet of planetIds) {
    const owner = state.owners[planet]
    if ((owner === 'imperium' && state.visitingShips[planet])
      || (owner === 'chaos' && state.chaosVisitors[planet])) return false
    const contestedOrbit = contested.has(planet)
    if (shipsAt(state, planet) && shipsAt(state, planet, 'chaos') && !contestedOrbit) return false
    for (const side of ['imperium', 'chaos'] as const) {
      const cargo = cargoAt(state, planet, side)
      const ships = shipsAt(state, planet, side)
      if (cargo && (!ships || (owner === side && !contestedOrbit))) return false
      units += ships + cargo
    }
    units += state.production[planet].units.troop
  }
  let previous = 0
  const timeMs = state.ticks * TICK_MS + state.remainderMs
  for (const flight of state.flights) {
    const { id, from, to, durationMs, remainingMs } = flight
    const route = routeBetween(from, to)
    if (id <= previous || id > state.lastFlightId || !route || durationMs !== route.ticks * TICK_MS
      || remainingMs > durationMs || durationMs - remainingMs > timeMs) return false
    previous = id
    units += flight.ships + flight.troops
  }
  // An upper bound, not a reconstruction of costs or combat history.
  const initial = planetIds.reduce((sum, id) => sum + starting[id].units.ship + starting[id].units.troop, 0)
  if (units > initial + Math.floor(budget / Math.min(products.ship.cost, products.troop.cost))) return false
  if (!plan) return true
  const { from, to, troopsToLoad, ships } = plan
  return from === state.selected && ships <= shipsAt(state, from)
    && (!to || !!routeBetween(from, to))
    && (!troopsToLoad || (!!to && troopsToLoad <= availableTroops(state, from)))
}

export function invalidReason(state: GameState): string | null {
  if (state.owners[home] === 'neutral' || state.owners[target] === 'neutral') return 'Eine Hauptwelt fehlt.'
  if (state.log.some((entry, i, entries) => entry.tick > state.ticks || entry.tick < (entries[i - 1]?.tick ?? 0))) {
    return 'Die Zeitangaben im Meldungslog sind ungültig.'
  }
  const budget = START_REQUISITION + (dayOf(state.ticks) - 1) * DAILY_INCOME
  if (state.requisition > budget) return 'Die Requisition passt nicht zur Spielzeit.'
  if (!validProduction(state, budget)) return 'Gebäude oder Bauaufträge sind widersprüchlich.'
  if (!validEncounters(state)) return 'Gefecht oder Verlustbericht ist widersprüchlich.'
  if (!validMovement(state, budget)) return 'Orbit, Einheiten oder Flugroute sind ungültig.'
  return null
}
