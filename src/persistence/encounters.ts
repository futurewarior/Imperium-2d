import { opposing, playerOf } from '../data/addons/registry'
import { planetIds } from '../data/sector'
import { settlement, battleOutcome, type Battle } from '../sim/combat'
import { replay } from '../sim/rounds'
import { group, specialists, type Formation } from '../sim/formations'
import { aboardAt, fleetAt, groundAt, shipsAt } from '../sim/orbit'
import type { GameState } from '../sim/state'

function consistent(state: GameState, battle: Battle): boolean {
  const { planet, attacker, defender, attack, defense, report, kind } = battle
  const owner = state.owners[planet]
  if (attacker === defender) return false
  if (Math.max(attack, defense) > Number.MAX_SAFE_INTEGER / 8) return false
  const a = group(attack, battle.lineup?.offense)
  const b = group(defense, battle.lineup?.defense)
  if (specialists(a) > attack || specialists(b) > defense) return false
  const same = (x: Formation, y: Formation) => x.total === y.total && x.medium === y.medium && x.heavy === y.heavy
  if (battle.orders) {
    const match = replay(battle, playerOf(state))
    if (!match || !!match.verdict !== !!report) return false
  }
  const result = report ? settlement(battle, playerOf(state)) : null
  const left = result ? result.remaining : group(0)
  if (report && result) {
    const expected = battleOutcome(battle, result)
    if (report.winner !== expected.winner || report.survivors !== expected.survivors
      || report.attackerLosses !== expected.attackerLosses || report.defenderLosses !== expected.defenderLosses
      || (report.cargoLost && (kind === 'ground' || !defense))) return false
  }
  const enemy = opposing(state, attacker)
  if (kind === 'orbit') {
    if (defender !== enemy || (!defense && owner !== defender)) return false
    return same(fleetAt(state, planet, attacker), !report ? a : report.winner === attacker ? left : group(0))
      && same(fleetAt(state, planet, enemy), !report ? b : report.winner === enemy ? left : group(0))
  }
  if (defender === 'neutral' && defense !== 0) return false
  if (!shipsAt(state, planet, attacker) || shipsAt(state, planet, enemy)) return false
  return owner === (report?.winner ?? defender)
    && same(groundAt(state, planet), report ? left : b)
    && same(aboardAt(state, planet, attacker), report ? group(0) : a)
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
    if (next.report || next.orders || next.kind !== 'orbit' || next.id !== previous.id + 1
      || planetIds.indexOf(next.planet) <= planetIds.indexOf(previous.planet)
      || !consistent(state, next)) return false
    previous = next
  }
  return true
}
