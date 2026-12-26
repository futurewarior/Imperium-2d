import { doctrines } from '../data/aiDoctrine'
import { routeBetween, type PlanetId } from '../data/atlas'
import { invasionTick } from '../data/charters'
import { fortProducts, layers, nextFort, type FortProduct } from '../data/defenses'
import type { ProductId } from '../data/production'
import type { AiAction } from './ai'
import { forecastBattle, purchase, type Need } from './aiPurchase'
import type { AiView } from './aiView'
import { TICK_MS } from './clock'
import { join, strongest, type Formation } from './formations'
import { travelDuring } from './intel'
import { withManifest } from './movement'

// During scheduling only, return an unaffordable order so the clock can wake on the next payment.
export function actions(view: AiView, planning: boolean) {
  const { side, foe, sites, flights } = view
  const threatened = (p: PlanetId) => flights.some(f => f.to === p && f.faction === foe)
  const busy = flights.some(f => f.faction === side)
  function order(planet: PlanetId, product: ProductId): AiAction | null {
    const site = sites[planet]
    if (site.owner !== side || site.queue?.length || !planning && !site.offers?.[product]) return null
    return { type: 'order', id: view.nextOrder, planet, product }
  }
  function train(need: Need): AiAction | null {
    const { from, kind } = need, site = sites[from]
    if (site.owner !== side || site.queue?.length) return null
    const building = kind === 'orbit' ? 'shipyard' : 'garrison'
    if (!site.buildings.includes(building)) return order(from, building)
    const pick = purchase(view, { allowSaving: true, ...need })
    if (!pick || pick.wait && !planning) return null
    const target = sites[need.target], enemy = kind === 'orbit' ? target.enemy?.fleet : target.enemy?.ground
    const basic = kind === 'orbit' ? 'ship' : 'troop'
    if (doctrines[side].priority === 'recovery' && !pick.won && enemy && pick.remainingEnemy === enemy.total
      && pick.remainingFort === (target.forts[kind]?.hp ?? 0) && site.offers?.[basic]) return order(from, basic)
    return { type: 'order', id: view.nextOrder, planet: from, product: pick.product }
  }
  function send(from: PlanetId, to: PlanetId, reserve = 0): AiAction {
    const { fleet, local } = sites[from]
    const wing = reserve ? strongest(fleet, fleet.total - reserve) : fleet
    return { type: 'sendFleet', plan: { from, to, ships: wing.total, troopsToLoad: local.total, ...withManifest(wing, local) } }
  }
  const wins = (kind: Need['kind'], id: PlanetId, force: Formation) => forecastBattle(view, kind, id, force)?.won === true
  function canLand(id: PlanetId) {
    const p = sites[id]
    return !view.inBattle && p.owner !== side && p.fleet.total > 0 && !p.forts.orbit
      && p.enemy?.fleet.total === 0 && wins('ground', id, p.aboard)
  }
  return { threatened, busy, order, train, send, wins, canLand }
}
type Actions = ReturnType<typeof actions>

// A threatened site preempts other operations even when help would arrive too late.
export function relief(view: AiView, a: Actions) {
  const { side, foe, home, base, sites, flights } = view
  const target = [home, base].find(p => sites[p].owner === side && (a.threatened(p) || sites[p].enemy?.fleet.total))
  if (!target) return null
  const site = sites[target], source = target === home ? base : home, occupied = !!site.enemy?.fleet.total
  const incoming = flights.filter(f => f.faction === foe && f.to === target)
  const time = Math.min(...incoming.map(f => f.remainingMs / TICK_MS))
  const reserve = source === home ? 1 : 0, fleet = sites[source].fleet
  const route = routeBetween(source, target)
  if (route && !flights.some(f => f.faction === side && f.to === target) && sites[source].owner === side
    && !a.threatened(source) && fleet.total > reserve && travelDuring(view.active, route) <= time
    && a.wins('orbit', target, join(site.fleet, strongest(fleet, fleet.total - reserve)))) {
    return { action: a.send(source, target, reserve) }
  }
  if (!occupied) for (const layer of layers) {
    const next = nextFort(layer, site.forts[layer])
    if (next && (site.offers?.[next] ?? Infinity) <= time) {
      const action = a.order(target, next)
      if (action) return { action }
    }
  }
  const from = occupied && sites[source].owner === side ? source : target
  if (!sites[from].buildings.includes('shipyard') && (sites[from].offers?.shipyard ?? Infinity) > time) return { action: null }
  return { action: a.train({ kind: 'orbit', from, target, deadline: view.ticks + time, allowSaving: false, force: sites[from].fleet }) }
}

