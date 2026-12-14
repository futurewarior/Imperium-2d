import type { PlanetId } from '../data/sector'
import type { Battle } from '../sim/combat'
import type { Side } from '../sim/orbit'
import type { GameState } from '../sim/state'

export interface GroundForce {
  readonly side: Side
  readonly troops: number
  readonly garrison: boolean
}

// Completed structures and stationed troops only. Neither cargo nor the queue is a ground unit.
export function stationed(state: GameState, id: PlanetId): GroundForce | null {
  const side = state.owners[id]
  const site = state.production[id]
  const troops = site.units.troop
  const garrison = site.buildings.includes('garrison')
  if (side === 'neutral' || (!troops && !garrison)) return null
  return { side, troops, garrison }
}

export function landingForces(battle: Battle, ground: GroundForce | null) {
  if (battle.kind !== 'ground') throw new Error('Landungsgrafik benötigt ein Bodengefecht.')
  // After resolution the site already contains the survivors and any captured garrison.
  if (battle.report) {
    return battle.attacker === battle.report.winner
      ? { attack: ground, defense: null }
      : { attack: null, defense: ground }
  }
  const attack: GroundForce = { side: battle.attacker, troops: battle.attack, garrison: false }
  return { attack, defense: ground }
}
