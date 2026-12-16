import { canPair, defaultPlayer, isArmy, packs } from '../data/addons/registry'
import { planetIds } from '../data/atlas'
import { classIds, land } from '../data/archetypes'
import { allProductIds } from '../data/production'
import { modes, type Mode } from '../data/scenarios'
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
    case 'setCargo': return fields('count') && nat(c.count)
    case 'setLoad': return fields('unit', 'count') && one(land, c.unit) && nat(c.count)
    case 'land': return fields('planet') && one(planetIds, c.planet)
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

function reach(state: GameState, at: number): GameState | null {
  const delta = at - simTime(state)
  if (delta < 0) return null
  if (!delta) return state
  const resumed = runPlayerCommand(state, { type: 'pause', paused: false })
  if (!resumed.ok) return null
  const result = runPlayerCommand(resumed.state, { type: 'advance', elapsedMs: delta })
  return result.ok && simTime(result.state) === at ? result.state : null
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
  let s = startGame(build, e.mode as Mode, e.storms, side, rival)
  for (const entry of journal) {
    if (entry.at > at) return null
    const before = reach(s, entry.at)
    if (!before) return null
    const result = runPlayerCommand(before, entry.command)
    if (!result.ok) return null
    s = result.state
  }
  const done = reach(s, at)
  if (!done?.expedition || (!v.paused && (done.battle || done.expedition.warning || outcome(done)))) return null
  const { build: _build, ...snapshot } = done
  const expected: Omit<GameState, "build"> = { ...snapshot, paused: v.paused, speed: v.speed, expedition: { ...done.expedition, journal } }
  if (!same(expected, v)) return null
  return { ...expected, paused: true, build }
}
