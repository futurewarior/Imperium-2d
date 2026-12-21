import { playerOf, seatOf } from '../data/addons/registry'
import { neighbours, routeBetween, type PlanetId } from '../data/atlas'
import { TICK_MS } from './clock'
import type { Battle } from './combat'
import { travelTicks } from './intel'
import { withManifest, type Flight } from './movement'
import { secured, simTime } from './objectives'
import { replay } from './rounds'
import { siegeRounds } from './siege'
import type { GameState } from './state'
import { strength, withdraw, type Withdrawal } from './volley'

export const regroupTicks = 3
export const regroupMs = (flight: Flight) => flight.retreat ? regroupTicks * TICK_MS : 0

export function retreatTargets(state: GameState, from: PlanetId) {
  return neighbours(from).filter(id => secured(state, id))
}

export function retreatOptions(state: GameState) {
  const { battle } = state
  const blocked = (reason: string, hint: string) => ({ reason, hint })
  if (!battle || battle.report || battle.kind !== 'orbit') return blocked('Nur im laufenden Orbitgefecht.', 'gesperrt')
  const side = playerOf(state), turn = (battle.siege?.moves.length ?? battle.orders?.length ?? 0) + 1
  const siege = battle.siege && siegeRounds(battle, side, false)
  const duel = !battle.siege && replay(battle, side)
  const wing = siege && !siege.done ? battle.attacker === side ? siege.offense : siege.defense
    : duel && !duel.verdict ? duel.board[seatOf(side, duel.board)] : null
  if (!wing || !strength(wing) || battle.attacker !== side && battle.defender !== side) {
    return blocked('Keine eigenen Schiffe im Einsatz.', 'keine Schiffe')
  }
  if (turn < 2) return blocked('Erst ab Runde 2 möglich.', 'ab Runde 2')
  const targets = retreatTargets(state, battle.planet)
  if (!targets.length) return blocked('Kein sicheres eigenes Nachbarsystem.', 'kein Ziel')
  if (state.flights.length >= 128 || state.lastFlightId >= Number.MAX_SAFE_INTEGER - 1) {
    return blocked('Kein weiterer Flug möglich.', 'Fluglimit')
  }
  return { reason: null, turn, targets, ...withdraw(side, wing) }
}

// Include the regrouping time in this flight only. Ships already at the destination stay available.
export function retreatFlight(state: GameState, battle: Battle, escaped: Withdrawal): Flight {
  const { to, cargo } = battle.retreat!, from = battle.planet
  const durationMs = (travelTicks(state, routeBetween(from, to)!) + regroupTicks) * TICK_MS
  return { id: state.lastFlightId + 1, faction: escaped.side, from, to, ships: escaped.fleet.total,
    troops: cargo.total, durationMs, remainingMs: durationMs, ...withManifest(escaped.fleet, cargo),
    retreat: { battleId: battle.id, at: simTime(state) } }
}
