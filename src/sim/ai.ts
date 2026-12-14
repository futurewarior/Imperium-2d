import { home, target, type PlanetId } from '../data/sector'
import { TICK_MS } from './clock'
import { landingBlocker } from './combat'
import { shipsAt, type MovePlan } from './movement'
import type { GameState } from './state'

export type AiAction =
  | { type: 'sendFleet', plan: MovePlan }
  | { type: 'land', planet: PlanetId }

const invasionTick = 80
const decisionInterval = 10

// One invasion route. No reinforcements or new decisions after the force is lost.
export function chooseAction(state: GameState): AiAction | null {
  if (landingBlocker(state, home, 'chaos') === null) return { type: 'land', planet: home }
  for (const from of ['nivis', target] as const) {
    const ships = shipsAt(state, from, 'chaos')
    if (!ships) continue
    const to = from === target ? 'nivis' : home
    const loadCargo = state.owners[from] === 'chaos' && state.production[from].units.troop > 0
    return { type: 'sendFleet', plan: { from, to, ships, loadCargo } }
  }
  return null
}

export function nextDecisionMs(state: GameState): number {
  if (!chooseAction(state)) return Infinity
  const ticks = Math.max(invasionTick - state.ticks, decisionInterval - state.ticks % decisionInterval)
  return ticks * TICK_MS - state.remainderMs
}
