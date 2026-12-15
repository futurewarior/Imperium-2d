import { defaultPlayer, opposing, playerOf, rivalOf } from '../data/addons/registry'
import { planetIds, type Faction, type PlanetId } from '../data/sector'
import type { Result } from './commands'
import { aboardAt, cargoAt, fleetAt, groundAt, setGround, setOrbit, shipsAt, station, unload, type Side } from './orbit'
import { compare, group, ranks, specialists, type Formation, type Lineup } from './formations'
import type { GameState } from './state'
import { outcome, record } from './campaign'
import { finishRounds, replay, type Decision } from './rounds'
import type { Order } from './volley'

interface Report {
  readonly winner: Faction
  readonly survivors: number
  readonly attackerLosses: number
  readonly defenderLosses: number
  readonly cargoLost: number
}

export interface Battle {
  readonly orders?: readonly Decision[]
  readonly lineup?: Lineup
  readonly id: number
  readonly planet: PlanetId
  readonly kind: 'orbit' | 'ground'
  readonly attacker: Side
  readonly defender: Faction
  readonly attack: number
  readonly defense: number
  readonly report: Report | null
}

export type BattleCommand =
  | { type: 'land', planet: PlanetId }
  | { type: 'playRound', id: number, turn: number, order: Order }
  | { type: 'resolveBattle', id: number }
  | { type: 'closeBattle', id: number }

export function landingBlocker(state: GameState, planet: PlanetId, side: Side = playerOf(state)): string | null {
  if (outcome(state)) return 'Die Kampagne ist beendet.'
  if (!planetIds.includes(planet)) return 'Unbekannter Planet.'
  if (state.battle) return 'Zuerst das laufende Gefecht abschließen.'
  if (state.plan && side === playerOf(state)) return 'Zuerst die Verlegung abschließen.'
  if (state.owners[planet] === side) return 'Planet bereits unter eigener Kontrolle.'
  if (!shipsAt(state, planet, side)) return 'Keine eigenen Schiffe im Orbit.'
  if (shipsAt(state, planet, opposing(state, side))) return 'Feindliche Schiffe im Orbit.'
  if (!cargoAt(state, planet, side)) return 'Keine Bodentruppen an Bord.'
  return null
}

function openBattle(state: GameState, battle: Battle): GameState {
  return { ...state, battle, selected: battle.planet, paused: true, plan: null }
}

// All simultaneous arrivals and production completions have already been applied.
// In a previously empty orbit the second side to arrive is the attacker.
export function detectContacts(before: GameState, produced: GameState, after: GameState, elapsedMs: number): GameState {
  const contacts: Battle[] = []
  let settled = after
  const player = playerOf(after), rival = rivalOf(after)
  for (const planet of planetIds) {
    const owner = after.owners[planet]
    let attacker: Side | undefined
    if (shipsAt(after, planet) && shipsAt(after, planet, rival)) {
      if (shipsAt(before, planet)) attacker = rival
      else if (shipsAt(before, planet, rival)) attacker = player
      else if (owner !== 'neutral' && produced.production[planet].units.ship > before.production[planet].units.ship) {
        attacker = opposing(after, owner)
      } else {
        const first = before.flights.find(f => f.to === planet && f.remainingMs <= elapsedMs)
        if (first) attacker = opposing(after, first.faction)
      }
    } else if (owner !== 'neutral') {
      const intruder = opposing(after, owner)
      if (!shipsAt(before, planet, intruder) && shipsAt(after, planet, intruder)) attacker = intruder
    }
    if (!attacker) {
      settled = unload(settled, planet)
      continue
    }
    const defender = opposing(after, attacker)
    contacts.push({
      id: after.lastBattleId + contacts.length + 1, planet, kind: 'orbit', attacker, defender,
      ...forces(fleetAt(after, planet, attacker), fleetAt(after, planet, defender)), report: null,
    })
  }
  const [first, ...pendingBattles] = contacts
  if (!first) return settled
  return openBattle({ ...settled, pendingBattles, lastBattleId: after.lastBattleId + contacts.length }, first)
}

function conquer(state: GameState, planet: PlanetId, side: Side, soldiers: Formation): GameState {
  const fleet = fleetAt(state, planet, side)
  const cleared = setOrbit(state, planet, side, 0, 0)
  const site = { ...cleared.production[planet], queue: [], units: { ship: 0, troop: 0 } }
  const captured: GameState = {
    ...cleared,
    owners: { ...cleared.owners, [planet]: side },
    production: { ...cleared.production, [planet]: site },
  }
  return station(setGround(captured, planet, soldiers), planet, side, fleet, group(0))
}

