import { planetIds } from '../data/sector'
import { battleOutcome, type Battle } from '../sim/combat'
import { cargoAt, opponent, shipsAt } from '../sim/orbit'
import type { GameState } from '../sim/state'

function consistent(state: GameState, battle: Battle): boolean {
  const { planet, attacker, defender, attack, defense, report, kind } = battle
  const owner = state.owners[planet]
  if (attacker === defender) return false
  if (report) {
    const expected = battleOutcome(battle)
    if (report.winner !== expected.winner || report.survivors !== expected.survivors
      || report.attackerLosses !== expected.attackerLosses || report.defenderLosses !== expected.defenderLosses
      || (report.cargoLost && (kind === 'ground' || !defense))) return false
  }
  const enemy = opponent(attacker)
  if (kind === 'orbit') {
    if (defender !== enemy || (!defense && owner !== defender)) return false
    return shipsAt(state, planet, attacker) === attack - (report?.attackerLosses ?? 0)
      && shipsAt(state, planet, enemy) === defense - (report?.defenderLosses ?? 0)
  }
  if (defender === 'neutral' && defense !== 0) return false
  if (!shipsAt(state, planet, attacker) || shipsAt(state, planet, enemy)) return false
  return owner === (report?.winner ?? defender)
    && state.production[planet].units.troop === (report?.survivors ?? defense)
    && cargoAt(state, planet, attacker) === (report ? 0 : attack)
}

// Pending contacts form one uninterrupted, planet-ordered group. Only the
// current contact may have been resolved. A report already includes its losses.
export function validEncounters(state: GameState): boolean {
  const { battle, pendingBattles, lastBattleId } = state
  if (!battle) return !pendingBattles.length
  if (!state.paused || state.plan || state.selected !== battle.planet
    || battle.id + pendingBattles.length !== lastBattleId || !consistent(state, battle)) return false
  if (battle.kind === 'ground') return !pendingBattles.length
  let previous = battle
  for (const next of pendingBattles) {
    if (next.report || next.kind !== 'orbit' || next.id !== previous.id + 1
      || planetIds.indexOf(next.planet) <= planetIds.indexOf(previous.planet)
      || !consistent(state, next)) return false
    previous = next
  }
  return true
}
