import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { capitalOf, isArmy, rivalOf } from '../src/data/addons/registry'
import { modes, type Mode } from '../src/data/scenarios'
import { deserialize, serialize } from '../src/persistence/format'
import { outcome } from '../src/sim/campaign'
import { aiBalance } from '../src/sim/production'
import { freshGame, type GameState } from '../src/sim/state'
import reference from './reference6c5d94c.json'
import { act, play, stop, wait } from './scenario'

// Start, tick 30, imports and retreat hashes come from the offline export manifest.
// The end hashes come from replaying the passive profile in the simulation of that same HTML.
const build = { version: '2.9.0', commit: 'reconstruction' }
const hash = (data: string) => createHash('sha256').update(data).digest('hex')
const stateHash = ({ build: _build, ...s }: GameState) => hash(JSON.stringify({ ...s, speed: 1 }))

function passive(start: GameState, step: number) {
  let s = start
  while (!outcome(s) && s.ticks < 400) {
    if (s.battle) {
      const { id, report } = s.battle
      s = act(s, { type: report ? 'closeBattle' : 'resolveBattle', id })
      continue
    }
    const warning = s.expedition?.warning
    if (warning) s = act(s, { type: 'acknowledge', start: warning })
    const before = s
    s = act(s, play, wait(Math.min(step, 10 - s.ticks % 10) * 1000))
    expect(aiBalance(s)).toBeGreaterThanOrEqual(0)
    expect(s.chaosOrders - before.chaosOrders).toBeLessThanOrEqual(1)
    if (s.ticks < 80) {
      expect(s.flights.some(f => f.faction === rivalOf(s) && f.to === capitalOf(s))).toBe(false)
      expect(s.battle?.planet).not.toBe(capitalOf(s))
    }
  }
  expect(outcome(s)).toBe('defeat')
  return serialize(s)
}

describe('Referenz 6c5d94c', () => {
  it.each(reference.starts)('$mode · $player gegen $rival · Stürme $storms', entry => {
    const { mode, player, rival, storms } = entry
    if (!isArmy(player) || !isArmy(rival) || !modes.some(m => m === mode)) throw new Error('Unbekannter Start')
    const start = freshGame(build, mode as Mode, storms, player, rival)
    expect(hash(serialize(start))).toBe(entry.startSha256)
    let s = act(start, play, wait(30000))
    if (s.expedition?.warning) s = act(s, { type: 'acknowledge', start: s.expedition.warning }, play, wait(10000))
    expect(s.ticks).toBe(30)
    expect(stateHash(act(s, stop))).toBe(entry.tick30StateAtNormalizedSpeedSha256)
    const end = passive(start, 10)
    expect(hash(end)).toBe(entry.passiveEndSha256)
    expect(passive(start, 3)).toBe(end)
    expect(deserialize(end, build).ok).toBe(true)
  })

  it.each(reference.imports)('v$format · $name bleibt nach dem Laden bytegleich', entry => {
    const raw = readFileSync('tests/fixtures/' + entry.name, 'utf8')
    expect(hash(raw)).toBe(entry.original)
    const loaded = deserialize(raw, build)
    if (!loaded.ok) throw new Error(loaded.reason)
    expect(loaded.state.aiRules).toBeUndefined()
    expect(loaded.state.neutralRules).toBeUndefined()
    expect(!!loaded.state.expedition).toBe(entry.expedition)
    expect(loaded.state.expedition?.journal.length ?? 0).toBe(entry.journalEntries)
    const saved = serialize(loaded.state)
    expect(hash(saved)).toBe(entry.canonical)
    const replay = deserialize(saved, build)
    if (!replay.ok) throw new Error(replay.reason)
    expect(serialize(replay.state)).toBe(saved)
  })

  it('Nivis · sechs Speicherpunkte einschließlich Rückzug, Sammelzeit und Tick 23', () => {
    const flight = act(freshGame(build), { type: 'beginMove' }, { type: 'previewMove', to: 'nivis' },
      { type: 'setCargo', count: 1 }, { type: 'sendFleet' })
    const contact = act(flight, play, wait(10000))
    const turn = act(contact, { type: 'playSiege', id: 1, turn: 1, order: { source: 'ship', target: 'fort', skill: 'guard' } })
    const report = act(turn, { type: 'retreat', id: 1, turn: 2, to: 'asterion' })
    const regroup = act(report, { type: 'closeBattle', id: 1 }, play, wait(10000), stop)
    const home = act(regroup, play, wait(3000), stop)
    expect([flight, contact, turn, report, regroup, home].map(stateHash)).toEqual(reference.retreat)
  })
})
