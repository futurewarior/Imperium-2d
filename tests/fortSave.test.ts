import { expect, it } from 'vitest'
import { armyIds, canPair } from '../src/data/addons/registry'
import { deserialize, serialize } from '../src/persistence/format'
import { classicState, initialState, type GameState } from '../src/sim/state'
import { setFort } from '../src/sim/defenses'
import { act, play, wait } from './scenario'

const build = { version: '2.7.0', commit: 'test270' }
const fresh = initialState(build)
const reload = (state: GameState) => deserialize(serialize(state), build)
const roundtrip = (state: GameState) => expect(reload(state)).toEqual({ ok: true, state: { ...state, paused: true } })
const resolve = (id: number) => ({ type: 'resolveBattle', id } as const)
const close = (id: number) => ({ type: 'closeBattle', id } as const)

it('v4-Altstand behält die Ausgangslage und aktiviert leere Bauplätze mit dem ersten Auftrag', () => {
  const prior = act(classicState(build), play, wait(35000))
  roundtrip(prior)
  const next = act(prior, { type: 'order', id: 1, product: 'ground1', planet: 'asterion' })
  expect(next.defenses).toMatchObject({ since: 35, prior: 1, sites: { varkos: { orbit: null, ground: null } } })
  expect(next.ticks).toBe(35)
  expect(next.production.moros).toEqual(prior.production.moros)
  roundtrip(next)
  const first = act(next, wait(6000))
  expect(first.defenses?.sites.asterion.ground).toEqual({ tier: 1, hp: 8 })
  roundtrip(first)
})
it('neutrale Anlage und manuelle Runde überstehen Neuladen und wiederholte Auswertung nicht als Doppelzug', () => {
  const contact = act(fresh, { type: 'beginMove' }, { type: 'previewMove', to: 'nivis' }, { type: 'setCargo', count: 1 },
    { type: 'sendFleet' }, play, wait(10000))
  const step = act(contact, { type: 'playSiege', id: 1, turn: 1, order: { source: 'ship', target: 'fort', skill: 'guard' } })
  const end = act(step, resolve(1))
  for (const state of [contact, step, end, act(end, close(1))]) roundtrip(state)
  const bad = { ...step.battle!, siege: { ...step.battle!.siege!, moves: Array(2).fill(step.battle!.siege!.moves[0]) } }
  expect(reload({ ...step, battle: bad }).ok).toBe(false)
  expect(reload({ ...end, defenses: step.defenses! }).ok).toBe(false)
  expect(reload({ ...step, battle: null }).ok).toBe(false)
})
it('weist erfundene LP, ungültige Zuordnungen und KI-Buchungen ab', () => {
  const d = fresh.defenses!
  for (const defenses of [{ ...d, spent: 1 }, { ...d, prior: 1 }, { ...d, since: 1 },
    setFort(d, 'moros', 'ground', { tier: 1, hp: 9 }), setFort(d, 'helion', 'orbit', { tier: 1, hp: 14 })]) {
    expect(reload({ ...fresh, defenses }).ok).toBe(false)
  }
  expect(deserialize(serialize(fresh).replace('"tier":2', '"tier":5'), build).ok).toBe(false)
})
for (const player of armyIds) for (const ai of armyIds) if (canPair(player, ai)) {
  it('v4 · ' + player + ' gegen ' + ai + ' vom Auftrag bis zum Kampagnenende', () => {
    let next = act(initialState(build, player, ai), play)
    for (let i = 0; i < 50 && !next.battle; i++) {
      next = act(next, wait(5000))
      roundtrip(next)
    }
    for (const id of [1, 2]) {
      next = act(next, resolve(id))
      roundtrip(next)
      next = act(next, close(id))
      roundtrip(next)
      if (id === 1) {
        next = act(next, play, wait(10000))
        roundtrip(next)
      }
    }
  })
}
