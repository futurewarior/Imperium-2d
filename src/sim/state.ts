import { START_REQUISITION } from '../data/economy'
import { home, type PlanetId } from '../data/sector'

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
}

export function initialState(build: BuildInfo): GameState {
  return {
    selected: home, paused: true, build, speed: 1,
    ticks: 0, remainderMs: 0, requisition: START_REQUISITION, lastDebitId: 0,
  }
}
