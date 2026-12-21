import { doctrines } from '../data/aiDoctrine'
import { neighbours, planetIds, routeBetween, type PlanetId } from '../data/atlas'
import { invasionTick } from '../data/charters'
import { scenarios } from '../data/scenarios'
import type { AiAction } from './ai'
import { decisionAt, forecastBattle, type Need } from './aiPurchase'
import { actions, maintenance, relief } from './aiStrategy'
import { knownWeather, visibleOnArrival, type AiView } from './aiView'
import { TICK_MS } from './clock'
import { group, join, remove, strongest } from './formations'
import { travelDuring } from './intel'
import { withManifest } from './movement'
import { fieldDuration, work, type Field } from './salvage'

function objectives({ mode, sites, side, foe }: AiView): PlanetId[] {
  if (mode === 'free') return []
  const mission = scenarios[mode]
  const held = (id: PlanetId) => sites[id].owner === foe && !sites[id].fleet.total
  function urgency(id: PlanetId) {
    if (!held(id)) return 0
    if (mode === 'heart' && id === 'karth' && held('helion') && held('nivis')
      || mode === 'fire' && id === 'karth' || mode === 'salvage' && sites[id].buildings.includes('shipyard')) return 2
    return 1
  }
  return mission.focus.filter(p => sites[p].owner !== side && sites[p].enemy).sort((a, b) => urgency(b) - urgency(a))
}

function recovery(view: AiView, cooldown: number): AiAction | null {
  const { fields, announced, sites, flights, ticks, home, goal, side } = view
  if (fields.some(f => f.claim?.side === side)) return null
  const options = fields.filter(f => !f.claim)
  if (announced?.kind === 'drift' && !fields.some(f => f.planet === announced.planet)) {
    const { planet, start } = announced, open = start * TICK_MS
    options.push({ planet, id: 'd' + start, open, end: open + fieldDuration, claim: null, available: false })
  }
  options.sort((a, b) => a.end - b.end)
  function safe(f: Field, tick: number) {
    const site = sites[f.planet], at = tick * TICK_MS, now = ticks * TICK_MS
    if (site.enemy?.fleet.total !== 0 || site.owner !== side && site.forts.orbit) return false
    return at >= f.open && at >= now + cooldown && at + work <= f.end
      && !flights.some(g => g.faction === view.foe && g.to === f.planet && now + g.remainingMs <= at + work)
  }
  const local = options.find(f => f.available && safe(f, ticks))
  if (local) return { type: 'recover', id: local.id }
  for (const field of options) {
    const to = field.planet
    if (to === goal || sites[to].fleet.total) continue
    const option = neighbours(to).flatMap(from => {
      const { fleet, aboard, owner } = sites[from]
      if (owner !== side || aboard.total || fleet.total <= Number(from === home)
        || flights.some(f => f.faction === view.foe && f.to === from)) return []
      const arrival = ticks + travelDuring(view.active, routeBetween(from, to)!)
      return visibleOnArrival(view, to, arrival) && safe(field, decisionAt(arrival)) ? [{ from, arrival }] : []
    }).sort((a, b) => a.arrival - b.arrival)[0]
    if (!option) continue
    const { from } = option, fleet = sites[from].fleet
    const scout = remove(fleet, strongest(fleet, fleet.total - 1))
    return { type: 'sendFleet', plan: { from, to, ships: 1, troopsToLoad: 0, ...withManifest(scout, group(0)) } }
  }
  return null
}

