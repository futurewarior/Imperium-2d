import { DAILY_INCOME } from '../data/economy'
import { productFor } from '../data/production'
import { home, planetIds } from '../data/sector'
import { chooseAction, nextDecisionMs, type AiAction } from './ai'
import { dayOf, TICK_MS } from './clock'
import { record } from './campaign'
import { detectContacts } from './combat'
import type { Result } from './commands'
import { advanceFlights } from './movement'
import { advanceProduction } from './production'
import type { GameState } from './state'

export function dailyIncome(state: GameState): number {
  return state.owners[home] === 'imperium' ? DAILY_INCOME : 0
}

// Jump only to an event that can change control of an orbit or the AI's decision.
// An idle sector costs one step even for very long wall-clock intervals.
function nextEventMs(state: GameState, limit: number): number {
  let ms = limit
  for (const flight of state.flights) ms = Math.min(ms, flight.remainingMs)
  for (const planet of planetIds) {
    const job = state.production[planet].queue[0]
    const side = state.owners[planet]
    if (job && side !== 'neutral') {
      const remainingTicks = productFor(side, job.product).ticks - job.elapsedTicks
      ms = Math.min(ms, remainingTicks * TICK_MS - state.remainderMs)
    }
  }
  return ms
}

export function advance(
  state: GameState, elapsedMs: number, submit: (current: GameState, action: AiAction) => Result,
): Result {
  const blocked = (reason: string): Result => ({ ok: false, state, reason })
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0) {
    return blocked('Die Zeitspanne muss in ganzen, nicht negativen Millisekunden angegeben werden.')
  }
  if (state.paused || elapsedMs === 0) return { ok: true, state }
  let remaining = elapsedMs * state.speed
  if (!Number.isSafeInteger(state.remainderMs + remaining)) {
    return blocked('Die Zeitspanne überschreitet den sicheren Zahlenbereich.')
  }

  let current = state
  while (remaining > 0 && !current.battle) {
    const decisionMs = nextDecisionMs(current)
    const step = nextEventMs(current, Math.min(remaining, decisionMs))
    remaining -= step
    const time = current.remainderMs + step
    const ticks = current.ticks + Math.floor(time / TICK_MS)
    if (!Number.isSafeInteger(ticks)) return blocked('Die Zeitspanne überschreitet den sicheren Zahlenbereich.')
    const income = (dayOf(ticks) - dayOf(current.ticks)) * dailyIncome(current)
    const requisition = current.requisition + income
    if (!Number.isSafeInteger(requisition)) return blocked('Requisition überschreitet den sicheren Zahlenbereich.')

    // Equal timestamps: income, production, arrivals by ID, contacts by planet, then AI.
    const { production, rosters } = advanceProduction(current, ticks - current.ticks)
    let produced: GameState = { ...current, ticks, remainderMs: time % TICK_MS, requisition, production, rosters }
    // At most the head of each queue can finish at this boundary. Recording here
    // preserves timestamps even when several events happen in a throttled tab.
    if (production !== current.production) {
      for (const id of planetIds) {
        const before = current.production[id].queue
        const owner = current.owners[id]
        // The build log reports the player's orders, never a hidden enemy queue.
        if (owner === 'imperium' && before.length > production[id].queue.length) {
          produced = record(produced, before[0]!.product, id, owner)
        }
      }
    }
    let arrived = advanceFlights(produced, step)
    for (const flight of current.flights) {
      if (flight.remainingMs <= step) arrived = record(arrived, 'arrival', flight.to, flight.faction)
    }
    const orbitChanged = production !== current.production || current.flights.length !== arrived.flights.length
    current = orbitChanged ? detectContacts(current, produced, arrived, step) : arrived
    if (current.battle) {
      for (const contact of [current.battle, ...current.pendingBattles]) {
        current = record(current, 'contact', contact.planet, contact.attacker)
      }
    }
    if (!Number.isSafeInteger(current.lastBattleId)) return blocked('Keine weitere Gefechtsnummer verfügbar.')
    if (!current.battle && step === decisionMs) {
      const action = chooseAction(current)
      if (action) {
        const response = submit(current, action)
        if (!response.ok) return blocked(response.reason)
        current = response.state
      }
    }
  }
  return { ok: true, state: current }
}
