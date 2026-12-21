import { expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { modes } from '../src/data/scenarios'
import { deserialize, serialize } from '../src/persistence/format'
import { freshGame, startGame, type GameState } from '../src/sim/state'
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

it.each(['fire', 'salvage'] as const)('%s ohne Stürme · beide Zeitverläufe aus 6c5d94c bleiben rekonstruierbar', mode => {
  const opening = act(freshGame(build, mode, false), { type: 'beginMove' },
    { type: 'previewMove', to: 'helion' }, { type: 'sendFleet' })
  for (const ticks of [150, 10, 1]) {
    let s = opening
    while (s.ticks < 150) {
      if (s.battle) {
        const { report, id } = s.battle
        s = act(s, { type: report ? 'closeBattle' : 'resolveBattle', id })
      } else {
        const before = s.ticks
        s = act(s, play, wait(Math.min(150 - before, ticks - before % ticks) * 1000))
        expect(s.ticks).toBeGreaterThan(before)
      }
    }
    expect(s.chaosOrders).toBe(ticks === 150 ? 4 : 5)
    check(s)
    expect(deserialize(serialize({ ...s, requisition: s.requisition + 1 }), build).ok).toBe(false)
    expect(deserialize(serialize({ ...s, chaosOrders: s.chaosOrders + 1 }), build).ok).toBe(false)
  }
})
