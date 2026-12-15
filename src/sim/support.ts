import { routes, type PlanetId } from '../data/sector'
import { requiredAttack } from './combat'
import { availableTroops, moveBlocker } from './movement'
import { cargoAt, shipsAt } from './orbit'
import type { GameState } from './state'

export interface SupportPreview {
  readonly type: 'previewSupport'
  readonly from: PlanetId
  readonly to: PlanetId
}

export function landingBalance(state: GameState, planet: PlanetId, reinforcements = 0) {
  const aboard = cargoAt(state, planet) + reinforcements
  const defenders = state.production[planet].units.troop
  const missing = Math.max(0, requiredAttack('ground', defenders) - aboard)
  return { aboard, defenders, missing }
}

// A landing can be reviewed even if there is no cargo left after a failed attempt.
export function holdsOrbit(state: GameState, id: PlanetId) {
  return state.owners[id] !== 'imperium' && shipsAt(state, id) > 0 && !shipsAt(state, id, 'chaos')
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
