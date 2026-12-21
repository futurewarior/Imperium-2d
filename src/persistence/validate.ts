import { isFort, nextFort, fortProducts, layers, fortStats } from '../data/defenses'
import { regroupMs, retreatTargets } from '../sim/retreat'
import { fortAt, startTier, neutralFort } from '../sim/defenses'
import { activeArmies, canPair, capitalOf, frontOf, objectiveOf, packs, playerOf, rivalOf, seatOf } from '../data/addons/registry'
import { campaignBudget } from './charters'
import { buildTicks } from '../sim/charters'
import { defensePlan, productFor, starting } from '../data/production'
import { planetIds, routeBetween } from '../data/sector'
import { TICK_MS } from '../sim/clock'
import { localAt, planFleet, planLoad } from '../sim/movement'
import { contains, specialists } from '../sim/formations'
import { cargoAt, fleetAt, shipsAt } from '../sim/orbit'
import { aiBalance, isBuilding } from '../sim/production'
import { classicState, type GameState } from '../sim/state'
import { validEncounters } from './encounters'

function validProduction(state: GameState, budget: number): boolean {
  const ai = rivalOf(state)
  const defenseOrders = defensePlan(state)
  const ids = new Set(state.charters?.map(entry => entry.id))
  let spent = 0, queuedAi = 0
  const aiIds = new Set<number>()
  const d = state.defenses
  const modern = state.aiRules === 2 || state.neutralRules === 1
  if (modern && (!d || d.since !== 0 || d.prior !== 0)) return false
  if (d) {
    const orders = state.chaosOrders - d.prior
    if (d.since > state.ticks || d.prior > state.chaosOrders || (d.prior && d.since < 20 + d.prior * 10)
      || orders > Math.floor(state.ticks / 10) - Math.floor(d.since / 10)
      || aiBalance(state) < 0 || d.spent < orders * 10 || d.spent > orders * 72) return false
  }
  for (const planet of planetIds) {
    const { buildings, queue, units } = state.production[planet]
    const owner = state.owners[planet]
    if (d) for (const layer of layers) {
      const current = d.sites[planet][layer]
      const tier = startTier(planet, layer, state.neutralRules)
      if (modern && state.ticks === 0 || state.neutralRules === 1 && owner === 'neutral' && !state.lastBattleId) {
        if ((current?.tier ?? 0) !== tier || current && current.hp !== fortStats[layer][current.tier].hp) return false
      }
      if (!current) continue
      if (current.hp > fortStats[layer][current.tier].hp) return false
      if (owner === 'neutral' && !neutralFort(planet, layer, current.tier, state.neutralRules)) return false
      if (state.ticks === 0 && current.tier > tier) return false
    }
    if (owner === ai && queue.length && planet !== frontOf(ai, state).base
      && (!d || planet !== frontOf(ai, state).capital)) return false
    if (owner === 'neutral' && (buildings.length || units.ship || units.troop)) return false
    const slots = new Set(buildings)
    if (slots.size !== buildings.length) return false
    const orders = new Set<string>()
    let previous = 0
    for (const { id, elapsedTicks, product } of queue) {
      if (owner === 'neutral' || id <= previous) return false
      if (owner === ai) {
        if (id > state.chaosOrders || aiIds.has(id)) return false
        aiIds.add(id)
        if (!d || id <= d.prior) {
          if (planet !== frontOf(ai, state).base || product !== defenseOrders[id - 1]) return false
        } else {
          if (state.aiRules === 2) {
            const at = state.ticks - elapsedTicks
            if (queue.length !== 1 || at % 10 || at < 20 + id * 10 || elapsedTicks < (state.chaosOrders - id) * 10) return false
          } else if (!isFort(product) && !['shipyard', 'garrison', 'ship', 'troop'].includes(product)) return false
          queuedAi += productFor(owner, product).cost
        }
      } else if (id > state.lastDebitId || ids.has(id)) return false
      if (isFort(product)) {
        const { layer } = fortProducts[product]
        if (!state.defenses || orders.has(layer) || nextFort(layer, fortAt(state, planet, layer)) !== product) return false
        orders.add(layer)
      }
      const { requires, cost } = productFor(owner, product)
      const ticks = buildTicks(state, owner, product, id)
      if (elapsedTicks >= ticks || elapsedTicks > state.ticks || (previous && elapsedTicks)) return false
      if (requires && !buildings.includes(requires)) return false
      if (isBuilding(product)) {
        if (slots.has(product)) return false
        slots.add(product)
      }
      if (owner === playerOf(state)) {
        ids.add(id)
        spent += cost
      }
      previous = id
    }
    if (slots.size > starting[planet].slots) return false
  }
  if (d && queuedAi > d.spent) return false
  if (d && state.aiRules === 2) {
    const completed = state.chaosOrders - aiIds.size
    if (d.spent - queuedAi < completed * 10 || d.spent - queuedAi > completed * 72) return false
  }
  return spent <= budget - state.requisition && (!state.chaosOrders || state.ticks >= 20 + state.chaosOrders * 10)
}

