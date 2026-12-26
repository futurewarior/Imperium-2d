import { bonus, classes, unitStats, type Army, type ClassId, type Theatre } from '../data/classes'
import { batch, group, join, quantity, strongest, type Formation } from './formations'

export const skills = ['salvo', 'boost', 'guard'] as const
export type Skill = typeof skills[number]
export const boostPower = 2
export interface Order {
  readonly source: ClassId
  readonly target: ClassId
  readonly skill: Skill
}

export interface Squad {
  readonly id: ClassId
  readonly count: number
  readonly hp: number
  readonly maximum: number
  readonly perUnit: number
}

export interface Wing {
  readonly squads: readonly Squad[]
  readonly reserve: boolean
}

export interface Hit {
  readonly order: Order
  readonly base: number
  readonly extra: number
  readonly boost: number
  readonly blocked: boolean
  readonly damage: number
  readonly losses: number
}

export function hitPoints(side: Army, id: ClassId) {
  return 2 * unitStats(side, id).power + 2
}

export function deploy(kind: Theatre, side: Army, force: Formation): Wing {
  const squads = classes[kind].map(id => {
    const count = quantity(force, id)
    const perUnit = hitPoints(side, id)
    const hp = count * perUnit
    return { id, count, hp, maximum: hp, perUnit }
  })
  return { squads, reserve: true }
}

export function strength(wing: Wing) {
  return wing.squads.reduce((total, squad) => total + squad.hp, 0)
}

export interface Withdrawal {
  readonly side: Army
  readonly lost: number
  readonly fleet: Formation
}

export function withdraw(side: Army, wing: Wing): Withdrawal {
  const alive = formation(wing)
  const lost = alive.total > 1 ? 1 : 0
  return { side, lost, fleet: strongest(alive, alive.total - lost) }
}

export function formation(wing: Wing) {
  return wing.squads.reduce((force, s) => join(force, batch(s.id, s.count)), group(0))
}

// Validate both sides against the same snapshot. Damage never spills into another class.
export function shot(side: Army, own: Wing, other: Wing, order: Order, blocked = false): Hit | null {
  if (!order || !skills.includes(order.skill) || (!own.reserve && order.skill !== 'salvo')) return null
  const source = own.squads.find(s => s.id === order.source)
  const target = other.squads.find(s => s.id === order.target)
  if (!source?.count || !target?.count) return null
  const { power, strong } = unitStats(side, source.id)
  const base = source.count * power
  const extra = strong === target.id ? bonus * Math.min(source.count, target.count) : 0
  const boost = order.skill === 'boost' ? source.count * boostPower : 0
  const damage = blocked ? 0 : Math.min(target.hp, base + extra + boost)
  const losses = target.count - Math.ceil((target.hp - damage) / target.perUnit)
  return { order, base, extra, boost, blocked, damage, losses }
}

export function receive(wing: Wing, incoming: Hit, skill: Skill): Wing {
  const squads = wing.squads.map(s => s.id !== incoming.order.target ? s
    : { ...s, hp: s.hp - incoming.damage, count: s.count - incoming.losses })
  return { squads, reserve: wing.reserve && skill === 'salvo' }
}

// Fixed catalogue order breaks ties. The AI spends its reserve only for an additional kill.
// Neither the opposing selection nor the browser clock is an input.
export function chooseShot(side: Army, own: Wing, other: Wing, useReserve: boolean): Order {
  let best: Hit | null = null
  for (const skill of ['salvo', 'boost'] as const) {
    if (skill === 'boost' && (!useReserve || !own.reserve)) break
    for (const source of own.squads) for (const target of other.squads) {
      const candidate = shot(side, own, other, { source: source.id, target: target.id, skill })
      if (!candidate) continue
      if (!best || candidate.losses > best.losses
        || (candidate.losses === best.losses && skill === best.order.skill && candidate.damage > best.damage)) best = candidate
    }
  }
  if (!best) throw new Error('Keine aktive Klasse für diesen Schlagabtausch.')
  return best.order
}
