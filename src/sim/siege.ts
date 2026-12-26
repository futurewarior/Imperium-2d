import { fortStats, type Installation } from '../data/defenses'
import { unitStats, type ClassId, type Army } from '../data/classes'
import type { Battle } from './combat'
import { group } from './formations'
import { roundLimit } from './rounds'
import { boostPower, chooseShot, deploy, formation, shot, skills, strength, withdraw, type Hit, type Withdrawal, type Skill, type Wing } from './volley'

export interface SiegeOrder {
  readonly source: ClassId
  readonly target: ClassId | 'fort'
  readonly skill: Skill
}
export interface Siege {
  readonly fort: Installation
  readonly moves: readonly SiegeOrder[]
}
export type Engagement = Pick<Battle, 'kind' | 'attacker' | 'defender' | 'lineup' | 'attack' | 'defense' | 'siege' | 'retreat'>
// Derived for the preview only. Saves still contain just the opening fort and orders.
type Strike = Pick<Hit, 'base' | 'extra' | 'boost' | 'damage'>
export interface SiegeRound {
  readonly attackHit: Strike
  readonly defenseHit: Strike | null
  readonly offense: SiegeOrder
  readonly defense: SiegeOrder | null
  readonly dealt: number
  readonly received: number
  readonly support: number
  readonly supportedTarget: ClassId
  readonly hp: number
}

// Each mobile side still commands one class and has a single reserve.
// Strike the escort first. Reserve against a structure is spent only on a finishing blow.
function automate(army: Army, own: Wing, other: Wing, hp: number): SiegeOrder {
  if (strength(other)) return chooseShot(army, own, other, true)
  const power = (id: ClassId, count: number) => count * unitStats(army, id).power
  const best = own.squads.reduce((a, b) => power(a.id, a.count) >= power(b.id, b.count) ? a : b)
  const normal = power(best.id, best.count)
  return { source: best.id, target: 'fort',
    skill: own.reserve && normal < hp && normal + best.count * boostPower >= hp ? 'boost' : 'salvo' }
}

function hit(army: Army, own: Wing, other: Wing, action: SiegeOrder, hp: number, blocked: boolean, protection: number): Strike | null {
  const { source, target, skill } = action
  if (target === 'fort') {
    const squad = own.squads.find(s => s.id === source)
    if (!hp || !squad?.count || !skills.includes(skill) || (!own.reserve && skill !== 'salvo')) return null
    const base = squad.count * unitStats(army, source).power
    const boost = skill === 'boost' ? squad.count * boostPower : 0
    return { base, boost, extra: 0, damage: Math.min(hp, base + boost) }
  }
  const strike = shot(army, own, other, { source, target, skill }, blocked)
  if (!strike) return null
  const raw = strike.base + strike.extra + strike.boost
  const damage = blocked ? 0 : Math.min(strike.damage, raw - Math.floor(raw * protection / 100))
  return { base: strike.base, extra: strike.extra, boost: strike.boost, damage }
}

function suffer(wing: Wing, skill: Skill, target: SiegeOrder['target'] | undefined, damage: number,
  extraTarget?: ClassId, extra = 0): Wing {
  return { reserve: wing.reserve && skill === 'salvo', squads: wing.squads.map(s => {
    const hp = Math.max(0, s.hp - (s.id === target ? damage : 0) - (s.id === extraTarget ? extra : 0))
    return { ...s, hp, count: Math.ceil(hp / s.perUnit) }
  }) }
}

// Only the opening fort and issued orders are persisted. Preview, AI, import and
// resolution replay the same simultaneous exchanges, without advancing the clock.
export function siegeRounds(b: Engagement, player: Army, finish: boolean) {
  if (!b.siege || !b.attack || (b.defender === 'neutral' && b.defense)) return null
  const { fort, moves } = b.siege
  const stats = fortStats[b.kind][fort.tier]
  if (fort.hp <= 0 || fort.hp > stats.hp || moves.length > roundLimit) return null
  let offense = deploy(b.kind, b.attacker, group(b.attack, b.lineup?.offense))
  // A neutral ruin never has mobile defenders. The empty wing contributes no actions.
  const owner = b.defender === 'neutral' ? b.attacker : b.defender
  let defense = deploy(b.kind, owner, group(b.defense, b.lineup?.defense))
  let hp = fort.hp
  const rounds: SiegeRound[] = []
  let escaped: Withdrawal | undefined
  for (let i = 0; i < (finish ? roundLimit : moves.length); i++) {
    if (!strength(offense) || (!strength(defense) && !hp)) {
      if (i < moves.length) return null
      break
    }
    if (b.retreat && i === moves.length) {
      if (!i || b.kind !== 'orbit' || player !== b.attacker && player !== b.defender) return null
      const attacking = player === b.attacker
      escaped = withdraw(player, attacking ? offense : defense)
      if (!escaped.fleet.total) return null
      if (attacking) {
        offense = deploy('orbit', player, group(0))
        break
      }
      // A stationary battery continues with its current HP and the remaining rounds.
      defense = deploy('orbit', player, group(0))
      if (!hp) break
    }
    const choice = moves[i]
    if (choice && player !== b.attacker && (player !== b.defender || !strength(defense))) return null
    const a = choice && b.attacker === player ? choice : automate(b.attacker, offense, defense, hp)
    const d = !strength(defense) ? null : choice && player === b.defender ? choice : automate(owner, defense, offense, 0)
    const attackHit = hit(b.attacker, offense, defense, a, hp, d?.skill === 'guard', hp ? stats.protection : 0)
    const defenseHit = d ? hit(owner, defense, offense, d, 0, a.skill === 'guard', 0) : null
    if (!attackHit || (d && !defenseHit)) return null
    const dealt = attackHit.damage, received = defenseHit?.damage ?? 0
    const target = offense.squads.reduce((x, y) => x.hp >= y.hp ? x : y)
    const free = target.hp - (target.id === d?.target ? received : 0)
    const support = hp && a.skill !== 'guard' ? Math.min(free, stats.damage) : 0
    if (a.target === 'fort') hp -= dealt
    offense = suffer(offense, a.skill, d?.target, received, target.id, support)
    defense = suffer(defense, d?.skill ?? 'salvo', a.target, dealt)
    rounds.push({ offense: a, defense: d, attackHit, defenseHit, dealt, received, support, supportedTarget: target.id, hp })
  }
  if (b.retreat && !escaped) return null
  const won = !!strength(offense) && !hp && !strength(defense)
  const done = won || !strength(offense) || rounds.length === roundLimit
  const remaining = formation(won ? offense : defense)
  return { offense, defense, rounds, hp, done, won, remaining, ...(escaped && { escaped }) }
}

// Simulate the pending choice on a copy. Nothing is issued or added to the journal.
export function previewSiege(b: Engagement, player: Army, choice?: SiegeOrder) {
  if (!b.siege || b.retreat) return null
  const { moves } = b.siege
  const next = choice ? { ...b, siege: { ...b.siege, moves: [...moves, choice] } } : b
  return siegeRounds(next, player, !choice)?.rounds[moves.length] ?? null
}

export function siegeResult(b: Engagement, player: Army) {
  const result = siegeRounds(b, player, true)
  if (!result) throw new Error('Ungültige Belagerung')
  return { won: result.won, remaining: result.remaining, fortHp: result.hp, ...(result.escaped && { escaped: result.escaped }) }
}
