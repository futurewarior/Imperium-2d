import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { dispatch } from '../src/sim/commands'
import { outcome } from '../src/sim/campaign'
import { landingBlocker } from '../src/sim/combat'
import { act, play, wait } from './scenario'
import { approachAsterion, scenes, defendAsterion, siegeVarkos } from './fortScenarios'

const resolve = { type: 'resolveBattle', id: 1 } as const
const close = { type: 'closeBattle', id: 1 } as const
for (const [name, create] of Object.entries(scenes)) {
  it(name + ' · offline importierbarer Spielstand aus dem Dispatcher', () => {
    const expected = create()
    const file = readFileSync('tests/fixtures/' + name + '.json', 'utf8')
    expect(file.trim()).toBe(serialize(expected))
    expect(deserialize(file, expected.build)).toEqual({ ok: true, state: expected })
    expect(expected.paused).toBe(true)
    const report = act(expected, resolve)
    expect(dispatch(report, resolve).ok).toBe(false)
    expect(deserialize(serialize(report), expected.build)).toEqual({ ok: true, state: report })
    expect(act(report, wait(60000))).toBe(report)
  })
}
it('Varkos · drei Ticks bis zum Entsatz, separate Landung ohne Zeitfortschritt', () => {
  const orbit = act(siegeVarkos(), resolve, close)
  expect(orbit.flights[0]?.remainingMs).toBe(3000)
  expect(landingBlocker(orbit, 'varkos')).toBeNull()
  expect(outcome(orbit)).toBeNull()
  const capture = act(orbit, { type: 'land', planet: 'varkos' }, { ...resolve, id: 2 })
  expect(outcome(capture)).toBe('victory')
  expect(capture.production.varkos.units).toEqual({ ship: 3, troop: 2 })
  expect(deserialize(serialize(capture), capture.build)).toEqual({ ok: true, state: capture })
  const late = act(orbit, play, wait(3000))
  expect(late.battle).toMatchObject({ kind: 'orbit', attacker: 'chaos' })
  expect(landingBlocker(late, 'varkos')).toBeTruthy()
})
it('Asterion · beschädigte Batterie hält, Reparatur erst nach fünf Ticks', () => {
  const result = act(defendAsterion(), resolve, close)
  expect(result.defenses?.sites.asterion.orbit).toEqual({ tier: 2, hp: 14 })
  const repair = act(result, { type: 'order', id: 3, planet: 'asterion', product: 'fixOrbit2' }, wait(5000))
  expect(repair.requisition).toBe(result.requisition - 15)
  expect(repair.defenses?.sites.asterion.orbit?.hp).toBe(14)
  const done = act(repair, play, wait(5000))
  expect(done.defenses?.sites.asterion.orbit?.hp).toBe(20)
})

it('Asterion · Treffer brechen nur den Ausbau der getroffenen Anlage ab', () => {
  const queue = act(approachAsterion(),
    { type: 'order', id: 3, planet: 'asterion', product: 'orbit3' },
    { type: 'order', id: 4, planet: 'asterion', product: 'ground3' })
  const hit = act(queue, wait(2000), resolve)
  expect(hit.production.asterion.queue.map(j => j.product)).toEqual(['ground3'])
  expect(hit.requisition).toBe(queue.requisition)
  expect(deserialize(serialize(hit), hit.build)).toEqual({ ok: true, state: hit })
})
