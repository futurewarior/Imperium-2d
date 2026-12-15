import { START_REQUISITION } from '../data/economy'
import { home, perPlanet, worlds, type Faction, type PlanetId } from '../data/sector'
import type { Charter } from './charters'
import type { CampaignEvent } from './campaign'
import type { Battle } from './combat'
import { basic, type Manifest, type Ranks } from './formations'
import type { Flight, MovePlan, Side } from './movement'
import { initialProduction, type Production } from './production'

export interface BuildInfo {
  readonly version: string
  readonly commit: string
}

export type Speed = 1 | 2
export interface Roster {
  readonly ground: Ranks
  readonly imperium: Manifest
  readonly chaos: Manifest
}

export function emptyRosters() {
  return perPlanet((): Roster => ({
    ground: basic, imperium: { fleet: basic, troops: basic }, chaos: { fleet: basic, troops: basic },
  }))
}

export interface GameState {
  readonly selected: PlanetId
  readonly paused: boolean
  readonly build: BuildInfo
  readonly speed: Speed
  readonly ticks: number
  readonly remainderMs: number
  readonly requisition: number
  readonly lastDebitId: number
  readonly charters?: readonly Charter[]
  readonly production: Production
  readonly rosters: Readonly<Record<PlanetId, Roster>>
  readonly chaosOrders: number
  readonly plan: MovePlan | null
  readonly flights: readonly Flight[]
  readonly lastFlightId: number
  readonly owners: Readonly<Record<PlanetId, Faction>>
  readonly visitingShips: Readonly<Record<PlanetId, number>>
  readonly chaosVisitors: Readonly<Record<PlanetId, number>>
  readonly cargo: Readonly<Record<Side, Readonly<Record<PlanetId, number>>>>
  readonly battle: Battle | null
  readonly pendingBattles: readonly Battle[]
  readonly lastBattleId: number
  readonly log: readonly CampaignEvent[]
}

const emptyOrbit = () => perPlanet(() => 0)

export function initialState(build: BuildInfo): GameState {
  return {
    selected: home, paused: true, build, speed: 1,
    production: initialProduction(), rosters: emptyRosters(), chaosOrders: 0,
    plan: null, flights: [], lastFlightId: 0,
    owners: perPlanet(id => worlds[id].faction),
    log: [],
    visitingShips: emptyOrbit(), chaosVisitors: emptyOrbit(),
    cargo: { imperium: emptyOrbit(), chaos: emptyOrbit() },
    battle: null, pendingBattles: [], lastBattleId: 0,
    ticks: 0, remainderMs: 0, requisition: START_REQUISITION, lastDebitId: 0,
  }
}
