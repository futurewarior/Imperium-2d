import { START_REQUISITION } from '../data/economy'
import { home, type PlanetId } from '../data/sector'
import type { Flight, MovePlan } from './movement'
import { initialProduction, type Production } from './production'

export interface BuildInfo {
  readonly version: string
  readonly commit: string
}

export type Speed = 1 | 2

export interface GameState {
  readonly selected: PlanetId
  readonly paused: boolean
  readonly build: BuildInfo
  readonly speed: Speed
  readonly ticks: number
  readonly remainderMs: number
  readonly requisition: number
  readonly lastDebitId: number
  readonly production: Production
  readonly plan: MovePlan | null
  readonly flights: readonly Flight[]
  readonly lastFlightId: number
  readonly visitingShips: Readonly<Record<PlanetId, number>>
}

export function initialState(build: BuildInfo): GameState {
  return {
    selected: home, paused: true, build, speed: 1,
    production: initialProduction(),
    plan: null, flights: [], lastFlightId: 0,
    visitingShips: { asterion: 0, helion: 0, nivis: 0, varkos: 0 },
    ticks: 0, remainderMs: 0, requisition: START_REQUISITION, lastDebitId: 0,
  }
}
