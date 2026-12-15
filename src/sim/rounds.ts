import type { Army } from '../data/classes'
import type { Battle } from './combat'
import { group, strongest, type Formation } from './formations'
import { opponent } from './orbit'
import { chooseShot, deploy, formation, receive, shot, strength, type Hit, type Order, type Wing } from './volley'

export const roundLimit = 8
export type Decision = Order | 'auto'
export interface Board {
  readonly imperium: Wing
  readonly chaos: Wing
}
export interface Round {
  readonly imperium: Hit
  readonly chaos: Hit
  readonly after: Board
  readonly automatic: boolean
}
export interface Verdict {
  readonly winner: Army
  readonly remaining: Formation
  readonly reason: 'eliminated' | 'tie' | 'limit'
}
export interface Engagement {
  readonly initial: Board
  readonly board: Board
  readonly rounds: readonly Round[]
  readonly verdict: Verdict | null
}

type Contact = Pick<Battle, 'kind' | 'attacker' | 'defender' | 'attack' | 'defense' | 'lineup' | 'orders'>

export function canDirect(battle: Contact) {
  return battle.defender === opponent(battle.attacker) && battle.attack > 0 && battle.defense > 0
    && Math.max(battle.attack, battle.defense) <= Number.MAX_SAFE_INTEGER / 16
}

function initialBoard(battle: Contact): Board {
  const attacker = deploy(battle.kind, battle.attacker, group(battle.attack, battle.lineup?.offense))
  const defender = deploy(battle.kind, opponent(battle.attacker), group(battle.defense, battle.lineup?.defense))
  return battle.attacker === 'imperium' ? { imperium: attacker, chaos: defender } : { imperium: defender, chaos: attacker }
}

// Called both by the preview and by the dispatcher. Hits are simultaneous, even on a knockout.
export function exchange(board: Board, choice: Decision): Round | null {
  const { imperium, chaos } = board
  if (!strength(imperium) || !strength(chaos)) return null
  const automatic = choice === 'auto'
  const own = automatic ? chooseShot('imperium', imperium, chaos, true) : choice
  const enemy = chooseShot('chaos', chaos, imperium, true)
  const left = shot('imperium', imperium, chaos, own, enemy.skill === 'guard')
  if (!left) return null
  const right = shot('chaos', chaos, imperium, enemy, own.skill === 'guard')
  if (!right) return null
  return {
    imperium: left, chaos: right, automatic,
    after: { imperium: receive(imperium, right, own.skill), chaos: receive(chaos, left, enemy.skill) },
  }
}

function decide(battle: Contact, turn: number, before: Board, after: Board): Verdict | null {
  const left = strength(after.imperium)
  const right = strength(after.chaos)
  if (left && right && turn < roundLimit) return null
  const priority = battle.kind === 'orbit' ? battle.attacker : opponent(battle.attacker)
  const winner = left === right ? priority : left > right ? 'imperium' : 'chaos'
  const remaining = strength(after[winner]) ? formation(after[winner]) : strongest(formation(before[winner]), 1)
  return { winner, remaining, reason: left === right ? 'tie' : left && right ? 'limit' : 'eliminated' }
}

// v4 stores only committed decisions. Rebuild HP, AI orders and losses in bounded time.
// A suffix of automatic rounds is valid only after one manual round and must finish the battle.
export function replay(battle: Contact): Engagement | null {
  if (!canDirect(battle)) return null
  const initial = initialBoard(battle)
  const rounds: Round[] = []
  let board = initial
  let verdict: Verdict | null = null
  let automatic = false
  if (battle.orders && (!battle.orders.length || battle.orders.length > roundLimit)) return null
  for (const choice of battle.orders ?? []) {
    if (verdict || (choice === 'auto' ? !rounds.length : automatic)) return null
    automatic = choice === 'auto'
    const result = exchange(board, choice)
    if (!result) return null
    rounds.push(result)
    verdict = decide(battle, rounds.length, board, result.after)
    board = result.after
  }
  return automatic && !verdict ? null : { initial, board, rounds, verdict }
}

export function finishRounds(battle: Contact): readonly Decision[] {
  const match = replay(battle)
  if (!match || !match.rounds.length || match.verdict) throw new Error('Kein offenes Rundengefecht.')
  let board = match.board
  const orders = [...(battle.orders ?? [])]
  while (orders.length < roundLimit) {
    const round = exchange(board, 'auto')
    if (!round) throw new Error('Keine gültige automatische Runde.')
    orders.push('auto')
    if (decide(battle, orders.length, board, round.after)) break
    board = round.after
  }
  return orders
}
