import { invasionTick } from '../data/charters'
import { home, target, type PlanetId } from '../data/sector'
import { defenseOrders, type ProductId } from '../data/production'
import { orderBlocker } from './production'
import { TICK_MS } from './clock'
import { landingBlocker } from './combat'
import { localAt, shipsAt, withManifest, type MovePlan } from './movement'
import { fleetAt } from './orbit'
import type { GameState } from './state'

export type AiAction =
  | { type: 'order', id: number, planet: 'moros', product: ProductId }
  | { type: 'sendFleet', plan: MovePlan }
  | { type: 'land', planet: PlanetId }

const decisionInterval = 10

function invasion(state: GameState): AiAction | null {
  if (landingBlocker(state, home, 'chaos') === null) return { type: 'land', planet: home }
  for (const from of ['nivis', target] as const) {
    const ships = shipsAt(state, from, 'chaos')
    if (!ships) continue
    const to = from === target ? 'nivis' : home
    const troops = localAt(state, from, 'chaos')
    return { type: 'sendFleet', plan: { from, to, ships, troopsToLoad: troops.total,
      ...withManifest(fleetAt(state, from, 'chaos'), troops) } }
  }
  return null
}

function defense(state: GameState): AiAction | null {
  const product = defenseOrders[state.chaosOrders]
  if (!product || orderBlocker(state, 'moros', product, 'chaos')) return null
  return { type: 'order', planet: 'moros', product, id: state.chaosOrders + 1 }
}

export function chooseAction(state: GameState): AiAction | null {
  const action = state.ticks >= invasionTick ? invasion(state) : null
  return action ?? (state.ticks >= 30 ? defense(state) : null)
}

export function nextDecisionMs(state: GameState): number {
  const earliest = defense(state) ? 30 : invasion(state) ? invasionTick : Infinity
  const ticks = Math.max(earliest - state.ticks, decisionInterval - state.ticks % decisionInterval)
  return ticks * TICK_MS - state.remainderMs
}
