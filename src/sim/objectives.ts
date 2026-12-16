import { capitalOf, objectiveOf, playerOf, rivalOf } from '../data/addons/registry'
import { planetIds, type PlanetId } from '../data/atlas'
import { scenarios } from '../data/scenarios'
import { currentCharter, dailyIncome } from './charters'
import { TICK_MS } from './clock'
import { fortAt } from './defenses'
import { fleetAt, shipsAt } from './orbit'
import type { GameState } from './state'

export const simTime = (s: GameState) => s.ticks * TICK_MS + s.remainderMs
export const secured = (s: GameState, p: PlanetId) =>
  s.owners[p] === playerOf(s) && !shipsAt(s, p, rivalOf(s))
const zones = scenarios.salvage.focus
export function industryGoals(s: GameState) {
  const yards = planetIds.filter(p => secured(s, p) && s.production[p].buildings.includes('shipyard'))
  const area = zones.filter(p => secured(s, p))
  const local = zones.some(p => yards.includes(p))
  const income = dailyIncome(s)
  return { yards, local, area, income, ready: area.length === 3 && yards.length >= 2 && local && income >= 19 }
}

export type Holds = Readonly<Record<'helion' | 'nivis' | 'industry', number | null>>
export const emptyHolds: Holds = { helion: null, nivis: null, industry: null }
// Start at the precise time of securing a position, including between ticks.
// Each corridor has its own clock. Alternating routes cannot borrow progress.
export function track(s: GameState): GameState {
  const e = s.expedition
  if (!e || (e.mode !== 'heart' && e.mode !== 'salvage')) return s
  const rear = e.mode === 'heart' && secured(s, 'asterion') && secured(s, 'karth')
  const hold = e.holds
  const helion = rear && secured(s, 'helion') ? hold.helion ?? simTime(s) : null
  const nivis = rear && secured(s, 'nivis') ? hold.nivis ?? simTime(s) : null
  const industry = e.mode === 'salvage' && industryGoals(s).ready ? hold.industry ?? simTime(s) : null
  if (helion === hold.helion && nivis === hold.nivis && industry === hold.industry) return s
  return { ...s, expedition: { ...e, holds: { helion, nivis, industry } } }
}

export function held(s: GameState, key: keyof Holds) {
  const start = s.expedition?.holds[key]
  return start == null ? 0 : Math.floor((simTime(s) - start) / TICK_MS)
}

export function industryRemaining(s: GameState) {
  const at = s.expedition?.holds.industry
  return at == null ? Infinity : Math.max(0, at + 20 * TICK_MS - simTime(s))
}
export const economicVictory = (s: GameState) => s.expedition?.mode === 'salvage'
  && !industryRemaining(s) && industryGoals(s).ready && !(s.battle && !s.battle.report || s.pendingBattles.length)
export function finalBlocker(s: GameState): string | null {
  switch (s.expedition?.mode) {
    case 'heart':
      if (!secured(s, 'asterion') || !secured(s, 'karth')) return 'Zuerst Asterion und Karth sichern.'
      return (['helion', 'nivis'] as const).some(id => secured(s, id) && held(s, id) >= 10)
        ? null : 'Nachschub über Helion oder Nivis 10 Ticks sichern.'
    case 'fire':
      return secured(s, 'karth') || (secured(s, 'helion') && secured(s, 'silex'))
        ? null : 'Zuerst Karth oder Helion und Silex sichern.'
    case 'salvage':
      return industryGoals(s).ready ? null : 'Erst drei Zonen, zwei Werften (eine dort) und +19 pro Tag sichern.'
    default: return null
  }
}

export function medals(s: GameState): boolean[] {
  const mine = (p: PlanetId) => s.owners[p] === playerOf(s)
  const cold = currentCharter(s, 'nivis')?.choice === 'industry'
  switch (s.expedition?.mode) {
    case 'heart': return [mine('helion') && mine('nivis'), mine('moros'),
      mine('asterion') && (fortAt(s, 'asterion', 'orbit')?.tier ?? 0) >= 2]
    case 'fire': return [mine('moros') && s.production.moros.buildings.includes('shipyard'),
      scenarios.fire.focus.every(mine), cold]
    case 'salvage': {
      const stationed = planetIds.reduce((n, p) => {
        const f = fleetAt(s, p)
        return n + f.medium + f.heavy
      }, 0)
      const flying = s.flights.reduce((n, f) => {
        const mix = f.manifest?.fleet
        return n + (mix && f.faction === playerOf(s) ? mix.medium + mix.heavy : 0)
      }, 0)
      return [cold, zones.every(p => mine(p) && !!fortAt(s, p, 'orbit')), stationed + flying >= 3]
    }
    default: return []
  }
}

export function focusWorld(s: GameState): PlanetId {
  if (s.owners[capitalOf(s)] !== playerOf(s)) return capitalOf(s)
  const mode = s.expedition?.mode
  if (!mode || mode === 'free' || !finalBlocker(s)) return objectiveOf(s)
  if (mode === 'heart') {
    if (!secured(s, 'asterion')) return 'asterion'
    if (!secured(s, 'karth')) return 'karth'
    return secured(s, 'nivis') && !secured(s, 'helion') ? 'nivis' : 'helion'
  }
  return scenarios[mode].focus.find(p => !secured(s, p)) ?? scenarios[mode].focus[0]
}
