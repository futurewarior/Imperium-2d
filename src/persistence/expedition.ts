import { canPair, defaultPlayer, isArmy, packs } from '../data/addons/registry'
import { planetIds } from '../data/atlas'
import { classIds, land, naval } from '../data/archetypes'
import { allProductIds } from '../data/production'
import { modes, type Mode } from '../data/scenarios'
import { decisionInterval, nextDecisionMs } from '../sim/ai'
import { outcome } from '../sim/campaign'
import { TICK_MS } from '../sim/clock'
import { runPlayerCommand, type JournalEntry } from '../sim/commands'
import { simTime } from '../sim/objectives'
import { startGame, type BuildInfo, type GameState } from '../sim/state'
import { skills } from '../sim/volley'
import { record } from './schema'

const nat = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
const one = (items: readonly string[], id: unknown) => typeof id === 'string' && items.includes(id)
const exact = (obj: Record<string, unknown>, ...keys: string[]) =>
  keys.length === Object.keys(obj).length && keys.every(k => Object.hasOwn(obj, k))

function validEntry(value: unknown): value is JournalEntry {
  if (!record(value) || !exact(value, 'at', 'command') || !nat(value.at) || !record(value.command)) return false
  const c = value.command
  const fields = (...names: string[]) => exact(c, 'type', ...names)
  const id = nat(c.id) && c.id > 0
  switch (c.type) {
    case 'select': return fields('id') && one(planetIds, c.id)
    case 'beginMove': case 'cancelMove': case 'sendFleet': case 'changeDestination': return fields()
    case 'previewMove': return fields('to') && one(planetIds, c.to)
    case 'previewSupport': return fields('from', 'to') && one(planetIds, c.to) && one(planetIds, c.from)
    case 'setShips': return nat(c.count) && (fields('count') || fields('unit', 'count') && one(naval, c.unit))
    case 'setCargo': return fields('count') && nat(c.count)
    case 'setLoad': return fields('unit', 'count') && one(land, c.unit) && nat(c.count)
    case 'land': return fields('planet') && one(planetIds, c.planet)
    case 'retreat': return fields('id', 'turn', 'to') && id && nat(c.turn) && c.turn >= 2 && one(planetIds, c.to)
    case 'resolveBattle': case 'closeBattle': case 'debit': return fields('id') && id
    case 'acknowledge': return fields('start') && nat(c.start)
    case 'recover': return fields('id') && typeof c.id === 'string' && /^[bd][0-9]+$/.test(c.id)
    case 'order': return fields('planet', 'product', 'id') && id && one(planetIds, c.planet) && one(allProductIds, c.product)
    case 'charter': return fields('planet', 'choice', 'id') && id && one(planetIds, c.planet) && one(['industry', 'tithe'], c.choice)
    case 'playSiege': case 'playRound': {
      const o = c.order
      return fields('id', 'turn', 'order') && id && nat(c.turn) && record(o) && exact(o, 'source', 'target', 'skill')
        && one(classIds, o.source) && (one(classIds, o.target) || c.type === 'playSiege' && o.target === 'fort') && one(skills, o.skill)
    }
    default: return false
  }
}

// Walk only the bounded structure produced by the engine. JSON key order is irrelevant.
function same(expected: unknown, got: unknown): boolean {
  if (expected === got) return true
  if (Array.isArray(expected)) return Array.isArray(got) && got.length === expected.length
    && expected.every((item, index) => same(item, got[index]))
  return record(expected) && record(got) && exact(got, ...Object.keys(expected))
    && Object.keys(expected).every(key => same(expected[key], got[key]))
}

function reach(state: GameState, at: number, split: boolean): GameState | null {
  let now = simTime(state)
  if (at < now) return null
  if (at === now) return state
  const resumed = runPlayerCommand(state, { type: 'pause', paused: false })
  if (!resumed.ok) return null
  let current = resumed.state
  while (now < at) {
    // When the AI is idle, preserve the engine's fast path for long intervals.
    const period = decisionInterval * TICK_MS
    const elapsedMs = split && Number.isFinite(nextDecisionMs(current))
      ? Math.min(at - now, period - now % period) : at - now
    const result = runPlayerCommand(current, { type: 'advance', elapsedMs })
    if (!result.ok || simTime(result.state) !== now + elapsedMs) return null
    current = result.state
    now += elapsedMs
  }
  return current
}

// Extended v4 saves are checked by replay, rather than weakening the legacy
// validation of travel times, ownership, budgets, siege results or job prices.
export function replaySave(v: Record<string, unknown>, build: BuildInfo): GameState | null {
  const e = v.expedition
  if (!record(e) || !one(modes, e.mode) || typeof e.storms !== 'boolean'
    || (e.mode === 'free' && !e.storms) || !Array.isArray(e.journal) || !e.journal.every(validEntry)
    || !nat(v.ticks) || !nat(v.remainderMs) || v.remainderMs >= TICK_MS
    || typeof v.paused !== 'boolean' || (v.speed !== 1 && v.speed !== 2)) return null
  const at = v.ticks * TICK_MS + v.remainderMs
  if (!nat(at)) return null
  const side = v.player === undefined ? defaultPlayer : v.player
  if (!isArmy(side)) return null
  const rival = v.rival === undefined ? packs[side].rival : v.rival
  if (!isArmy(rival) || !canPair(side, rival)) return null
  const journal: JournalEntry[] = e.journal
  if (v.aiRules !== undefined && v.aiRules !== 2 || v.neutralRules !== undefined && v.neutralRules !== 1) return null
  const start = startGame(build, e.mode as Mode, e.storms, side, rival, v.aiRules, v.neutralRules)
  const { paused, speed } = v
  function replay(split: boolean): GameState | null {
    let s = start
    for (const entry of journal) {
      if (entry.at > at) return null
      const before = reach(s, entry.at, split)
      if (!before) return null
      const result = runPlayerCommand(before, entry.command)
      if (!result.ok) return null
      s = result.state
    }
    const done = reach(s, at, split)
    if (!done?.expedition || (!paused && (done.battle || done.expedition.warning || outcome(done)))) return null
    const { build: _build, ...snapshot } = done
    const expected: Omit<GameState, 'build'> = { ...snapshot, paused, speed, expedition: { ...done.expedition, journal } }
    return same(expected, v) ? { ...expected, paused: true, build } : null
  }
  // 6c5d94c can reconsider a purchase after income in a live tab, but skip that opportunity
  // during a single long catch-up. Retry only these new games, requiring the entire state to match.
  const original = replay(false)
  if (original || e.storms || v.aiRules !== 2 || v.neutralRules !== 1) return original
  return replay(true)
}
