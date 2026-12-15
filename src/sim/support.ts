import { playerOf, rivalOf } from '../data/addons/registry'
import { routes, type PlanetId } from '../data/sector'
import { compare, group, join, specialists, standardNeeded, strongest, type Formation } from './formations'
import { availableTroops, moveBlocker } from './movement'
import { aboardAt, cargoAt, groundAt, shipsAt } from './orbit'
import type { GameState } from './state'

export interface SupportPreview {
  readonly type: 'previewSupport'
  readonly from: PlanetId
  readonly to: PlanetId
}

interface Balance { aboard: number, defenders: number, missing: number, points?: string }
export function landingBalance(state: GameState, planet: PlanetId, more = group(0)): Balance {
  const a = join(aboardAt(state, planet), more)
  const b = groundAt(state, planet)
  const plain = { aboard: a.total, defenders: b.total }
  if (!specialists(a) && !specialists(b)) return { ...plain, missing: Math.max(0, b.total + 1 - a.total) }
  const { left, right } = compare('ground', a, b)
  return { ...plain, missing: standardNeeded('ground', a, b), points: left.score + ':' + right.score }
}

export function reinforcement(state: GameState, from: PlanetId, count: number): Formation {
  return join(aboardAt(state, from), strongest(groundAt(state, from), count))
}

// A landing can be reviewed even if there is no cargo left after a failed attempt.
export function holdsOrbit(state: GameState, id: PlanetId) {
  return state.owners[id] !== playerOf(state) && shipsAt(state, id) > 0 && !shipsAt(state, id, rivalOf(state))
}

export function supportRoutes(state: GameState, to: PlanetId) {
  if (!holdsOrbit(state, to)) return []
  const { missing } = landingBalance(state, to)
  const requested = Math.max(1, missing)
  return routes.flatMap(route => {
    const from = route.from === to ? route.to : route.to === to ? route.from : null
    if (!from || moveBlocker(state, from)) return []
    // Passengers already in orbit travel together. Only local troops are adjustable.
    const aboard = cargoAt(state, from)
    const local = availableTroops(state, from)
    if (!aboard && !local) return []
    const load = Math.min(local, Math.max(0, requested - aboard))
    return [{ from, ticks: route.ticks, ships: shipsAt(state, from), aboard, load }]
  }).sort((a, b) => a.ticks - b.ticks)
}
