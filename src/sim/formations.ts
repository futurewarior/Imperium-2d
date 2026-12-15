import { bonus, classes, rankOf, unitStats, type ClassId, type Theatre } from '../data/classes'

// Standard units are the remainder of the public total. Keep one count per specialist.
export interface Ranks { readonly medium: number, readonly heavy: number }
export interface Formation extends Ranks { readonly total: number }
export interface Manifest { readonly fleet: Ranks, readonly troops: Ranks }
export interface Lineup { readonly offense: Ranks, readonly defense: Ranks }
export const basic: Ranks = { medium: 0, heavy: 0 }
export const specialists = (ranks: Ranks) => ranks.medium + ranks.heavy
export const ranks = ({ medium, heavy }: Ranks): Ranks => ({ medium, heavy })
export const group = (total: number, mix: Ranks = basic): Formation => ({ total, ...ranks(mix) })
export const join = (a: Formation, b: Formation) =>
  group(a.total + b.total, { medium: a.medium + b.medium, heavy: a.heavy + b.heavy })
export const remove = (a: Formation, b: Formation) =>
  group(a.total - b.total, { medium: a.medium - b.medium, heavy: a.heavy - b.heavy })
export function quantity(force: Formation, id: ClassId) {
  const rank = rankOf[id]
  return rank === 2 ? force.heavy : rank === 1 ? force.medium : force.total - specialists(force)
}
export function batch(id: ClassId, count: number) {
  return group(count, { medium: rankOf[id] === 1 ? count : 0, heavy: rankOf[id] === 2 ? count : 0 })
}
export function contains(stock: Formation, request: Formation) {
  const remainder = remove(stock, request)
  return [request, remainder].every(force => force.medium >= 0 && force.heavy >= 0 && force.total >= specialists(force))
}

// Retain heavier units first. The same order is used when automatically filling a transport.
export function strongest(force: Formation, total: number) {
  const heavy = Math.min(total, force.heavy)
  return group(total, { heavy, medium: Math.min(total - heavy, force.medium) })
}

export function matchup(kind: Theatre, own: Formation, enemy: Formation) {
  let base = 0
  let extra = 0
  const counters: { id: ClassId, target: ClassId, count: number }[] = []
  for (const id of classes[kind]) {
    const { power, strong } = unitStats('imperium', id)
    const amount = quantity(own, id)
    base += power * amount
    const count = Math.min(amount, quantity(enemy, strong))
    if (count) counters.push({ id, target: strong, count })
    extra += bonus * count
  }
  return { base, extra, score: base + extra, counters }
}

export function compare(kind: Theatre, attack: Formation, defense: Formation) {
  const left = matchup(kind, attack, defense)
  const right = matchup(kind, defense, attack)
  const won = left.score > right.score || (kind === 'orbit' && left.score === right.score)
  const winner = won ? attack : defense
  const high = Math.max(left.score, right.score)
  const low = Math.min(left.score, right.score)
  // Exact integer division, including saves with large stacks.
  const losses = high ? Number(BigInt(winner.total) * BigInt(low) / BigInt(high)) : 0
  const remaining = strongest(winner, Math.max(winner.total ? 1 : 0, winner.total - losses))
  return { left, right, won, remaining }
}

// Extra standard units can trigger opposing counters as well as friendly ones.
// The score difference is linear between the two matching limits, even for large saves.
export function standardNeeded(kind: Theatre, own: Formation, enemy: Formation) {
  const gap = (add: number) => {
    const force = group(own.total + add, own)
    return matchup(kind, enemy, force).score - matchup(kind, force, enemy).score + Number(kind === 'ground')
  }
  const light = own.total - specialists(own)
  let start = 0
  for (const limit of [enemy.heavy - light, enemy.medium - light].sort((a, b) => a - b)) {
    if (limit <= start) continue
    const delta = gap(start)
    if (delta <= 0) return start
    const slope = delta - gap(start + 1)
    if (slope > 0 && delta <= slope * (limit - start)) return start + Math.ceil(delta / slope)
    start = limit
  }
  return start + Math.max(0, Math.ceil(gap(start) / 2))
}
