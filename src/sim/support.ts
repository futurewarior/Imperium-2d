import { travelTicks } from '../sim/intel'
import { forces } from './combat'
import { siegeResult } from './siege'
import { hostileFort } from './defenses'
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

interface Balance { aboard: number, defenders: number, missing: number, points?: string, bunker?: number }
export function landingBalance(state: GameState, planet: PlanetId, more = group(0)): Balance {
  const a = join(aboardAt(state, planet), more)
  const b = groundAt(state, planet)
  const plain = { aboard: a.total, defenders: b.total }
  const fort = hostileFort(state, planet, 'ground', playerOf(state))
  if (fort) {
    const wins = (extra: number) => (a.total + extra) > 0 && siegeResult({
      kind: 'ground', attacker: playerOf(state), defender: state.owners[planet],
      ...forces(join(a, group(extra)), b), siege: { fort, moves: [] },
    }, playerOf(state)).won
    // Explicitly test the small mixed formations. Larger reinforcements dominate
    // the other classes and can be found with a bounded binary search.
    let missing = 0
    while (missing < 16 && !wins(missing)) missing++
    if (missing === 16) {
      let lo = 15
      while (missing < Number.MAX_SAFE_INTEGER && !wins(missing)) { lo = missing; missing *= 2 }
      while (missing - lo > 1) {
        const mid = Math.floor((lo + missing) / 2)
        if (wins(mid)) missing = mid
        else lo = mid
      }
    }
    return { ...plain, defenders: b.total + fort.tier, missing, bunker: fort.hp }
  }
  if (!specialists(a) && !specialists(b)) return { ...plain, missing: Math.max(0, b.total + 1 - a.total) }
  const { left, right } = compare('ground', a, b)
  return { ...plain, missing: standardNeeded('ground', a, b), points: left.score + ':' + right.score }
}

export function reinforcement(state: GameState, from: PlanetId, count: number): Formation {
  return join(aboardAt(state, from), strongest(groundAt(state, from), count))
}

// A landing can be reviewed even if there is no cargo left after a failed attempt.
export function holdsOrbit(state: GameState, id: PlanetId) {
  return !hostileFort(state, id, 'orbit', playerOf(state)) && state.owners[id] !== playerOf(state) && shipsAt(state, id) > 0 && !shipsAt(state, id, rivalOf(state))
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
    return [{ from, ticks: travelTicks(state, route), ships: shipsAt(state, from), aboard, load }]
  }).sort((a, b) => a.ticks - b.ticks)
}
