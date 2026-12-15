import { planetIds, type Faction, type PlanetId } from '../data/sector'
import type { Result } from './commands'
import { cargoAt, opponent, setGround, setOrbit, shipsAt, unload, type Side } from './orbit'
import type { GameState } from './state'
import { outcome, record } from './campaign'

interface Report {
  readonly winner: Faction
  readonly survivors: number
  readonly attackerLosses: number
  readonly defenderLosses: number
  readonly cargoLost: number
}

export interface Battle {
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
  | { type: 'resolveBattle', id: number }
  | { type: 'closeBattle', id: number }

export function landingBlocker(state: GameState, planet: PlanetId, side: Side = 'imperium'): string | null {
  if (outcome(state)) return 'Die Kampagne ist beendet.'
  if (!planetIds.includes(planet)) return 'Unbekannter Planet.'
  if (state.battle) return 'Zuerst das laufende Gefecht abschließen.'
  if (state.plan && side === 'imperium') return 'Zuerst die Verlegung abschließen.'
  if (state.owners[planet] === side) return 'Planet bereits unter eigener Kontrolle.'
  if (!shipsAt(state, planet, side)) return 'Keine eigenen Schiffe im Orbit.'
  if (shipsAt(state, planet, opponent(side))) return 'Feindliche Schiffe im Orbit.'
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
  for (const planet of planetIds) {
    const owner = after.owners[planet]
    let attacker: Side | undefined
    if (shipsAt(after, planet) && shipsAt(after, planet, 'chaos')) {
      if (shipsAt(before, planet)) attacker = 'chaos'
      else if (shipsAt(before, planet, 'chaos')) attacker = 'imperium'
      else if (owner !== 'neutral' && produced.production[planet].units.ship > before.production[planet].units.ship) {
        attacker = opponent(owner)
      } else {
        const first = before.flights.find(f => f.to === planet && f.remainingMs <= elapsedMs)
        if (first) attacker = opponent(first.faction)
      }
    } else if (owner !== 'neutral') {
      const intruder = opponent(owner)
      if (!shipsAt(before, planet, intruder) && shipsAt(after, planet, intruder)) attacker = intruder
    }
    if (!attacker) {
      settled = unload(settled, planet)
      continue
    }
    const defender = opponent(attacker)
    contacts.push({
      id: after.lastBattleId + contacts.length + 1, planet, kind: 'orbit', attacker, defender,
      attack: shipsAt(after, planet, attacker), defense: shipsAt(after, planet, defender), report: null,
    })
  }
  const [first, ...pendingBattles] = contacts
  if (!first) return settled
  return openBattle({ ...settled, pendingBattles, lastBattleId: after.lastBattleId + contacts.length }, first)
}

function conquer(state: GameState, planet: PlanetId, side: Side, soldiers: number): GameState {
  const ship = shipsAt(state, planet, side)
  const cleared = setOrbit(state, planet, side, 0, 0)
  const site = { ...cleared.production[planet], queue: [], units: { ship, troop: soldiers } }
  return {
    ...cleared,
    owners: { ...cleared.owners, [planet]: side },
    production: { ...cleared.production, [planet]: site },
  }
}

// The preview and the resolution share the tie rule. Only a landing requires superiority.
export function requiredAttack(kind: Battle['kind'], defense: number): number {
  return kind === 'ground' ? defense + 1 : defense
}

// Preview and save validation use the resolution rules without applying a battle.
type Forces = Pick<Battle, 'kind' | 'attack' | 'defense' | 'attacker' | 'defender'>
export function battleOutcome({ kind, attack, defense, attacker, defender }: Forces): Omit<Report, 'cargoLost'> {
  const won = attack >= requiredAttack(kind, defense)
  const survivors = Math.max(1, Math.abs(attack - defense))
  return {
    winner: won ? attacker : defender, survivors,
    attackerLosses: attack - (won ? survivors : 0),
    defenderLosses: defense - (won ? 0 : survivors),
  }
}

function resolve(state: GameState, battle: Battle): GameState {
  const { planet, kind, attacker } = battle
  const outcome = battleOutcome(battle)
  const { survivors } = outcome
  const won = outcome.winner === attacker
  let next: GameState
  let cargoLost = 0
  if (kind === 'orbit') {
    const victor = won ? attacker : opponent(attacker)
    const loser = opponent(victor)
    cargoLost = cargoAt(state, planet, loser)
    next = setOrbit(state, planet, loser, 0, 0)
    next = setOrbit(next, planet, victor, survivors, cargoAt(next, planet, victor))
    next = unload(next, planet)
  } else if (won) {
    next = conquer(state, planet, attacker, survivors)
  } else {
    next = setOrbit(state, planet, attacker, shipsAt(state, planet, attacker), 0)
    next = setGround(next, planet, survivors)
  }
  const resolved = { ...next, battle: { ...battle, report: { ...outcome, cargoLost } } }
  const victor = won ? attacker : opponent(attacker)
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
      attack: cargoAt(state, planet, side), defense: state.production[planet].units.troop, report: null,
    }
    const opened = openBattle({ ...state, lastBattleId: id }, battle)
    return { ok: true, state: record(opened, 'landing', planet, side) }
  }
  const { battle } = state
  if (!battle || command.id !== battle.id) return blocked('Keine passende Gefechtsnummer.')
  if (command.type === 'resolveBattle') {
    if (battle.report) return blocked('Gefecht bereits ausgewertet.')
    const resolved = resolve(state, battle)
    const result = outcome(resolved)
    return { ok: true, state: result && !outcome(state)
      ? record(resolved, result, battle.planet, battle.attacker) : resolved }
  }
  if (!battle.report) return blocked('Zuerst das Gefecht auswerten.')
  const [next, ...pendingBattles] = state.pendingBattles
  const closed = { ...state, battle: null, pendingBattles, paused: true }
  return { ok: true, state: next ? openBattle(closed, next) : closed }
}
