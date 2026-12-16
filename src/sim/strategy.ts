import { capitalOf, frontOf, objectiveOf, playerOf, rivalOf } from '../data/addons/registry'
import { invasionTick } from '../data/charters'
import { layers, nextFort, fortStats } from '../data/defenses'
import type { ProductId } from '../data/production'
import type { PlanetId } from '../data/sector'
import type { AiAction } from './ai'
import { assessment, forces, landingBlocker } from './combat'
import { fortAt, hostileFort } from './defenses'
import { join, type Formation } from './formations'
import { localAt, withManifest } from './movement'
import { aboardAt, fleetAt, groundAt, shipsAt } from './orbit'
import { orderBlocker } from './production'
import type { GameState } from './state'

// Never sample a player's queued plans. Evaluate only the forces already on
// station. Escort and passengers share a flight but disembark in a separate order.
export function strategy(state: GameState, planning = false): AiAction | null {
  const ai = rivalOf(state), player = playerOf(state)
  const { base } = frontOf(ai, state)
  const capital = objectiveOf(state), goal = capitalOf(state)
  const sites = [capital, base].filter(p => state.owners[p] === ai)
  const order = (planet: PlanetId, product: ProductId): AiAction | null =>
    !planning && orderBlocker(state, planet, product, ai) ? null
      : { type: 'order', planet, product, id: state.chaosOrders + 1 }

  function send(from: PlanetId, to: PlanetId): AiAction {
    const troops = localAt(state, from, ai)
    const fleet = fleetAt(state, from, ai)
    return { type: 'sendFleet', plan: { from, to, ships: fleet.total, troopsToLoad: troops.total,
      ...withManifest(fleet, troops) } }
  }

  function wins(kind: 'ground' | 'orbit', at: PlanetId, force: Formation) {
    if (!force.total) return false
    const fort = hostileFort(state, at, kind, ai)
    const defender = fort || kind === 'ground' ? state.owners[at] : player
    const enemy = kind === 'ground' ? groundAt(state, at) : fleetAt(state, at, player)
    if (defender === 'neutral' && enemy.total) return false
    return assessment({ kind, attacker: ai, defender, ...forces(force, enemy),
      ...(fort && { siege: { fort, moves: [] } }) }, ai).won
  }

  const mayAttack = planning || state.ticks >= invasionTick
  if (mayAttack && !landingBlocker(state, goal, ai) && wins('ground', goal, aboardAt(state, goal, ai))) {
    return { type: 'land', planet: goal }
  }
  for (const planet of sites) {
    if (state.production[planet].queue.length || shipsAt(state, planet, player)) continue
    const threatened = state.flights.some(f => f.to === planet && f.faction === player)
    for (const layer of layers) {
      const current = fortAt(state, planet, layer)
      const product = nextFort(layer, current)
      if (product && (!current || current.hp < fortStats[layer][current.tier].hp || threatened)) {
        const action = order(planet, product)
        if (action) return action
      }
    }
  }
  if (state.flights.some(f => f.faction === ai)) return null

  const middle = shipsAt(state, 'nivis', ai) ? 'nivis' : 'helion'
  const staging = fleetAt(state, middle, ai)
  const station = fleetAt(state, goal, ai)
  const passengers = aboardAt(state, goal, ai)
  const ready = (fleet: Formation, troops: Formation) =>
    wins('orbit', goal, join(fleet, station)) && wins('ground', goal, join(troops, passengers))
  if (mayAttack && staging.total && ready(staging, aboardAt(state, middle, ai))) return send(middle, goal)

  let fleet = staging, troops = aboardAt(state, middle, ai)
  for (const site of sites) {
    fleet = join(fleet, fleetAt(state, site, ai))
    troops = join(troops, groundAt(state, site))
  }
  const routeClear = wins('orbit', middle, fleet)
  const needShips = !routeClear || !wins('orbit', goal, join(fleet, station))
    || fleet.total < (goal === 'varkos' ? 6 : 5) && !station.total
  const needTroops = !wins('ground', goal, join(troops, passengers)) || troops.total + passengers.total < 4
  const holdBase = sites.includes(base)
  const depot = holdBase ? base : capital
  const depotFleet = shipsAt(state, depot, ai)
  if (state.production[depot].queue.length) return null
  const build = (product: 'ship' | 'troop', needs: 'shipyard' | 'garrison') =>
    order(depot, state.production[depot].buildings.includes(needs) ? product : needs)
  if (mayAttack && !needShips && !needTroops) {
    if (holdBase && depotFleet) return send(base, capital)
    if (holdBase && groundAt(state, base).total) return build('ship', 'shipyard')
    if (shipsAt(state, capital, ai)) return send(capital, middle)
  }
  // Stop procurement against an impossibly large force. Idle fast-forward can
  // then skip directly to the next production completion or arriving fleet.
  if ((needShips || !depotFleet && !shipsAt(state, capital, ai)) && fleet.total < 32) return build('ship', 'shipyard')
  if (needTroops && troops.total < 32) return build('troop', 'garrison')
  return null
}
