import { opposing, playerOf } from '../data/addons/registry'
import { planetIds } from '../data/sector'
import { settlement, battleOutcome, type Battle } from '../sim/combat'
import { fortAt, neutralFort } from '../sim/defenses'
import { siegeRounds } from '../sim/siege'
import { retreatTargets } from '../sim/retreat'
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
  const site = fortAt(state, planet, kind)
  if (battle.siege) {
    const { fort } = battle.siege
    if (!state.defenses || battle.orders || (kind === 'orbit' && owner !== defender)
      || (defender === 'neutral' && !neutralFort(planet, kind, fort.tier, state.neutralRules))) return false
    const match = siegeRounds(battle, playerOf(state), !!report)
    if (!match || !!report !== match.done) return false
    const hp = report ? match.hp : fort.hp
    if (hp ? site?.hp !== hp || site.tier !== fort.tier : !!site) return false
  } else if (site && !(kind === 'orbit' && owner === 'neutral' && defense && defender !== 'neutral')) return false
  const result = report ? settlement(battle, playerOf(state)) : null
  const left = result ? result.remaining : group(0)
  if (battle.retreat) {
    const { to, cargo } = battle.retreat, flight = state.flights.at(-1)
    if (!result?.escaped || !report || !retreatTargets(state, planet).includes(to)
      || report.winner !== playerOf(state) && report.cargoLost !== 0 || !flight || flight.id !== state.lastFlightId
      || flight.retreat?.battleId !== battle.id || flight.from !== planet || flight.to !== to
      || flight.remainingMs !== flight.durationMs || !same(result.escaped.fleet, group(flight.ships, flight.manifest?.fleet))
      || !same(cargo, group(flight.troops, flight.manifest?.troops))) return false
  }
  if (report && result) {
    const expected = battleOutcome(battle, result)
    if (report.winner !== expected.winner || report.survivors !== expected.survivors
      || report.attackerLosses !== expected.attackerLosses || report.defenderLosses !== expected.defenderLosses
      || (report.cargoLost && (kind === 'ground' || (!defense && (!battle.siege || result.won))))) return false
  }
  const enemy = opposing(state, attacker)
  if (kind === 'orbit') {
    if ((defender !== enemy && !(battle.siege && defender === 'neutral')) || (!defense && owner !== defender)) return false
    return same(fleetAt(state, planet, attacker), !report ? a : report.winner === attacker ? left : group(0))
      && same(fleetAt(state, planet, enemy), !report ? b : report.winner === enemy ? left : group(0))
  }
  if (defender === 'neutral' && defense !== 0) return false
  if (fortAt(state, planet, 'orbit') || !shipsAt(state, planet, attacker) || shipsAt(state, planet, enemy)) return false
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
    if (next.report || next.orders || next.siege?.moves.length || next.kind !== 'orbit' || next.id !== previous.id + 1
      || planetIds.indexOf(next.planet) <= planetIds.indexOf(previous.planet)
      || !consistent(state, next)) return false
    previous = next
  }
  return true
}
