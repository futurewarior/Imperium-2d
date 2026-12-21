import { routeBetween, type PlanetId } from '../data/atlas'
import { classes, classStats, rankOf, type ClassId, type Theatre } from '../data/classes'
import { DAILY_INCOME } from '../data/economy'
import { productFor } from '../data/production'
import { knownWeather, type AiView } from './aiView'
import { quote } from './charters'
import { TICKS_PER_DAY } from './clock'
import { assessment, forces } from './combat'
import { batch, join, quantity, type Formation } from './formations'
import { travelDuring } from './intel'

export const decisionInterval = 10
export const decisionAt = (tick: number) => Math.ceil(tick / decisionInterval) * decisionInterval

export interface Need {
  from: PlanetId
  target: PlanetId
  via?: readonly PlanetId[]
  kind: Theatre
  force: Formation
  deadline?: number
  allowSaving?: boolean
}

function arrival(view: AiView, need: Need, tick: number) {
  let at = need.from
  if (at === need.target) return tick
  if (need.kind === 'ground' && !view.sites[at].fleet.total) return Infinity
  for (const next of [...need.via ?? [], need.target]) {
    const route = routeBetween(at, next)
    if (!route) return Infinity
    const departure = decisionAt(tick)
    tick = departure + travelDuring(knownWeather(view, departure), route)
    at = next
  }
  return need.kind === 'ground' ? decisionAt(tick) : tick
}

export function forecastBattle(view: AiView, kind: Theatre, id: PlanetId, force: Formation) {
  const { owner, enemy, forts } = view.sites[id]
  if (!force.total || !enemy) return null
  const fort = owner === view.side ? null : forts[kind]
  const defender = kind === 'ground' || fort ? owner : view.foe
  const opposition = kind === 'ground' ? enemy.ground : enemy.fleet
  if (defender === 'neutral' && opposition.total) return null
  return assessment({ kind, attacker: view.side, defender, ...forces(force, opposition),
    ...(fort && { siege: { fort, moves: [] } }) }, view.side)
}

interface Candidate {
  product: ClassId
  cost: number
  ticks: number
  wait: number
  arrival: number
  won: boolean
  turningCounter: boolean
  losses: number
  remainingEnemy: number
  remainingFort: number
}

function compare(a: Candidate, b: Candidate) {
  return Number(b.won) - Number(a.won) || Number(b.turningCounter) - Number(a.turningCounter)
    || a.losses - b.losses || a.remainingEnemy - b.remainingEnemy || a.remainingFort - b.remainingFort
    || a.arrival - b.arrival || a.ticks - b.ticks || a.cost - b.cost || rankOf[a.product] - rankOf[b.product]
}

export function purchase(view: AiView, need: Need) {
  const { from, target, kind, force, deadline = Infinity } = need
  const site = view.sites[from]
  if (site.owner !== view.side || site.queue?.length || view.inBattle) return null
  const enemy = view.sites[target].enemy
  const opposition = kind === 'orbit' ? enemy?.fleet : enemy?.ground
  const alreadyWon = forecastBattle(view, kind, target, force)?.won
  const choices: Candidate[] = []
  for (const product of classes[kind]) {
    const { cost, requires } = productFor(view.side, product)
    if (!requires || !site.buildings.includes(requires) || !enemy && rankOf[product] !== 0) continue
    const wait = Math.ceil(Math.max(0, cost - view.balance) / DAILY_INCOME) * TICKS_PER_DAY
    if (wait && !need.allowSaving) continue
    const ticks = quote({ active: knownWeather(view, view.ticks + wait) }, view.side, product, from)
    const eta = arrival(view, need, view.ticks + wait + ticks)
    if (!Number.isFinite(eta) || eta > deadline) continue
    const combined = join(force, batch(product, 1))
    const result = forecastBattle(view, kind, target, combined)
    const counter = opposition && quantity(opposition, classStats(product).strong) > quantity(force, product)
    const won = !!result?.won
    choices.push({ product, cost, ticks, wait, arrival: eta, won, turningCounter: !!counter && !alreadyWon && won,
      losses: combined.total - (won ? result.remaining.total : 0), remainingEnemy: won ? 0 : result?.remaining.total ?? 0,
      remainingFort: result && 'fortHp' in result && typeof result.fortHp === 'number' ? result.fortHp : 0 })
  }
  const ready = choices.filter(c => !c.wait).sort(compare)[0]
  if (ready?.won) return ready
  // Save only when doing so changes the outcome.
  return choices.filter(c => c.wait && c.won && !alreadyWon).sort(compare)[0] ?? ready ?? null
}
