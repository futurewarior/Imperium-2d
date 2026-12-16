import { valueOfWreck } from './salvage'
import { fortProducts, isFort, nextFort } from '../data/defenses'
import { fortAt, intact, setFort } from './defenses'
import { opposing, packs, playerOf, rivalOf, seatOf } from '../data/addons/registry'
import { DAILY_INCOME, START_REQUISITION } from '../data/economy'
import { dayOf } from './clock'
import { productFor, allProductIds, products, reserve, starting, type BuildingId, type ProductId, type UnitId } from '../data/production'
import { theatreOf, type Army } from '../data/classes'
import { jobDuration } from './charters'
import { batch, join, ranks } from './formations'
import { fleetAt, groundAt, shipsAt } from './orbit'
import { perPlanet, planetIds, type PlanetId } from '../data/sector'
import type { GameState } from './state'
import { outcome } from './campaign'

export interface Job {
  readonly booked?: { readonly at: number, readonly ticks: number }
  readonly id: number
  readonly product: ProductId
  readonly elapsedTicks: number
}

export interface Site {
  readonly buildings: readonly BuildingId[]
  readonly units: Readonly<Record<UnitId, number>>
  readonly queue: readonly Job[]
}

export type Production = Readonly<Record<PlanetId, Site>>

function initialSite(planet: PlanetId): Site {
  const { buildings, units } = starting[planet]
  return { buildings: [...buildings], units: { ...units }, queue: [] }
}

export function initialProduction(): Production {
  return perPlanet(initialSite)
}

export function isBuilding(product: ProductId): product is BuildingId {
  return products[product].kind === 'building'
}

export function occupiedSlots(site: Site): number {
  return site.queue.reduce((count, job) => count + Number(isBuilding(job.product)), site.buildings.length)
}

export function controlBlocker(state: GameState, planet: PlanetId): string | null {
  if (outcome(state)) return 'Die Kampagne ist beendet.'
  if (!planetIds.includes(planet)) return 'Unbekannter Planet.'
  if (state.owners[planet] !== playerOf(state)) return packs[playerOf(state)].control
  return null
}

export function aiBalance(state: GameState) {
  const d = state.defenses
  if (!d) return reserve(state.chaosOrders, state)
  const opening = d.since || d.prior ? reserve(d.prior, state) : START_REQUISITION
  const income = state.expedition?.receipts.reduce((sum, r) =>
    sum + (r.side === rivalOf(state) ? valueOfWreck(r.side) : 0), 0) ?? 0
  return opening + income + DAILY_INCOME * (dayOf(state.ticks) - dayOf(d.since)) - d.spent
}

export function orderBlocker(state: GameState, planet: PlanetId, product: ProductId, side: Army = playerOf(state)): string | null {
  const control = side === playerOf(state) ? controlBlocker(state, planet)
    : side !== rivalOf(state) || state.owners[planet] !== side || outcome(state) ? packs[rivalOf(state)].control : null
  if (control) return control
  if (!allProductIds.includes(product)) return 'Unbekannter Auftrag.'

  const site = state.production[planet]
  const { name, requires, cost } = productFor(side, product)
  if (isFort(product)) {
    const layer = fortProducts[product].layer
    if (shipsAt(state, planet, opposing(state, side))) return 'Feindliche Orbitkontrolle.'
    if (site.queue.some(job => isFort(job.product) && fortProducts[job.product].layer === layer)) return 'Bereits beauftragt.'
    if (nextFort(layer, fortAt(state, planet, layer)) !== product) return 'Stufe oder Reparatur nicht verfügbar.'
  }
  if (isBuilding(product)) {
    if (occupiedSlots(site) >= starting[planet].slots) return 'Kein freier Bauplatz.'
    if (site.buildings.includes(product)) return name + ' bereits vorhanden.'
    if (site.queue.some(job => job.product === product)) return name + ' bereits beauftragt.'
  }
  if (requires && !site.buildings.includes(requires)) return products[requires].name + ' erforderlich.'
  const balance = side === playerOf(state) ? state.requisition : aiBalance(state)
  if (balance < cost) return 'Es fehlen ' + (cost - balance) + ' Requisition.'
  return null
}

// Consume whole jobs, not individual ticks. Surplus time expires with an empty queue.
function progress(state: GameState, site: Site, budget: number, side: Army): Site {
  const buildings = [...site.buildings]
  const units = { ...site.units }
  let completed = 0
  for (const job of site.queue) {
    const remaining = jobDuration(state, side, job) - job.elapsedTicks
    if (budget < remaining) break
    budget -= remaining
    if (isBuilding(job.product)) buildings.push(job.product)
    else if (!isFort(job.product)) units[theatreOf(job.product) === 'orbit' ? 'ship' : 'troop']++
    completed++
  }
  const queue = site.queue.slice(completed)
  const head = queue[0]
  if (head && budget > 0) queue[0] = { ...head, elapsedTicks: head.elapsedTicks + budget }
  return { buildings, units, queue }
}

export function advanceProduction(state: GameState, ticks: number) {
  let { production, rosters, defenses } = state
  if (!ticks) return { production, rosters, defenses }
  for (const planet of planetIds) {
    const original = production[planet]
    const side = state.owners[planet]
    if (!original.queue.length || side === 'neutral') continue
    const site = progress(state, original, ticks, side)
    production = { ...production, [planet]: site }
    let fleet = fleetAt(state, planet, side)
    let ground = groundAt(state, planet)
    for (const { product } of original.queue.slice(0, original.queue.length - site.queue.length)) {
      if (isFort(product)) {
        const { layer, tier } = fortProducts[product]
        if (!defenses) throw new Error('Verteidigungsdaten fehlen')
        defenses = setFort(defenses, planet, layer, intact(layer, tier))
        continue
      }
      if (isBuilding(product)) continue
      if (theatreOf(product) === 'orbit') fleet = join(fleet, batch(product, 1))
      else ground = join(ground, batch(product, 1))
    }
    if (original.units.ship === site.units.ship && original.units.troop === site.units.troop) continue
    const row = rosters[planet]
    rosters = { ...rosters, [planet]: { ...row, ground: ranks(ground), [seatOf(side, state)]: { ...row[seatOf(side, state)], fleet: ranks(fleet) } } }
  }
  return { production, rosters, defenses }
}
