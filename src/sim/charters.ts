import { weather, type Weather } from './events'
import type { Job } from './production'
import { fortProducts, isFort } from '../data/defenses'
import { campaignFor, capitalOf, playerOf } from '../data/addons/registry'
import { charterCost, choices, minBuildTicks, type Choice } from '../data/charters'
import type { Army } from '../data/classes'
import { DAILY_INCOME } from '../data/economy'
import { productFor, type ProductId } from '../data/production'
import { planetIds, type PlanetId } from '../data/sector'
import { outcome, record } from './campaign'
import { TICKS_PER_DAY } from './clock'
import type { Result } from './commands'
import type { GameState } from './state'

export interface Charter {
  readonly id: number
  readonly planet: PlanetId
  readonly choice: Choice
  readonly tick: number
}

export type CharterCommand = Omit<Charter, 'tick'> & { type: 'charter' }

export function siteRule(state: GameState, planet: PlanetId) {
  return campaignFor(playerOf(state), state).sites[planet]
}

export function currentCharter(state: GameState, planet: PlanetId) {
  if (state.owners[planet] !== playerOf(state)) return undefined
  return state.charters?.findLast(rule => rule.planet === planet)
}

export function dailyIncome(state: GameState) {
  if (state.owners[capitalOf(state)] !== playerOf(state)) return 0
  return planetIds.reduce((sum, id) => {
    const site = siteRule(state, id)
    return sum + (site && currentCharter(state, id)?.choice === 'tithe' ? site.tithe : 0)
  }, DAILY_INCOME)
}

// Booking IDs order purchases even when several happen in the same paused tick.
// The journal also freezes waiting jobs. No editable duration is trusted on load.
export function buildTicks(state: GameState, side: Army, product: ProductId, jobId?: number) {
  const base = productFor(side, product).ticks
  if (side !== playerOf(state) || !state.charters) return base
  let ticks = base
  for (const id of planetIds) {
    const industry = siteRule(state, id)
    if (!industry) continue
    const boosted = isFort(product) ? !fortProducts[product].repair && industry.forts?.includes(fortProducts[product].layer)
      : industry.products.includes(product)
    if (!boosted) continue
    const rule = jobId === undefined ? currentCharter(state, id)
      : state.charters.findLast(entry => entry.planet === id && entry.id < jobId)
    if (rule?.choice === 'industry') ticks -= industry.reduction
  }
  return Math.max(minBuildTicks, ticks)
}

export function charterBlocker(state: GameState, planet: PlanetId, choice: Choice): string | null {
  if (outcome(state)) return 'Die Kampagne ist beendet.'
  if (state.battle) return 'Zuerst das laufende Gefecht abschließen.'
  if (state.plan) return 'Zuerst die Verlegung bestätigen oder abbrechen.'
  if (!planetIds.includes(planet) || !siteRule(state, planet)) return 'Kein Wirtschaftsstandort.'
  if (!choices.includes(choice)) return 'Unbekannte Doktrin.'
  if (state.owners[planet] !== playerOf(state)) return 'Zuerst den Boden sichern.'
  const current = currentCharter(state, planet)
  if (current?.choice === choice) return 'Bereits aktiv.'
  if (current) {
    const left = current.tick + TICKS_PER_DAY - state.ticks
    if (left > 0) return 'Wechsel in ' + left + (left === 1 ? ' Tick.' : ' Ticks.')
  }
  const short = charterCost - state.requisition
  return short > 0 ? 'Es fehlen ' + short + ' Requisition.' : null
}

export function enact(state: GameState, { id, choice, planet }: CharterCommand): Result {
  const reason = charterBlocker(state, planet, choice)
  if (reason) return { ok: false, state, reason }
  const charters = [...(state.charters ?? []), { id, planet, choice, tick: state.ticks }]
  const next = { ...state, charters, lastDebitId: id, requisition: state.requisition - charterCost }
  return { ok: true, state: record(next, choice, planet, playerOf(state)) }
}

// For a new purchase, apply the local surcharge after all faction discounts.
// The normal pre-expedition queue has no snapshot and uses its charter journal.
export function quote(s: GameState | { active: Weather | null }, side: Army, key: ProductId, planet: PlanetId) {
  const ticks = 'active' in s ? productFor(side, key).ticks : buildTicks(s, side, key)
  const w = 'active' in s ? s.active : weather(s)
  if (w?.kind !== 'pressure' || w.planet !== planet) return ticks
  if (key === 'walker') return ticks + 2
  if (!isFort(key) || fortProducts[key].tier < 2) return ticks
  return ticks + (fortProducts[key].repair ? 1 : 2)
}

export function jobDuration(s: GameState, side: Army, job: Job) {
  return job.booked?.ticks ?? buildTicks(s, side, job.product, job.id)
}
