import { armyIds, isArmy } from '../data/addons/registry'
import { choices } from '../data/charters'
import type { Charter } from '../sim/charters'
import { defenseOrders, productIds, type BuildingId } from '../data/production'
import type { Manifest, Ranks } from '../sim/formations'
import { planetIds, type PlanetId } from '../data/sector'
import { eventKinds, logLimit, type CampaignEvent } from '../sim/campaign'
import { TICK_MS } from '../sim/clock'
import type { Battle } from '../sim/combat'
import { classIds } from '../data/classes'
import { roundLimit, type Decision } from '../sim/rounds'
import { skills, type Order } from '../sim/volley'
import type { Flight, MovePlan } from '../sim/movement'
import type { Job, Site } from '../sim/production'
import type { GameState } from '../sim/state'

// Version 4 includes class composition at every station, in transit and at contact.
export type Snapshot = Omit<GameState, 'build'>
export const version = 4
export const format = 'imperium-2d'
export interface SaveFile {
  readonly format: typeof format
  readonly version: typeof version
  readonly state: Snapshot
}

type Check<T> = (value: unknown) => value is T

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Only own, declared fields from plain JSON. Adding a required simulation field
// also requires a deliberate change to the validator and the format version.
function object<T>(fields: { [K in keyof T]-?: Check<T[K]> }): Check<T> {
  const keys = Object.keys(fields) as (keyof T & string)[]
  return (value): value is T => record(value) && Object.keys(value).length === keys.length
    && keys.every(key => Object.hasOwn(value, key) && fields[key](value[key]))
}

function byPlanet<T>(check: Check<T>): Check<Record<PlanetId, T>> {
  return (value): value is Record<PlanetId, T> => record(value) && Object.keys(value).length === planetIds.length
    && planetIds.every(id => Object.hasOwn(value, id) && check(value[id]))
}

function choice<const T extends string | number>(...items: T[]): Check<T> {
  return (value): value is T => items.some(item => item === value)
}

function list<T>(check: Check<T>, max = Infinity): Check<T[]> {
  return (value): value is T[] => Array.isArray(value) && value.length <= max && value.every(check)
}

function nullable<T>(check: Check<T>): Check<T | null> {
  return (value): value is T | null => value === null || check(value)
}

function integer(min = 0, max = Number.MAX_SAFE_INTEGER - 1): Check<number> {
  return (value): value is number => typeof value === 'number' && Number.isSafeInteger(value)
    && value >= min && value <= max
}

const positive = integer(1)
const count = integer()
const flag = (value: unknown): value is boolean => typeof value === 'boolean'
const planet = choice(...planetIds)
const side = choice(...armyIds)
const faction = choice(...armyIds, 'neutral')
const building: Check<BuildingId> = choice('shipyard', 'garrison')
const job = object<Job>({ id: positive, product: choice(...productIds), elapsedTicks: count })
const site = object<Site>({
  buildings: list(building), queue: list(job), units: object<Site['units']>({ ship: count, troop: count }),
})
const route = { from: planet, to: nullable(planet), ships: positive }
const numbers = object<Ranks>({ medium: count, heavy: count })
const manifest = object<Manifest>({ fleet: numbers, troops: numbers })
const lineup = object<NonNullable<Battle['lineup']>>({ offense: numbers, defense: numbers })
const roster = object<Snapshot['rosters'][PlanetId]>({ ground: numbers, imperium: manifest, chaos: manifest })
const planFields = { ...route, troopsToLoad: count }
const flightFields = {
  id: positive, faction: side, from: planet, to: planet, ships: positive, troops: count,
  durationMs: positive, remainingMs: positive,
}
const report = object<NonNullable<Battle['report']>>({
  winner: faction, survivors: positive, attackerLosses: count, defenderLosses: count, cargoLost: count,
})
const battleFields = {
  id: positive, planet, kind: choice('orbit', 'ground'), attacker: side, defender: faction,
  attack: positive, defense: count, report: nullable(report),
}

