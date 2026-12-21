import { operation } from './operations'
import { cooldown, type Recover } from './salvage'
import { strategy } from './strategy'
import { invasionTick } from '../data/charters'
import { byArmy, capitalOf, frontOf, objectiveOf, rivalOf } from '../data/addons/registry'
import { type PlanetId } from '../data/sector'
import { allProductIds, defensePlan, productFor, type ProductId } from '../data/production'
import { aiBalance, orderBlocker } from './production'
import { DAILY_INCOME } from '../data/economy'
import { planOperation } from './aiOperations'
import { decisionInterval } from './aiPurchase'
import { planFront } from './aiStrategy'
import { aiView } from './aiView'
import { TICK_MS, TICKS_PER_DAY } from './clock'
import { simTime } from './objectives'
import { landingBlocker } from './combat'
import { localAt, shipsAt, withManifest, type MovePlan } from './movement'
import { fleetAt } from './orbit'
import type { GameState } from './state'

export type AiAction =
  | Recover
  | { type: 'order', id: number, planet: PlanetId, product: ProductId }
  | { type: 'sendFleet', plan: MovePlan }
  | { type: 'land', planet: PlanetId }

export { decisionInterval }

const fullBudget = byArmy(side => Math.max(...allProductIds.map(id => productFor(side, id).cost)))

function plan(state: GameState, planning = false) {
  if (state.aiRules !== 2 || !state.defenses) throw new Error('Ungültige KI-Regeln für diese Partie.')
  const view = aiView(state)
  if (!state.expedition) return planFront(view, planning)
  return state.expedition.storms ? planOperation(view, false, cooldown(state, view.side)) : planOperation(view, planning)
}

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
  if (state.aiRules !== undefined) {
    if (state.ticks < 30 || state.battle || state.remainderMs || state.ticks % decisionInterval) return null
    const action = plan(state)
    if (action?.type === 'order' && orderBlocker(state, action.planet, action.product, rivalOf(state))) return null
    return action
  }
  if (state.expedition) return state.ticks >= 30 ? operation(state) : null
  if (state.defenses) return state.ticks >= 30 ? strategy(state) : null
  const action = state.ticks >= invasionTick ? invasion(state) : null
  return action ?? (state.ticks >= 30 ? defense(state) : null)
}

export function nextDecisionMs(state: GameState): number {
  if (state.aiRules !== undefined) {
    const { ticks, remainderMs } = state
    const next = Math.max(30, ticks + decisionInterval - ticks % decisionInterval)
    const delay = (at: number) => (at - ticks) * TICK_MS - remainderMs
    if (ticks < 30 || state.expedition?.storms || state.flights.length) return delay(next)

    // Income can make a different order viable before a forecast purchase is affordable.
    // Always visit the next decision boundary, then evaluate the post-income state.
    const history = state.expedition?.priorAiTiming
    if (!history || simTime(state) >= history.untilMs) {
      // No new options remain in a fully funded, idle sector. A completed job wakes it.
      if (ticks >= invasionTick && aiBalance(state) >= fullBudget[rivalOf(state)] && !plan(state)) return Infinity
      return delay(next)
    }

    // Replay only: reproduce the speculative jumps used up to and including 002bffc.
    const proposal = plan(state, true), balance = aiBalance(state)
    if (proposal?.type === 'order') {
      const missing = productFor(rivalOf(state), proposal.product).cost - balance
      if (missing > 0) {
        const ready = (Math.floor(ticks / TICKS_PER_DAY) + Math.ceil(missing / DAILY_INCOME)) * TICKS_PER_DAY
        return delay(ticks < invasionTick ? Math.min(ready, invasionTick) : ready)
      }
    }
    if (!proposal && balance >= 100) return state.expedition && ticks < invasionTick ? delay(invasionTick) : Infinity
    return delay(next)
  }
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
