import type { Army } from '../data/classes'
import type { Battle } from './combat'
import { group, strongest, type Formation } from './formations'
import type { Seat } from '../data/atlas'
import { canPair, defaultPlayer, seatOf } from '../data/addons/registry'
import { chooseShot, deploy, formation, receive, shot, strength, withdraw, type Withdrawal, type Hit, type Order, type Wing } from './volley'

export const roundLimit = 8
export type Decision = Order | 'auto'
// Keep the two stable position keys, with command authority bound to the human side.
export interface Board extends Readonly<Record<Seat, Wing>> {
  readonly player: Army
  readonly rival: Army
}
export interface Round extends Readonly<Record<Seat, Hit>> {
  readonly after: Board
  readonly automatic: boolean
}

function pair<T>(seat: Seat, left: T, right: T): Record<Seat, T> {
  return seat === 'imperium' ? { imperium: left, chaos: right } : { imperium: right, chaos: left }
}

export interface Verdict {
  readonly winner: Army
  readonly remaining: Formation
  readonly reason: 'eliminated' | 'tie' | 'limit' | 'retreat'
  readonly escaped?: Withdrawal
}
export interface Engagement {
  readonly initial: Board
  readonly board: Board
  readonly rounds: readonly Round[]
  readonly verdict: Verdict | null
}

type Contact = Pick<Battle, 'kind' | 'attacker' | 'defender' | 'attack' | 'defense' | 'lineup' | 'orders' | 'siege' | 'retreat'>

export function canDirect(battle: Contact) {
  return !battle.siege && battle.defender !== 'neutral' && battle.attacker !== battle.defender && battle.attack > 0 && battle.defense > 0
    && Math.max(battle.attack, battle.defense) <= Number.MAX_SAFE_INTEGER / 16
}

function initialBoard(battle: Contact, player: Army): Board | null {
  if (battle.defender === 'neutral' || (battle.attacker !== player && battle.defender !== player)) return null
  const rival = battle.attacker === player ? battle.defender : battle.attacker
  if (!canPair(player, rival)) return null
  const attacker = deploy(battle.kind, battle.attacker, group(battle.attack, battle.lineup?.offense))
  const defender = deploy(battle.kind, battle.defender, group(battle.defense, battle.lineup?.defense))
  return { player, rival, ...pair(seatOf(battle.attacker, { player, rival }), attacker, defender) }
}

// Called both by the preview and by the dispatcher. Hits are simultaneous, even on a knockout.
export function exchange(board: Board, choice: Decision): Round | null {
  const { player, rival } = board
  const seat = seatOf(player, board)
  const own = board[seat], enemy = board[seatOf(rival, board)]
  if (!strength(own) || !strength(enemy)) return null
  const automatic = choice === 'auto'
  const order = automatic ? chooseShot(player, own, enemy, true) : choice
  const reply = chooseShot(rival, enemy, own, true)
  const left = shot(player, own, enemy, order, reply.skill === 'guard')
  if (!left) return null
  const right = shot(rival, enemy, own, reply, order.skill === 'guard')
  if (!right) return null
  return {
    ...pair(seat, left, right), automatic,
    after: { player, rival, ...pair(seat, receive(own, right, order.skill), receive(enemy, left, reply.skill)) },
  }
}

function decide(battle: Contact, turn: number, before: Board, after: Board): Verdict | null {
  const { player, rival } = after
  const left = strength(after[seatOf(player, after)])
  const right = strength(after[seatOf(rival, after)])
  if (left && right && turn < roundLimit) return null
  const defender = battle.attacker === player ? rival : player
  const priority = battle.kind === 'orbit' ? battle.attacker : defender
  const winner = left === right ? priority : left > right ? player : rival
  const key = seatOf(winner, after)
  const remaining = strength(after[key]) ? formation(after[key]) : strongest(formation(before[key]), 1)
  return { winner, remaining, reason: left === right ? 'tie' : left && right ? 'limit' : 'eliminated' }
}

// v4 stores only committed decisions. Rebuild HP, AI orders and losses in bounded time.
// A suffix of automatic rounds is valid only after one manual round and must finish the battle.
export function replay(battle: Contact, player: Army = defaultPlayer): Engagement | null {
  if (!canDirect(battle)) return null
  const initial = initialBoard(battle, player)
  if (!initial) return null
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
  if (battle.retreat) {
    if (battle.kind !== 'orbit' || !rounds.length || automatic || verdict) return null
    const { rival } = board
    verdict = { reason: 'retreat', winner: rival, remaining: formation(board[seatOf(rival, board)]),
      escaped: withdraw(player, board[seatOf(player, board)]) }
  }
  return automatic && !verdict ? null : { initial, board, rounds, verdict }
}

export function finishRounds(battle: Contact, player: Army = defaultPlayer): readonly Decision[] {
  const match = replay(battle, player)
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
