import type { PlanetId } from './sector'

export type BuildingId = 'shipyard' | 'garrison'
export type UnitId = 'ship' | 'troop'
export type ProductId = BuildingId | UnitId

interface Product {
  readonly name: string
  readonly cost: number
  readonly ticks: number
}

type Catalog = Record<BuildingId, Product & { kind: 'building', requires: null }>
  & Record<UnitId, Product & { kind: 'unit', requires: BuildingId }>

export const products = {
  shipyard: { name: 'Werft', cost: 40, ticks: 8, kind: 'building', requires: null },
  garrison: { name: 'Garnison', cost: 30, ticks: 6, kind: 'building', requires: null },
  ship: { name: 'Raumschiff', cost: 30, ticks: 6, kind: 'unit', requires: 'shipyard' },
  troop: { name: 'Bodentrupp', cost: 20, ticks: 4, kind: 'unit', requires: 'garrison' },
} as const satisfies Catalog

export const productIds = Object.keys(products) as ProductId[]

interface StartingSite {
  readonly slots: number
  readonly buildings: readonly BuildingId[]
  readonly units: Readonly<Record<UnitId, number>>
}

export const starting: Readonly<Record<PlanetId, StartingSite>> = {
  asterion: { slots: 2, buildings: [], units: { ship: 1, troop: 1 } },
  helion: { slots: 1, buildings: [], units: { ship: 0, troop: 0 } },
  nivis: { slots: 2, buildings: [], units: { ship: 0, troop: 0 } },
  varkos: { slots: 2, buildings: ['garrison'], units: { ship: 1, troop: 1 } },
  karth: { slots: 2, buildings: ['shipyard'], units: { ship: 1, troop: 1 } },
  lyra: { slots: 2, buildings: [], units: { ship: 0, troop: 0 } },
  silex: { slots: 1, buildings: [], units: { ship: 0, troop: 0 } },
  moros: { slots: 2, buildings: ['garrison'], units: { ship: 1, troop: 1 } },
}
