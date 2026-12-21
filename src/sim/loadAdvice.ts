import { objectiveOf, playerOf, rivalOf } from '../data/addons/registry'
import { productFor } from '../data/production'
import { routeBetween, type PlanetId } from '../data/sector'
import { TICK_MS } from './clock'
import { assessment, forces } from './combat'
import { hostileFort } from './defenses'
import { group, join, quantity, remove, specialists, type Formation } from './formations'
import { shadow, travelTicks } from './intel'
import { localAt, moveBlocker, type MovePlan } from './movement'
import { finalBlocker } from './objectives'
import { aboardAt, fleetAt, groundAt } from './orbit'
import type { GameState } from './state'
import { holdsOrbit } from './support'

// Include only visible facts relevant to this route. A changed ETA can invalidate a forecast.
function survey(state: GameState, from: PlanetId, to: PlanetId) {
  if (shadow(state, to)) return { kind: 'unknown' } as const
  const route = routeBetween(from, to)
  if (!route || state.battle || state.expedition?.warning || moveBlocker(state, from) || !holdsOrbit(state, to)) {
    return { kind: 'unavailable' } as const
  }
  if (to === objectiveOf(state) && finalBlocker(state)) return { kind: 'blocked' } as const
  const side = playerOf(state), ticks = travelTicks(state, route)
  const incoming = state.flights.filter(f => f.to === to)
  const hostile = incoming.filter(f => f.faction === rivalOf(state))
  if (hostile.some(f => f.remainingMs <= ticks * TICK_MS)) return { kind: 'contact' } as const
  return {
    kind: 'secured', from, to, side, ticks, owner: state.owners[to],
    stock: localAt(state, from), aboard: aboardAt(state, from), present: aboardAt(state, to),
    defense: groundAt(state, to), fort: hostileFort(state, to, 'ground', side),
    fleet: fleetAt(state, from), targetFleet: fleetAt(state, to),
    incoming: incoming.map(f => f.id), enemyIncoming: hostile.length > 0,
  } as const
}

function* mixes(stock: Formation, count: number) {
  const maxBasic = Math.min(count, quantity(stock, 'troop'))
  for (let basic = maxBasic; basic >= Math.max(0, count - specialists(stock)); basic--) {
    const rest = count - basic
    for (let medium = Math.min(rest, stock.medium); medium >= Math.max(0, rest - stock.heavy); medium--) {
      yield group(count, { medium, heavy: rest - medium })
    }
  }
}

function recommend(view: ReturnType<typeof survey>) {
  if (view.kind !== 'secured') return view
  const { side, owner, present, aboard, stock, defense, fort } = view
  const evaluate = (troops: Formation) => assessment({
    kind: 'ground', attacker: side, defender: owner, ...forces(troops, defense),
    ...(fort && { siege: { fort, moves: [] } }),
  }, side)
  if (present.total && evaluate(present).won) return { kind: 'ready' } as const
  if (!stock.total && !aboard.total) return { kind: 'empty' } as const
  const fixed = join(present, aboard)
  const basicOnly = !fort && !specialists(stock) && !specialists(fixed) && !specialists(defense)
  const start = basicOnly ? Math.max(0, defense.total + 1 - fixed.total) : Number(!fixed.total)
  // Prefer fewer troops, then lower production cost. Never present a partially searched optimum.
  let budget = fort ? 256 : 4096
  for (let count = start; count <= stock.total; count++) {
    let best: { load: Formation, cost: number, attackPoints: number, defensePoints: number, survivors: number } | undefined
    for (const load of mixes(stock, count)) {
      if (!budget--) return { kind: 'limit' } as const
      const result = evaluate(join(fixed, load))
      if (!result.won) continue
      const cost = quantity(load, 'troop') * productFor(side, 'troop').cost
        + load.medium * productFor(side, 'elite').cost + load.heavy * productFor(side, 'walker').cost
      if (!best || cost < best.cost) {
        best = { load, cost, attackPoints: result.left.score, defensePoints: result.right.score, survivors: result.remaining.total }
      }
    }
    if (best) return { ...view, kind: 'suggestion', ...best, reserve: remove(stock, best.load) } as const
  }
  return { kind: 'insufficient' } as const
}

export type LoadSuggestion = Extract<ReturnType<typeof recommend>, { kind: 'suggestion' }>
export type ConfirmLoad = { type: 'confirmLoad', plan: MovePlan, suggestion: LoadSuggestion }

export function loadAdvice(state: GameState, from: PlanetId, to: PlanetId) {
  return recommend(survey(state, from, to))
}

export function previewLoad() {
  let key = ''
  let last: ReturnType<typeof recommend> | undefined
  return (state: GameState, from: PlanetId, to: PlanetId) => {
    const view = survey(state, from, to)
    const next = JSON.stringify(view)
    if (!last || key !== next) {
      key = next
      last = recommend(view)
    }
    return last
  }
}
