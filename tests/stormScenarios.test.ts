import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { outcome } from '../src/sim/campaign'
import { landingBlocker } from '../src/sim/combat'
import { quote } from '../src/sim/charters'
import { economicVictory, held, industryGoals, medals, secured } from '../src/sim/objectives'
import type { GameState } from '../src/sim/state'
import { act, play, wait } from './scenario'
import { fire, heart, salvage, stormScenes } from './stormScenarios'

function reload(s: GameState) {
  expect(deserialize(serialize(s), s.build)).toEqual({ ok: true, state: { ...s, paused: true } })
}

for (const [name, create] of Object.entries(stormScenes)) {
  it(name + ' · reproduzierbar, pausiert und mit unverändertem Fortschritt', () => {
    const s = create()
    expect(readFileSync('tests/fixtures/' + name + '.json', 'utf8').trim()).toBe(serialize(s))
    expect(s.paused).toBe(true)
    expect(outcome(s)).toBeNull()
    expect(act(s, wait(80000))).toBe(s)
    reload(s)
  })
}

for (const storms of [true, false]) for (const alternate of [false, true]) {
  const label = ' · Ereignisse ' + (storms ? 'ein' : 'aus') + (alternate ? ' · Plan B' : ' · Plan A')
  for (const create of [heart, fire]) {
    it((create === heart ? 'Varkos' : 'Asterion') + label, () => {
      const s = create(storms, !alternate)
      const planet = create === heart ? 'varkos' : 'asterion'
      expect(outcome(s)).toBeNull()
      expect(landingBlocker(s, planet)).toBeNull()
      if (create === fire) expect(secured(s, 'karth')).toBe(alternate)
      else expect(held(s,'helion')).toBeGreaterThanOrEqual(10)
      const id = s.lastBattleId + 1
      const end = act(s, { type: 'land', planet }, { type: 'resolveBattle', id }, { type: 'closeBattle', id })
      expect(outcome(end)).toBe('victory')
      expect(end.ticks).toBe(create === heart ? alternate ? 175 : 155 : alternate ? 150 : 211)
      expect(end.log.at(-1)?.kind).toBe('victory')
      expect(end.expedition?.signals.length === 0).toBe(!storms)
      reload(end)
    })
  }
  it('Wirtschaftssieg' + label, () => {
    const s = salvage(storms, !alternate)
    expect(held(s, 'industry')).toBe(16)
    expect(industryGoals(s).ready).toBe(true)
    expect(s.expedition?.receipts.length).toBe(Number(storms))
    const almost = act(s, play, wait(3999))
    expect(outcome(almost)).toBeNull()
    const victory = act(almost, wait(60000))
    expect(economicVictory(victory)).toBe(true)
    expect(victory.owners.asterion).toBe('imperium')
    expect(victory.ticks).toBe(74)
    expect(medals(victory)[0]).toBe(!alternate)
    expect(victory.paused).toBe(true)
    reload(victory)
  })
}

it('Abnahme · neue Flüge, Wartung, einmalige Prämie und Nachschubabbruch', () => {
  const flight = act(stormScenes['Aetherboee-Helion'](), { type: 'sendFleet' })
  expect(flight.flights[0]?.durationMs).toBe(9000)
  const hot = stormScenes['Schmelzsturm-Moros']()
  expect(quote(hot, 'chaos', 'walker', 'moros')).toBe(13)
  expect(quote(hot, 'chaos', 'walker', 'varkos')).toBe(11)
  const wreck = stormScenes['Wrackwelle-Nivis']()
  const pending = act(wreck, { type: 'recover', id: 'b1' }, play, wait(2999))
  reload(pending)
  const paid = act(pending, wait(1))
  expect(paid.requisition - wreck.requisition).toBe(9)
  expect(paid.expedition?.fields).toEqual([])
  reload(paid)
  const interrupted = stormScenes['Unterbrochener-Nachschub']()
  expect(interrupted.owners.helion).toBe('imperium')
  expect(secured(interrupted, 'helion')).toBe(false)
  expect(held(interrupted, 'helion')).toBe(0)
})

it('Die Haltezeit verfällt bei einem Wechsel unter die Einkommensgrenze', () => {
  const s = salvage()
  const changed = act(s, { type: 'charter', planet: 'helion', choice: 'industry', id: s.lastDebitId + 1 })
  expect(industryGoals(changed).income).toBe(17)
  expect(held(changed, 'industry')).toBe(0)
  expect(outcome(act(changed, play, wait(4000)))).toBeNull()
  reload(changed)
})

it('Zeitteilung · Wrackbergung bei 2× nach 275 ms, danach Laden vor der Auszahlung', () => {
  const s = stormScenes['Wrackwelle-Nivis']()
  const running = act(s, play, wait(275), { type: 'recover', id: 'b1' }, { type: 'speed', speed: 2 })
  const before = act(running, wait(1499))
  reload(before)
  const paid = act(before, wait(1))
  expect(paid).toEqual(act(running, wait(1500)))
  expect(paid.expedition?.receipts[0]?.paid).toBe(27275)
  reload(paid)
})
