import { charterCost, industries, type Province } from '../data/charters'
import { DAILY_INCOME, START_REQUISITION } from '../data/economy'
import { home } from '../data/sector'
import type { Charter } from '../sim/charters'
import { dayOf, TICKS_PER_DAY } from '../sim/clock'
import type { GameState } from '../sim/state'

// Only Asterion can fall to the current AI. Its loss stops the clock.
// Replay the journal by day boundaries, never once per tick or per day.
export function campaignBudget(state: GameState): number | null {
  const policies = new Map<Province, Charter>()
  let lastId = 0
  let lastTick = 0
  let income = DAILY_INCOME
  let budget = START_REQUISITION
  if (state.charters && !state.charters.length) return null
  for (const entry of state.charters ?? []) {
    const { planet, choice, id, tick } = entry
    if (planet !== home && state.owners[planet] !== 'imperium') return null
    if (id <= lastId || id > state.lastDebitId || tick < lastTick || tick > state.ticks) return null
    const before = policies.get(planet)
    if (before && (choice === before.choice || tick - before.tick < TICKS_PER_DAY)) return null
    budget += (dayOf(tick) - dayOf(lastTick)) * income - charterCost
    if (budget < 0) return null
    const value = industries[planet].tithe
    if (before?.choice === 'tithe') income -= value
    if (choice === 'tithe') income += value
    policies.set(planet, entry)
    lastTick = tick
    lastId = id
  }
  return budget + (dayOf(state.ticks) - dayOf(lastTick)) * income
}
