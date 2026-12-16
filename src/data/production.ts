import { fortProducts, isFort, type FortProduct } from './defenses'
import { defaultPlayer, frontOf, rivalOf, type Session } from './addons/registry'
import { classNames, designs, theatreOf, type Army, type ClassId } from './classes'
import type { PlanetId } from './sector'

export type BuildingId = 'shipyard' | 'garrison'
export type UnitId = 'ship' | 'troop'
export type StandardProduct = BuildingId | ClassId
export type ProductId = StandardProduct | FortProduct

interface Product {
  readonly name: string
  readonly cost: number
  readonly ticks: number
}

type Catalog = Record<BuildingId, Product & { kind: 'building', requires: null }>
  & Record<ClassId, Product & { kind: 'unit', requires: BuildingId }>

function unit(id: ClassId, side: Army) {
  const { cost, ticks } = designs[side][id]
  const requires: BuildingId = theatreOf(id) === 'orbit' ? 'shipyard' : 'garrison'
  return { name: classNames[id], cost, ticks, kind: 'unit', requires } as const
}

const standard = {
  shipyard: { name: 'Werft', cost: 40, ticks: 8, kind: 'building', requires: null },
  garrison: { name: 'Garnison', cost: 30, ticks: 6, kind: 'building', requires: null },
  ship: unit('ship', defaultPlayer), troop: unit('troop', defaultPlayer),
  cruiser: unit('cruiser', defaultPlayer), battleship: unit('battleship', defaultPlayer),
  elite: unit('elite', defaultPlayer), walker: unit('walker', defaultPlayer),
} as const satisfies Catalog

export const products = { ...standard, ...fortProducts }
export const productIds = Object.keys(standard) as StandardProduct[]
export const allProductIds = Object.keys(products) as ProductId[]

export function productFor(side: Army, id: ProductId) {
  if (isFort(id)) return products[id]
  return id !== 'shipyard' && id !== 'garrison' ? unit(id, side) : products[id]
}

// Fixed defensive procurement, independent of the player's treasury.
export const defensePlan = (state: Session) =>
  [frontOf(rivalOf(state), state).firstOrder, 'elite', 'cruiser', 'walker', 'battleship'] as const
export const defenseOrders = defensePlan({})
export const reserve = (issued: number, state: Session = {}) => 232 - defensePlan(state).slice(0, issued)
  .reduce((sum, id) => sum + productFor(rivalOf(state), id).cost, 0)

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
