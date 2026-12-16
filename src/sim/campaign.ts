import { economicVictory } from './objectives'
import { productIds } from '../data/production'
import { capitalOf, objectiveOf, playerOf } from '../data/addons/registry'
import { type PlanetId } from '../data/sector'
import type { Side } from './orbit'
import type { GameState } from './state'

export type Outcome = 'victory' | 'defeat'

// Ownership changes only when a landing resolves. Never trust a second, saved win flag.
export function outcome(state: GameState): Outcome | null {
  if (state.owners[capitalOf(state)] !== playerOf(state)) return 'defeat'
  if (economicVictory(state)) return 'victory'
  return state.owners[objectiveOf(state)] === playerOf(state) ? 'victory' : null
}

export const logLimit = 64
export const eventKinds = [
  ...productIds, 'battery', 'bunker', 'tithe', 'industry', 'departure', 'arrival', 'contact', 'orbit', 'landing', 'capture', 'repelled', 'victory', 'defeat',
] as const

export interface CampaignEvent {
  readonly tick: number
  readonly kind: typeof eventKinds[number]
  readonly planet: PlanetId
  readonly side: Side
}

export function record(state: GameState, kind: CampaignEvent['kind'], planet: PlanetId, side: Side): GameState {
  const entry = { tick: state.ticks, kind, planet, side }
  return { ...state, log: [...state.log.slice(1 - logLimit), entry] }
}