// Preview and save validation use the resolution rules without applying a battle.
export function forces(a: Formation, b: Formation) {
  const lineup = { offense: ranks(a), defense: ranks(b) }
  return { attack: a.total, defense: b.total, ...(specialists(a) || specialists(b) ? { lineup } : {}) }
}

type Forces = Pick<Battle, 'kind' | 'attack' | 'defense' | 'attacker' | 'defender' | 'lineup' | 'orders'>
export function assessment({ kind, attack, defense, lineup }: Forces) {
  return compare(kind, group(attack, lineup?.offense), group(defense, lineup?.defense))
}

export function settlement(battle: Forces, player: Side = defaultPlayer) {
  if (!battle.orders) return assessment(battle)
  const result = replay(battle, player)?.verdict
  if (!result) throw new Error('Das Rundengefecht ist noch offen.')
  return { won: result.winner === battle.attacker, remaining: result.remaining }
}

export function battleOutcome(battle: Forces, result = settlement(battle)): Omit<Report, 'cargoLost'> {
  const { attack, defense, attacker, defender } = battle
  const { won, remaining } = result
  const survivors = remaining.total
  return {
    winner: won ? attacker : defender, survivors,
    attackerLosses: attack - (won ? survivors : 0),
    defenderLosses: defense - (won ? 0 : survivors),
  }
}

function resolve(state: GameState, battle: Battle): GameState {
  const { planet, kind, attacker } = battle
  const result = settlement(battle, playerOf(state))
  const outcome = battleOutcome(battle, result)
  const { remaining } = result
  const won = outcome.winner === attacker
  let next: GameState
  let cargoLost = 0
  if (kind === 'orbit') {
    const victor = won ? attacker : opposing(state, attacker)
    const loser = opposing(state, victor)
    cargoLost = cargoAt(state, planet, loser)
    next = setOrbit(state, planet, loser, 0, 0)
    next = station(next, planet, victor, remaining, aboardAt(next, planet, victor))
    next = unload(next, planet)
  } else if (won) {
    next = conquer(state, planet, attacker, remaining)
  } else {
    next = station(state, planet, attacker, fleetAt(state, planet, attacker), group(0))
    next = setGround(next, planet, remaining)
  }
  const resolved = { ...next, battle: { ...battle, report: { ...outcome, cargoLost } } }
  const victor = won ? attacker : opposing(state, attacker)
  return record(resolved, kind === 'orbit' ? 'orbit' : won ? 'capture' : 'repelled', planet, victor)
}

export function handleBattle(state: GameState, command: BattleCommand, side: Side): Result {
  const blocked = (reason: string): Result => ({ ok: false, state, reason })
  if (command.type === 'land') {
    const { planet } = command
    const reason = landingBlocker(state, planet, side)
    if (reason) return blocked(reason)
    const id = state.lastBattleId + 1
    if (!Number.isSafeInteger(id)) return blocked('Keine weitere Gefechtsnummer verfügbar.')
    const battle: Battle = {
      id, planet, kind: 'ground', attacker: side, defender: state.owners[planet],
      ...forces(aboardAt(state, planet, side), groundAt(state, planet)), report: null,
    }
    const opened = openBattle({ ...state, lastBattleId: id }, battle)
    return { ok: true, state: record(opened, 'landing', planet, side) }
  }
  const { battle } = state
  if (!battle || command.id !== battle.id) return blocked('Keine passende Gefechtsnummer.')
  if (command.type === 'resolveBattle' || command.type === 'playRound') {
    if (battle.report) return blocked('Gefecht bereits ausgewertet.')
    let final = battle
    if (command.type === 'playRound') {
      const { order, turn } = command
      if (turn !== (battle.orders?.length ?? 0) + 1) return blocked('Diese Runde ist nicht mehr aktuell.')
      if (!order || typeof order !== 'object') return blocked('Ungültiger Einsatzbefehl.')
      const { source, target, skill } = order
      final = { ...battle, orders: [...(battle.orders ?? []), { source, target, skill }] }
      const match = replay(final, playerOf(state))
      if (!match) return blocked('Klasse, Ziel oder Reserve nicht verfügbar.')
      if (!match.verdict) return { ok: true, state: { ...state, battle: final } }
    } else if (battle.orders) {
      final = { ...battle, orders: finishRounds(battle, playerOf(state)) }
    }
    const resolved = resolve(state, final)
    const result = outcome(resolved)
    return { ok: true, state: result && !outcome(state)
      ? record(resolved, result, battle.planet, battle.attacker) : resolved }
  }
  if (!battle.report) return blocked('Zuerst das Gefecht auswerten.')
  const [next, ...pendingBattles] = state.pendingBattles
  const closed = { ...state, battle: null, pendingBattles, paused: true }
  return { ok: true, state: next ? openBattle(closed, next) : closed }
}
