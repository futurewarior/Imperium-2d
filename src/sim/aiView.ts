import { frontOf, opposing, playerOf, rivalOf, type Army } from '../data/addons/registry'
import { perPlanet, type PlanetId } from '../data/atlas'
import { layers, nextFort } from '../data/defenses'
import type { ProductId } from '../data/production'
import { quote } from './charters'
import { fortAt } from './defenses'
import { forecast, weather } from './events'
import { group } from './formations'
import { shadow } from './intel'
import { aboardAt, fleetAt, groundAt } from './orbit'
import { aiBalance, orderBlocker } from './production'
import { recoverBlocker } from './salvage'
import type { GameState } from './state'

function offers(s: GameState, id: PlanetId, side: Army) {
  const candidates: ProductId[] = ['shipyard', 'garrison', 'ship', 'troop']
  for (const layer of layers) {
    const next = nextFort(layer, fortAt(s, id, layer))
    if (next) candidates.push(next)
  }
  const available: Partial<Record<ProductId, number>> = {}
  for (const key of candidates) {
    if (!orderBlocker(s, id, key, side)) available[key] = quote(s, side, key, id)
  }
  return available
}

// The planner never receives the source state. Test visibility before reading a hidden formation.
export function aiView(s: GameState, side = rivalOf(s)) {
  if (side !== playerOf(s) && side !== rivalOf(s)) throw new Error('Fraktion gehört nicht zu dieser Partie.')
  const foe = opposing(s, side)
  const { capital: home, base } = frontOf(side, s)
  const sites = perPlanet(id => {
    const owner = s.owners[id], own = owner === side
    const orbit = fortAt(s, id, 'orbit'), ground = fortAt(s, id, 'ground')
    const enemy = shadow(s, id, side) ? null : {
      fleet: fleetAt(s, id, foe), aboard: aboardAt(s, id, foe), ground: own ? group(0) : groundAt(s, id),
    }
    const queue = own ? s.production[id].queue.map(({ id, product, elapsedTicks, booked }) =>
      ({ id, product, elapsedTicks, ...(booked && { booked: { ...booked } }) })) : null
    return {
      owner, fleet: fleetAt(s, id, side), aboard: aboardAt(s, id, side), local: own ? groundAt(s, id) : group(0),
      enemy, forts: { orbit: orbit && { ...orbit }, ground: ground && { ...ground } },
      buildings: [...s.production[id].buildings], queue, offers: queue && !queue.length ? offers(s, id, side) : null,
    }
  })
  const flights = s.flights.map(f => ({
    id: f.id, faction: f.faction, from: f.from, to: f.to, ships: f.ships, troops: f.troops,
    durationMs: f.durationMs, remainingMs: f.remainingMs,
    ...(f.faction === side && f.manifest && { manifest: { fleet: { ...f.manifest.fleet }, troops: { ...f.manifest.troops } } }),
  }))
  const fields = (s.expedition?.fields ?? []).map(f => ({
    ...f, claim: f.claim && { ...f.claim }, available: sites[f.planet].fleet.total > 0 && !recoverBlocker(s, f, side),
  }))
  return {
    side, foe, home, goal: frontOf(foe, s).capital, base, mode: s.expedition?.mode ?? 'free', ticks: s.ticks,
    balance: side === playerOf(s) ? s.requisition : aiBalance(s),
    nextOrder: 1 + (side === playerOf(s) ? s.lastDebitId : s.chaosOrders), inBattle: !!s.battle,
    sites, flights, fields, active: weather(s), announced: forecast(s),
  }
}

export type AiView = ReturnType<typeof aiView>

export function knownWeather({ active, announced }: AiView, tick: number) {
  for (const w of [active, announced]) if (w && w.start <= tick && tick < w.end) return w
  return null
}

export function visibleOnArrival(view: AiView, id: PlanetId, tick: number) {
  const site = view.sites[id], w = knownWeather(view, tick)
  return !!site.enemy && (site.owner === view.side || site.fleet.total > 0 || w?.kind !== 'gale' || w.planet !== id)
}
