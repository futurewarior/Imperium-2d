import { productIds, products, starting, type BuildingId, type ProductId, type UnitId } from '../data/production'
import { planetIds, type PlanetId } from '../data/sector'
import type { GameState } from './state'

export interface Job {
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
  return {
    asterion: initialSite('asterion'), helion: initialSite('helion'),
    nivis: initialSite('nivis'), varkos: initialSite('varkos'),
  }
}

export function isBuilding(product: ProductId): product is BuildingId {
  return products[product].kind === 'building'
}

export function occupiedSlots(site: Site): number {
  return site.queue.reduce((count, job) => count + Number(isBuilding(job.product)), site.buildings.length)
}

export function controlBlocker(state: GameState, planet: PlanetId): string | null {
  if (!planetIds.includes(planet)) return 'Unbekannter Planet.'
  if (state.owners[planet] !== 'imperium') return 'Keine imperiale Kontrolle.'
  return null
}

export function orderBlocker(state: GameState, planet: PlanetId, product: ProductId): string | null {
  const control = controlBlocker(state, planet)
  if (control) return control
  if (!productIds.includes(product)) return 'Unbekannter Auftrag.'

  const site = state.production[planet]
  const { name, requires, cost } = products[product]
  if (isBuilding(product)) {
    if (occupiedSlots(site) >= starting[planet].slots) return 'Kein freier Bauplatz.'
    if (site.buildings.includes(product)) return name + ' bereits vorhanden.'
    if (site.queue.some(job => job.product === product)) return name + ' bereits beauftragt.'
  }
  if (requires && !site.buildings.includes(requires)) return products[requires].name + ' erforderlich.'
  if (state.requisition < cost) return 'Es fehlen ' + (cost - state.requisition) + ' Requisition.'
  return null
}

// Consume whole jobs, not individual ticks. Surplus time expires with an empty queue.
function progress(site: Site, budget: number): Site {
  const buildings = [...site.buildings]
  const units = { ...site.units }
  let completed = 0
  for (const job of site.queue) {
    const remaining = products[job.product].ticks - job.elapsedTicks
    if (budget < remaining) break
    budget -= remaining
    if (isBuilding(job.product)) buildings.push(job.product)
    else units[job.product]++
    completed++
  }
  const queue = site.queue.slice(completed)
  const head = queue[0]
  if (head && budget > 0) queue[0] = { ...head, elapsedTicks: head.elapsedTicks + budget }
  return { buildings, units, queue }
}

export function advanceProduction(production: Production, ticks: number): Production {
  if (ticks === 0) return production
  let next = production
  for (const planet of planetIds) {
    const site = production[planet]
    if (site.queue.length) next = { ...next, [planet]: progress(site, ticks) }
  }
  return next
}