// Evaluate the whole two-leg route with survivors from the first combat, using only public forecasts.
function approach(view: AiView) {
  const { home, goal, sites, ticks, foe } = view
  const options = neighbours(home).filter(id => routeBetween(id, goal))
  const blocked: Need[] = []
  const route = options.flatMap(via => {
    if (view.flights.some(f => f.faction === foe && f.to === via)) return []
    const first = routeBetween(home, via)!, second = routeBetween(via, goal)!
    const force = join(sites[home].fleet, sites[via].fleet)
    const transit = forecastBattle(view, 'orbit', via, force)
    if (!transit) return []
    if (!transit.won) {
      blocked.push({ kind: 'orbit', from: home, target: via, force })
      return []
    }
    const survivors = join(transit.remaining, sites[goal].fleet)
    const battle = forecastBattle(view, 'orbit', goal, survivors)
    if (!battle) return []
    if (!battle.won) {
      blocked.push({ kind: 'orbit', from: home, target: goal, via: [via], force: survivors })
      return []
    }
    let departure = ticks, midway = ticks + travelDuring(view.active, first)
    if (!visibleOnArrival(view, via, midway)) {
      const event = knownWeather(view, midway)
      if (!event) return []
      departure = decisionAt(event.end)
      midway = departure + travelDuring(knownWeather(view, departure), first)
      if (!visibleOnArrival(view, via, midway)) return []
    }
    const onward = decisionAt(midway)
    return [{ via, departure, losses: force.total + sites[goal].fleet.total - battle.remaining.total,
      arrival: onward + travelDuring(knownWeather(view, onward), second) }]
  }).sort((a, b) => a.losses - b.losses || a.arrival - b.arrival)[0]
  const support = blocked.length === options.length ? blocked.sort((a, b) =>
    Number(b.target === goal) - Number(a.target === goal) || a.force.total - b.force.total)[0] : undefined
  return { route, support }
}

export function planOperation(view: AiView, planning = false, cooldown = 0): AiAction | null {
  const { home, goal, base, side, sites } = view, a = actions(view, planning)
  const alert = relief(view, a)
  if (alert) return alert.action
  const { threatened, busy, train, send, wins, canLand } = a
  const { priority } = doctrines[side], focus = objectives(view)
  const fleet = (p: PlanetId) => sites[p].fleet
  const load = (p: PlanetId) => join(sites[p].local, sites[p].aboard)
  const travel = (from: PlanetId, to: PlanetId) => travelDuring(view.active, routeBetween(from, to)!)
  const attack = view.ticks >= invasionTick
  for (const id of [goal, ...focus]) {
    if ((id !== goal || attack) && canLand(id)) return { type: 'land', planet: id }
  }
  const repair = maintenance(view, a)
  if (!busy) {
    const ready = planetIds.filter(p => fleet(p).total && !threatened(p))
    const adjacent = (p: PlanetId) => ready.filter(from => routeBetween(from, p) && !threatened(p)
      && visibleOnArrival(view, p, view.ticks + travel(from, p))).sort((x, y) => travel(x, p) - travel(y, p))
    const enough = (from: PlanetId, to: PlanetId) => wins('orbit', to, join(fleet(from), fleet(to)))
      && wins('ground', to, join(load(from), load(to)))
    if (attack && (!repair || priority === 'breakthrough')) {
      for (const from of adjacent(goal)) if (enough(from, goal)) return send(from, goal)
    }
    for (const to of focus) for (const from of adjacent(to)) {
      if (from === home && (sites[to].owner === 'neutral' || fleet(from).total < 2)) continue
      if (enough(from, to)) return send(from, to)
    }
    const salvage = recovery(view, cooldown)
    if (salvage && priority === 'recovery') return salvage
    if (repair) return repair
    if (salvage?.type === 'recover') return salvage
    if (priority === 'supply' && sites[base].owner === side && fleet(base).total && load(base).total
      && wins('orbit', goal, join(fleet(home), fleet(base))) && wins('ground', goal, join(load(home), load(base)))
      && (!wins('orbit', goal, fleet(home)) || !wins('ground', goal, load(home)))) return send(base, home)
    if (attack && fleet(home).total && !threatened(goal) && wins('ground', goal, load(home))) {
      const { route, support } = approach(view)
      if (route) return route.departure === view.ticks ? send(home, route.via) : null
      if (support && fleet(home).total < 32) return train(support)
    }
    if (salvage) return salvage
  }
  if (repair) return repair
  const request = { from: home, target: goal, via: ['helion'] } as const
  if (fleet(home).total < 32 && !wins('orbit', goal, fleet(home))) return train({ ...request, kind: 'orbit', force: fleet(home) })
  if (load(home).total < 32 && !wins('ground', goal, load(home))) return train({ ...request, kind: 'ground', force: load(home) })
  return null
}
