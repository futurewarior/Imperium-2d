import { capitalOf, frontOf, objectiveOf, playerOf, rivalOf } from '../data/addons/registry'
import { neighbours, planetIds, routeBetween, type PlanetId } from '../data/atlas'
import { invasionTick } from '../data/charters'
import { layers, nextFort, fortProducts } from '../data/defenses'
import type { ProductId } from '../data/production'
import { scenarios } from '../data/scenarios'
import type { AiAction } from './ai'
import { quote } from './charters'
import { assessment, forces, landingBlocker } from './combat'
import { fortAt, hostileFort } from './defenses'
import { join, type Formation } from './formations'
import { shadow, travelTicks } from './intel'
import { localAt, withManifest } from './movement'
import { aboardAt, fleetAt, groundAt, shipsAt } from './orbit'
import { orderBlocker } from './production'
import { recoverBlocker } from './salvage'
import type { GameState } from './state'

// The weather-aware player uses only current observations, public routes and
// their own queues. It proposes one normal dispatcher action per decision.
export function operation(s: GameState): AiAction | null {
  const ai = rivalOf(s), foe = playerOf(s)
  const home = objectiveOf(s), goal = capitalOf(s)
  const base = frontOf(ai, s).base
  const mode = s.expedition!.mode
  const focus: readonly PlanetId[] = mode === 'free' ? [] : scenarios[mode].focus
  const owns = (p: PlanetId) => s.owners[p] === ai
  const threatened = (p: PlanetId) => s.flights.some(f => f.faction === foe && f.to === p)
  const fleet = (p: PlanetId) => fleetAt(s, p, ai)
  const load = (p: PlanetId) => join(localAt(s, p, ai), aboardAt(s, p, ai))
  const order = (planet: PlanetId, product: ProductId): AiAction | null =>
    s.production[planet].queue.length || orderBlocker(s, planet, product, ai) ? null :
      { type: 'order', id: s.chaosOrders + 1, planet, product }
  function send(from: PlanetId, to: PlanetId): AiAction {
    const ships = fleet(from), troops = localAt(s, from, ai)
    return { type: 'sendFleet', plan: { from, to, ships: ships.total, troopsToLoad: troops.total, ...withManifest(ships, troops) } }
  }
  function wins(kind: 'orbit' | 'ground', p: PlanetId, force: Formation) {
    if (!force.total || shadow(s, p, ai)) return false
    const fort = hostileFort(s, p, kind, ai)
    const defender = kind === 'ground' || fort ? s.owners[p] : foe
    const enemy = kind === 'ground' ? groundAt(s, p) : fleetAt(s, p, foe)
    if (defender === 'neutral' && enemy.total) return false
    return assessment({ kind, attacker: ai, defender, ...forces(force, enemy),
      ...(fort && { siege: { fort, moves: [] } }) }, ai).won
  }
  const alert = threatened(home) || shipsAt(s, home, foe) > 0
  const sites = [home, base].filter(owns)
  for (const p of sites) {
    for (const layer of layers) {
      const current = fortAt(s, p, layer)
      const product = nextFort(layer, current)
      if (!product || (current && !fortProducts[product].repair && !threatened(p))) continue
      // An unthreatened heavy repair can wait for a pressure spike to pass.
      if (!threatened(p) && quote(s, ai, product, p) > fortProducts[product].ticks) continue
      const action = order(p, product)
      if (action) return action
    }
  }
  const busy = s.flights.some(f => f.faction === ai)
  if (alert && !busy && fleet(base).total && wins('orbit', home, join(fleet(home), fleet(base)))) return send(base, home)
  const assault = s.ticks >= invasionTick
  for (const id of [goal, ...focus]) {
    if ((id !== goal || assault) && !landingBlocker(s, id, ai) && wins('ground', id, aboardAt(s, id, ai))) {
      return { type: 'land', planet: id }
    }
  }
  const available = planetIds.filter(p => fleet(p).total && !threatened(p))
  if (!busy && !alert) {
    const adjacent = (p: PlanetId) => available.filter(from => routeBetween(from, p))
      .sort((a, b) => travelTicks(s, routeBetween(a, p)!) - travelTicks(s, routeBetween(b, p)!))
    if (assault) for (const from of adjacent(goal)) {
      if (wins('orbit', goal, join(fleet(from), fleet(goal))) && wins('ground', goal, join(load(from), load(goal)))) {
        return send(from, goal)
      }
    }
    // A small patrol may contest a flank from tick 30. Preserve the capital
    // reserve when the only prize is a neutral outpost.
    const options = focus.filter(id => !owns(id) && !shadow(s, id, ai))
      .sort((a, b) => Number(s.owners[b] === foe) - Number(s.owners[a] === foe))
    for (const id of options) {
      for (const from of adjacent(id)) {
        if (from === home && s.owners[id] === 'neutral') continue
        if (from === home && fleet(from).total < 2) continue
        if (!wins('orbit', id, join(fleet(from), fleet(id))) || !wins('ground', id, join(load(from), load(id)))) continue
        return send(from, id)
      }
    }
    for (const f of s.expedition!.fields) {
      if (!recoverBlocker(s, f, ai)) return { type: 'recover', id: f.id }
    }
    if (assault && fleet(home).total && wins('orbit', goal, fleet(home)) && wins('ground', goal, load(home))) {
      const waypoints = neighbours(home).filter(p => routeBetween(p, goal) && wins('orbit', p, fleet(home)))
      const cost = (p: PlanetId) => travelTicks(s, routeBetween(home, p)!) + travelTicks(s, routeBetween(p, goal)!)
        + (hostileFort(s, p, 'orbit', ai) ? 10 : 0)
      const via = waypoints.sort((a, b) => cost(a) - cost(b))[0]
      if (via) return send(home, via)
    }
  }
  // Concentrate the second wave at home. If the orbit is lost, build relief
  // next door and bring it back after the local defence has been assessed.
  const depot = shipsAt(s, home, foe) && owns(base) ? base : home
  const ships = fleet(depot).total, troops = load(depot).total
  const site = s.production[depot]
  const train = (ship: boolean) => {
    const facility = ship ? 'shipyard' : 'garrison'
    return order(depot, site.buildings.includes(facility) ? ship ? 'ship' : 'troop' : facility)
  }
  if (ships < 32 && (alert || ships <= troops || troops >= 4 && !wins('orbit', goal, fleet(depot)))) return train(true)
  if (troops < 32 && (troops < 4 || !wins('ground', goal, load(depot)))) return train(false)
  if (ships < 12) return train(true)
  return null
}
