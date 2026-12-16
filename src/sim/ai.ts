import { operation } from './operations'
import { type Recover } from './salvage'
import { strategy } from './strategy'
import { invasionTick } from '../data/charters'
import { capitalOf, frontOf, objectiveOf, rivalOf } from '../data/addons/registry'
import { type PlanetId } from '../data/sector'
import { defensePlan, type ProductId } from '../data/production'
import { aiBalance, orderBlocker } from './production'
import { TICK_MS } from './clock'
import { landingBlocker } from './combat'
import { localAt, shipsAt, withManifest, type MovePlan } from './movement'
import { fleetAt } from './orbit'
import type { GameState } from './state'

export type AiAction =
  | Recover
  | { type: 'order', id: number, planet: PlanetId, product: ProductId }
  | { type: 'sendFleet', plan: MovePlan }
  | { type: 'land', planet: PlanetId }

const decisionInterval = 10

function invasion(state: GameState): AiAction | null {
  const home = capitalOf(state)
  const target = objectiveOf(state)
  const ai = rivalOf(state)
  if (landingBlocker(state, home, ai) === null) return { type: 'land', planet: home }
  for (const from of ['nivis', target] as const) {
    const ships = shipsAt(state, from, ai)
    if (!ships) continue
    const to = from === target ? 'nivis' : home
    const troops = localAt(state, from, ai)
    return { type: 'sendFleet', plan: { from, to, ships, troopsToLoad: troops.total,
      ...withManifest(fleetAt(state, from, ai), troops) } }
  }
  return null
}

function defense(state: GameState): AiAction | null {
  const ai = rivalOf(state)
  const planet = frontOf(ai, state).base
  const product = defensePlan(state)[state.chaosOrders]
  if (!product || orderBlocker(state, planet, product, ai)) return null
  return { type: 'order', planet, product, id: state.chaosOrders + 1 }
}

export function chooseAction(state: GameState): AiAction | null {
  if (state.expedition) return state.ticks >= 30 ? operation(state) : null
  if (state.defenses) return state.ticks >= 30 ? strategy(state) : null
  const action = state.ticks >= invasionTick ? invasion(state) : null
  return action ?? (state.ticks >= 30 ? defense(state) : null)
}

export function nextDecisionMs(state: GameState): number {
  // No time-dependent orders remain when all options are affordable and
  // the weather is disabled. A production or arrival still wakes the planner.
  if (state.expedition && !state.expedition.storms && state.ticks >= invasionTick
    && aiBalance(state) >= 100 && !operation(state)) return Infinity
  const earliest = state.expedition ? 30 : state.defenses
    ? strategy(state, true) ? 30 : Infinity
    : defense(state) ? 30 : invasion(state) ? invasionTick : Infinity
  const ticks = Math.max(earliest - state.ticks, decisionInterval - state.ticks % decisionInterval)
  return ticks * TICK_MS - state.remainderMs
}