const plainPlan = object<Omit<MovePlan, 'manifest'>>(planFields)
const plainFlight = object<Omit<Flight, 'manifest'>>(flightFields)
const plainBattle = object<Omit<Battle, 'lineup' | 'orders'>>(battleFields)
const mixedPlan = object<Required<MovePlan>>({ ...planFields, manifest })
const mixedFlight = object<Required<Flight>>({ ...flightFields, manifest })
const mixedBattle = object<Required<Omit<Battle, 'orders'>>>({ ...battleFields, lineup })
const order = object<Order>({ source: choice(...classIds), target: choice(...classIds), skill: choice(...skills) })
const orders = list<Decision>((value): value is Decision => value === 'auto' || order(value), roundLimit)
const directBattle = object<Required<Omit<Battle, 'lineup'>>>({ ...battleFields, orders })
const directMixedBattle = object<Required<Battle>>({ ...battleFields, lineup, orders })
const plan: Check<MovePlan> = (v): v is MovePlan => plainPlan(v) || mixedPlan(v)
const flight: Check<Flight> = (v): v is Flight => plainFlight(v) || mixedFlight(v)
const battle: Check<Battle> = (v): v is Battle => plainBattle(v) || mixedBattle(v) || directBattle(v) || directMixedBattle(v)

const common = {
  log: list(object<CampaignEvent>({ tick: count, kind: choice(...eventKinds), planet, side }), logLimit),
  selected: planet, paused: flag, speed: choice(1, 2),
  ticks: integer(0, Math.floor(Number.MAX_SAFE_INTEGER / TICK_MS) - 1),
  remainderMs: integer(0, TICK_MS - 1), requisition: count, lastDebitId: count,
  production: byPlanet(site), owners: byPlanet(faction),
  visitingShips: byPlanet(count), chaosVisitors: byPlanet(count),
  cargo: object<Snapshot['cargo']>({ imperium: byPlanet(count), chaos: byPlanet(count) }),
  // Each flight creates a map target and is checked against other targets for overlap.
  flights: list(flight, 128), lastFlightId: count,
  battle: nullable(battle), pendingBattles: list(battle, planetIds.length - 1), lastBattleId: count,
}

const v4 = { ...common, plan: nullable(plan), rosters: byPlanet(roster),
  chaosOrders: integer(0, defenseOrders.length) }
const charter = object<Charter>({ planet, id: positive, choice: choice(...choices), tick: count })
// Keep the exact key sets of every prior v4 variant. An explicit opponent
// requires a declared player, so a save cannot change sides by omitting one.
type Classic = Omit<Snapshot, 'player' | 'rival' | 'charters'>
const original = object<Classic>(v4)
const extended = object<Required<Omit<Snapshot, 'player' | 'rival'>>>({ ...v4, charters: list(charter) })
const campaign = object<Required<Omit<Snapshot, 'rival' | 'charters'>>>({ ...v4, player: isArmy })
const developed = object<Required<Omit<Snapshot, 'rival'>>>({ ...v4, player: isArmy, charters: list(charter) })
const custom = { ...v4, player: isArmy, rival: isArmy }
const pair = object<Required<Omit<Snapshot, 'charters'>>>(custom)
const settled = object<Required<Snapshot>>({ ...custom, charters: list(charter) })
const snapshot: Check<Snapshot> = (v): v is Snapshot =>
  original(v) || extended(v) || campaign(v) || developed(v) || pair(v) || settled(v)
export const isSaveFile = object<SaveFile>({ format: choice(format), version: choice(version), state: snapshot })

const oldFields = {
  ...common, flights: list(plainFlight, 128), battle: nullable(plainBattle),
  pendingBattles: list(plainBattle, planetIds.length - 1),
}
type Previous = Omit<Classic, 'rosters' | 'chaosOrders'>
export const isVersion3 = object<{ format: typeof format, version: 3, state: Previous }>({
  format: choice(format), version: choice(3), state: object<Previous>({ ...oldFields, plan: nullable(plainPlan) }),
})
type OldPlan = Omit<MovePlan, 'troopsToLoad' | 'manifest'> & { loadCargo: boolean }
type OldSnapshot = Omit<Previous, 'plan'> & { plan: OldPlan | null }
const oldPlan = object<OldPlan>({ ...route, loadCargo: flag })
export const isVersion2 = object<{ format: typeof format, version: 2, state: OldSnapshot }>({
  format: choice(format), version: choice(2), state: object<OldSnapshot>({ ...oldFields, plan: nullable(oldPlan) }),
})
