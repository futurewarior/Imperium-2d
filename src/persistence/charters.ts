import { capitalOf, playerOf } from '../data/addons/registry'
import { charterCost } from '../data/charters'
import { DAILY_INCOME, START_REQUISITION } from '../data/economy'
import type { PlanetId } from '../data/sector'
import { siteRule, type Charter } from '../sim/charters'
import { dayOf, TICKS_PER_DAY } from '../sim/clock'
import type { GameState } from '../sim/state'

// Only the player's capital can fall to the current AI. Its loss stops the clock.
// Replay the journal by day boundaries, never once per tick or per day.
export function campaignBudget(state: GameState): number | null {
  const policies = new Map<PlanetId, Charter>()
  let lastId = 0
  let lastTick = 0
  let income = DAILY_INCOME
  let budget = START_REQUISITION
  if (state.charters && !state.charters.length) return null
  for (const entry of state.charters ?? []) {
    const { planet, choice, id, tick } = entry
    const site = siteRule(state, planet)
    if (!site || (planet !== capitalOf(state) && state.owners[planet] !== playerOf(state))) return null
    if (id <= lastId || id > state.lastDebitId || tick < lastTick || tick > state.ticks) return null
    const before = policies.get(planet)
    if (before && (choice === before.choice || tick - before.tick < TICKS_PER_DAY)) return null
    budget += (dayOf(tick) - dayOf(lastTick)) * income - charterCost
    if (budget < 0) return null
    const value = site.tithe
    if (before?.choice === 'tithe') income -= value
    if (choice === 'tithe') income += value
    policies.set(planet, entry)
    lastTick = tick
    lastId = id
  }
  return budget + (dayOf(state.ticks) - dayOf(lastTick)) * income
}