function validMovement(state: GameState, budget: number): boolean {
  const { plan, battle, pendingBattles } = state
  const contested = new Set(pendingBattles.map(contact => contact.planet))
  if (battle?.kind === 'orbit' && !battle.report) contested.add(battle.planet)
  let units = 0
  for (const planet of planetIds) {
    const owner = state.owners[planet]
    if (owner !== 'neutral' && state[frontOf(owner, state).visitors][planet]) return false
    const contestedOrbit = contested.has(planet)
    if (shipsAt(state, planet) && shipsAt(state, planet, rivalOf(state)) && !contestedOrbit) return false
    for (const side of activeArmies(state)) {
      const cargo = cargoAt(state, planet, side)
      const ships = shipsAt(state, planet, side)
      if (ships && owner !== side && fortAt(state, planet, 'orbit') && !contestedOrbit) {
        // A report between two fleets at a neutral station precedes its follow-up.
        if (owner !== 'neutral' || !battle?.report || battle.kind !== 'orbit') return false
      }
      const mix = state.rosters[planet][seatOf(side, state)]
      if (specialists(mix.fleet) > ships || specialists(mix.troops) > cargo) return false
      if (cargo && (!ships || (owner === side && !contestedOrbit))) return false
      units += ships + cargo
    }
    if (specialists(state.rosters[planet].ground) > state.production[planet].units.troop) return false
    units += state.production[planet].units.troop
  }
  let previous = 0, lastRetreat = 0
  const timeMs = state.ticks * TICK_MS + state.remainderMs
  for (const flight of state.flights) {
    const { id, from, to, durationMs, remainingMs } = flight
    if (flight.manifest && (specialists(flight.manifest.fleet) > flight.ships
      || specialists(flight.manifest.troops) > flight.troops)) return false
    const route = routeBetween(from, to)
    if (id <= previous || id > state.lastFlightId || !route || durationMs !== route.ticks * TICK_MS + regroupMs(flight)
      || remainingMs > durationMs || durationMs - remainingMs > timeMs) return false
    if (flight.retreat) {
      const { at, battleId } = flight.retreat
      if (flight.faction !== playerOf(state) || at !== timeMs - (durationMs - remainingMs)
        || battleId <= lastRetreat || battleId > (battle?.id ?? state.lastBattleId)
        || battleId === battle?.id && !battle.retreat || at === timeMs && !retreatTargets(state, from).includes(to)) return false
      lastRetreat = battleId
    }
    previous = id
    units += flight.ships + flight.troops
  }
  // An upper bound, not a reconstruction of costs or combat history.
  const initial = planetIds.reduce((sum, id) => sum + starting[id].units.ship + starting[id].units.troop, 0)
  if (units > initial + Math.max(0, state.chaosOrders - (state.defenses ? 0 : 1))
    + Math.floor(budget / Math.min(...Object.values(packs[playerOf(state)].units).map(unit => unit.cost)))) return false
  if (!plan) return true
  const { from, to, troopsToLoad } = plan
  return from === state.selected && contains(fleetAt(state, from), planFleet(plan))
    && (!to || !!routeBetween(from, to))
    && (!troopsToLoad || !!to) && contains(localAt(state, from), planLoad(plan))
}

export function invalidReason(state: GameState): string | null {
  if (!canPair(playerOf(state), rivalOf(state))) return 'Unzulässige Gegnerwahl.'
  const home = capitalOf(state), target = objectiveOf(state)
  const active = activeArmies(state)
  const involved = [state.battle, ...state.pendingBattles]
  if (Object.values(state.owners).some(side => side !== 'neutral' && !active.includes(side))
    || state.log.some(e => !active.includes(e.side)) || state.flights.some(f => !active.includes(f.faction))
    || involved.some(b => b && (!active.includes(b.attacker) || (b.defender !== 'neutral' && !active.includes(b.defender))))) {
    return 'Fraktion gehört nicht zu dieser Kampagne.'
  }
  if (state.owners[home] === 'neutral' || state.owners[target] === 'neutral') return 'Eine Hauptwelt fehlt.'
  if (!state.ticks || !state.lastBattleId) {
    const original = classicState(state.build, ...active).owners
    if (planetIds.some(id => state.owners[id] !== original[id])) return 'Der Planetenbesitz passt nicht zur Startaufstellung.'
  }
  if (state.owners[home] === rivalOf(state) && state.owners[target] === playerOf(state)) {
    return 'Beide Hauptwelten können nicht gleichzeitig erobert sein.'
  }
  if (state.log.some((entry, i, entries) => entry.tick > state.ticks || entry.tick < (entries[i - 1]?.tick ?? 0))) {
    return 'Die Zeitangaben im Meldungslog sind ungültig.'
  }
  const budget = campaignBudget(state)
  if (budget === null) return 'Die Wirtschaftsentscheidungen sind widersprüchlich.'
  if (state.requisition > budget) return 'Die Requisition passt nicht zur Spielzeit.'
  if (!validProduction(state, budget)) return 'Gebäude oder Bauaufträge sind widersprüchlich.'
  if (!validEncounters(state)) return 'Gefecht oder Verlustbericht ist widersprüchlich.'
  if (!validMovement(state, budget)) return 'Orbit, Einheiten oder Flugroute sind ungültig.'
  return null
}