export function maintenance(view: AiView, a: Actions) {
  const { sites, side, home, base } = view
  const policy = doctrines[side].maintenance
  const options: { planet: PlanetId, product: FortProduct, priority: number, repair: boolean }[] = []
  for (const planet of [home, base]) {
    const site = sites[planet]
    if (site.owner !== side || site.enemy?.fleet.total) continue
    for (const layer of layers) {
      const current = site.forts[layer], product = nextFort(layer, current)
      if (!product || current && !fortProducts[product].repair) continue
      const { ticks, cost } = fortProducts[product]
      if ((site.offers?.[product] ?? Infinity) > ticks) continue
      const priority = policy === 'cost' ? cost : policy === 'yard' ? Number(!site.buildings.includes('shipyard')) : Number(planet !== home)
      options.push({ planet, product, priority, repair: !!current })
    }
  }
  options.sort((x, y) => Number(y.repair) - Number(x.repair) || x.priority - y.priority)
  const first = options[0]
  return first ? a.order(first.planet, first.product) : null
}

export function planFront(view: AiView, planning = false): AiAction | null {
  const { home, base, goal, side, sites } = view
  const a = actions(view, planning), alert = relief(view, a)
  if (alert) return alert.action
  const { busy, train, send, wins, canLand } = a
  const attack = planning || view.ticks >= invasionTick
  if (attack && canLand(goal)) return { type: 'land', planet: goal }
  const held = [home, base].filter(p => sites[p].owner === side)
  const repair = maintenance(view, a)
  if (busy) return repair
  const middle = sites.nivis.fleet.total ? 'nivis' : 'helion'
  const { fleet: orbit, aboard: cargo } = sites[goal]
  let { fleet, aboard: troops } = sites[middle]
  if (repair && doctrines[side].priority !== 'breakthrough') return repair
  if (attack && fleet.total && wins('orbit', goal, join(fleet, orbit)) && wins('ground', goal, join(troops, cargo))) return send(middle, goal)
  if (repair) return repair
  for (const id of held) {
    fleet = join(fleet, sites[id].fleet)
    troops = join(troops, sites[id].local)
  }
  const via = sites[middle]
  const clear = via.enemy?.fleet.total === 0 && (via.owner === side || !via.forts.orbit) || wins('orbit', middle, fleet)
  const shipsNeeded = !clear || !wins('orbit', goal, join(fleet, orbit))
  const troopsNeeded = !wins('ground', goal, join(troops, cargo))
  const from = held.includes(base) ? base : home
  if (sites[from].queue?.length) return null
  const route = from === base ? [home] : []
  const buildShips = () => train({ kind: 'orbit', from, target: clear ? goal : middle,
    force: clear ? join(fleet, orbit) : fleet, via: clear ? [...route, middle] : route })
  if (attack && !shipsNeeded && !troopsNeeded) {
    if (from === base && sites[base].fleet.total) return send(base, home)
    if (from === base && sites[base].local.total) return buildShips()
    if (sites[home].fleet.total) return send(home, middle)
  }
  if ((shipsNeeded || !sites[from].fleet.total && (troopsNeeded || !sites[home].fleet.total)) && fleet.total < 32) return buildShips()
  if (troopsNeeded && troops.total < 32) return train({ from, target: goal, via: [...route, middle], kind: 'ground', force: join(troops, cargo) })
  return null
}
