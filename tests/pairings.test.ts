import { describe, expect, it } from 'vitest'
import { chaos } from '../src/data/addons/chaos'
import { imperium } from '../src/data/addons/imperium'
import { klans } from '../src/data/addons/klans'
import { activeArmies, capitalOf, objectiveOf, register, seatOf } from '../src/data/addons/registry'
import { deserialize, serialize } from '../src/persistence/format'
import { outcome } from '../src/sim/campaign'
import { buildTicks, siteRule } from '../src/sim/charters'
import { replay } from '../src/sim/rounds'
import { initialState, type GameState } from '../src/sim/state'
import { act, play, stop, wait } from './scenario'

const build = { version: '2.4.0', commit: 'fixture' }
const close = (id: number) => ({ type: 'closeBattle', id } as const)
const resolve = (id: number) => ({ type: 'resolveBattle', id } as const)
const pairs = [
  ['imperium', 'chaos'], ['chaos', 'imperium'],
  ['pack-klans', 'imperium'], ['imperium', 'pack-klans'],
  ['pack-klans', 'chaos'], ['chaos', 'pack-klans'],
] as const

function roundtrip(state: GameState) {
  expect(deserialize(serialize(state), build)).toEqual({ ok: true, state: { ...state, paused: true } })
}

for (const [player, rival] of pairs) describe(player + ' gegen ' + rival, () => {
  const start = initialState(build, player, rival)
  const home = capitalOf(start), target = objectiveOf(start)
  const west = home === 'asterion'

  it('führt von der eigenen Werft über Nivis in zwei manuelle Gefechte', () => {
    expect(activeArmies(start)).toEqual([player, rival])
    expect(seatOf(player, start)).not.toBe(seatOf(rival, start))
    expect(start.owners[home]).toBe(player)
    expect(start.owners[target]).toBe(rival)
    expect(siteRule(start, target)).toBeNull()
    const yard = act(start, { type: 'order', id: 1, planet: home, product: 'shipyard' })
    const base = west ? act(yard, { type: 'order', id: 2, planet: home, product: 'garrison' }) : yard
    expect(act(base, wait(60000))).toBe(base)
    const ready = act(base, play, wait(15000), stop,
      { type: 'order', id: 3, planet: home, product: 'elite' }, play, wait(35000), stop,
      { type: 'order', id: 4, planet: home, product: 'cruiser' }, play, wait(10000), stop)
    const convoy = act(ready, { type: 'beginMove' }, { type: 'previewMove', to: 'nivis' },
      { type: 'setCargo', count: 2 }, { type: 'sendFleet' })
    const stage = act(convoy, play, wait(west ? 10000 : 8000), stop, { type: 'select', id: 'nivis' },
      { type: 'land', planet: 'nivis' }, resolve(1), close(1))
    const contact = act(stage, { type: 'beginMove' }, { type: 'previewMove', to: target },
      { type: 'setCargo', count: 2 }, { type: 'sendFleet' }, play, wait(10000))
    expect(contact).toMatchObject({ paused: true, ticks: 78, battle: { attacker: player, defender: rival } })
    const orbit = act(contact, { type: 'playRound', id: 2, turn: 1, order: { source: 'cruiser', target: 'ship', skill: 'guard' } })
    expect(replay(orbit.battle!, player)?.board).toMatchObject({ player, rival })
    expect(orbit.battle?.report?.winner).toBe(player)
    expect(outcome(orbit)).toBeNull()
    const land = act(orbit, close(2), { type: 'land', planet: target })
    const win = act(land, { type: 'playRound', id: 3, turn: 1, order: { source: 'elite', target: 'troop', skill: 'guard' } })
    expect(outcome(win)).toBe('victory')
    for (const state of [start, base, ready, convoy, stage, contact, orbit, land, win, act(win, close(3))]) roundtrip(state)
  })

  it('lässt den richtigen KI-Gegner die ungeschützte Hauptwelt erobern', () => {
    const contact = act(start, { type: 'beginMove' }, { type: 'previewMove', to: 'helion' },
      { type: 'setCargo', count: 1 }, { type: 'sendFleet' }, play, wait(120000))
    expect(contact.battle).toMatchObject({ planet: home, kind: 'orbit', attacker: rival, defense: 0 })
    const land = act(contact, resolve(1), close(1), play, wait(10000))
    expect(land.battle).toMatchObject({ planet: home, kind: 'ground', attacker: rival })
    const lost = act(land, resolve(2))
    expect(outcome(lost)).toBe('defeat')
    for (const state of [contact, land, lost, act(lost, close(2))]) roundtrip(state)
  })
})

it('bindet die Schuldhallen an Asterion und erkennt unzulässige Paarungen', () => {
  const start = initialState(build, klans.id, chaos.id)
  const state = act(start, { type: 'charter', planet: 'asterion', choice: 'industry', id: 1 })
  expect(siteRule(state, 'asterion')?.name).toBe('Schuldhallen')
  expect(buildTicks(state, klans.id, 'garrison')).toBe(3)
  roundtrip(state)
  expect(() => initialState(build, klans.id, klans.id)).toThrow()
  const file = JSON.parse(serialize(state))
  for (const change of [{ player: undefined }, { rival: undefined }, { rival: 'pack-missing' },
    { player: 'imperium' }, { rival: 'imperium' }, { rival: klans.id }]) {
    expect(deserialize(JSON.stringify({ ...file, state: { ...file.state, ...change } }), build).ok).toBe(false)
  }
  for (const alternate of [{ ...klans.alternate, seat: klans.seat }, { ...klans.alternate, rival: klans.rival },
    { ...klans.alternate, sites: klans.sites }, { ...klans.alternate, banner: '' }]) {
    expect(() => register([imperium, chaos, { ...klans, alternate }])).toThrow()
  }
})
