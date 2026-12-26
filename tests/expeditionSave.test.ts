import { expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { modes } from '../src/data/scenarios'
import { deserialize, serialize } from '../src/persistence/format'
import { startGame, type GameState } from '../src/sim/state'
import { act, play, wait } from './scenario'

const build = { version: '2.8.0', commit: 'test' }
const check = (s: GameState) => expect(deserialize(serialize(s), build)).toEqual({ ok: true, state: { ...s, paused: true } })
it('Alle archivierten v1–v4-Spielstände bleiben lesbar', () => {
  for (const name of readdirSync('tests/fixtures').filter(f => f.endsWith('.json'))) {
    expect(deserialize(readFileSync('tests/fixtures/' + name, 'utf8'), build).ok, name).toBe(true)
  }
})
for (const mode of modes) for (const storms of [true, false]) {
  it(mode + ' · Wiederherstellung, KI und Ereignisse · ' + storms, () => {
    let s = act(startGame(build, mode, storms), { type: 'speed', speed: 2 })
    for (let i = 0; i < 32; i++) {
      check(s)
      if (s.battle) {
        const { id, report } = s.battle
        s = act(s, { type: report ? 'closeBattle' : 'resolveBattle', id })
      } else if (s.expedition?.warning) s = act(s, { type: 'acknowledge', start: s.expedition.warning })
      else if (s.log.at(-1)?.kind === 'defeat') break
      else s = act(s, play, wait(7341))
    }
  })
}
it('Abflug, Umschalten, neue Buchung, gefälschte Dauer und unzulässige KI-Befehle', () => {
  const s = act(startGame(build, 'heart'), play, wait(20000), { type: 'acknowledge', start: 30 }, play, wait(10111),
    { type: 'beginMove' }, { type: 'previewMove', to: 'helion' }, { type: 'sendFleet' },
    { type: 'order', id: 1, product: 'ship', planet: 'karth' })
  check(s)
  const data = serialize(s)
  for (const [a,b] of [['"durationMs":9000','"durationMs":8000'],['"at":30,"ticks":6','"at":30,"ticks":4'],
    ['"type":"sendFleet"', '"type":"sendFleet","ai":true'],['"receipts":[]','"receipts":[{}]']] as const) {
    expect(data).toContain(a)
    expect(deserialize(data.replace(a,b), build).ok).toBe(false)
  }
})

// Generated on the unmodified 002bffc with automatic combat and a flight to Helion.
// The third part of each filename is the maximum advance in ticks between decisions.
for (const mode of ['fire', 'salvage'] as const) {
  it.each([[120, 1, 4, 206], [150, 1, 5, 236], [150, 150, 4, 244]] as const)(
    mode + ' · 002bffc bei Tick %i mit Schritten von %i Ticks', (tick, step, orders, spent) => {
      const data = readFileSync('tests/aiTiming/' + mode + '-' + tick + '-' + step + '.json', 'utf8').trim()
      const loaded = deserialize(data, build)
      if (!loaded.ok) throw new Error(loaded.reason)
      const s = loaded.state
      expect(s.paused).toBe(true)
      expect(s.chaosOrders).toBe(orders)
      expect(s.defenses?.spent).toBe(spent)
      expect(serialize(s)).toBe(data.replace('"paused":false', '"paused":true'))
      expect(deserialize(serialize({ ...s, requisition: s.requisition + 1 }), build).ok).toBe(false)
      expect(deserialize(serialize({ ...s, chaosOrders: s.chaosOrders + 1 }), build).ok).toBe(false)
      const selected = act(s, { type: 'select', id: 'moros' })
      check(selected)
      const next = act(selected, play, wait(12501))
      check(next)
      expect(act(selected, play, wait(7999), wait(4502))).toEqual(next)
      const cadence = step === 150 ? 'batch' : tick === 120 ? 'interval' : undefined
      expect(next.expedition?.priorAiTiming).toEqual(cadence && { cadence, untilMs: tick * 1000 })
    })
}

it('prüft beim erneuten Laden auch den historischen Teil, den Übergang und alle neuen Käufe', () => {
  const loaded = deserialize(readFileSync('tests/aiTiming/fire-150-150.json', 'utf8'), build)
  if (!loaded.ok) throw new Error(loaded.reason)
  const s = act(loaded.state, play, wait(12501))
  check(s)
  const save = JSON.parse(serialize(s)) as { state: { expedition: { priorAiTiming: unknown } } }
  for (const priorAiTiming of [
    null, { cadence: 'unknown', untilMs: 150000 }, { cadence: 'batch', untilMs: 150000, extra: true },
    { cadence: 'batch', untilMs: 19999 }, { cadence: 'batch', untilMs: 162501 },
    { cadence: 'batch', untilMs: 170000 }, { cadence: 'batch', untilMs: 150000.5 },
    { cadence: 'interval', untilMs: 150000 }, { cadence: 'batch', untilMs: 60000 },
  ]) {
    save.state.expedition.priorAiTiming = priorAiTiming
    expect(deserialize(JSON.stringify(save), build).ok).toBe(false)
  }
  expect(deserialize(serialize({ ...s, chaosOrders: s.chaosOrders + 1 }), build).ok).toBe(false)
  expect(deserialize(serialize({ ...s, defenses: { ...s.defenses!, spent: 243 } }), build).ok).toBe(false)
  const journal = s.expedition!.journal.slice(1)
  expect(deserialize(serialize({ ...s, expedition: { ...s.expedition!, journal } }), build).ok).toBe(false)
})
