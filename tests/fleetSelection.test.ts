import { expect, it } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { dispatch } from '../src/sim/commands'
import { batch, group } from '../src/sim/formations'
import { planFleet, planLoad } from '../src/sim/movement'
import { aboardAt, fleetAt, groundAt } from '../src/sim/orbit'
import { freshGame, type GameState } from '../src/sim/state'
import { act, play, stop, trainingState, wait } from './scenario'

const build = { version: '2.9.0', commit: 'test' }
const begin = { type: 'beginMove' } as const
const send = { type: 'sendFleet' } as const
const reduce = { type: 'setShips', unit: 'cruiser', count: 0 } as const
const check = (s: GameState) => expect(deserialize(serialize(s), s.build)).toEqual({ ok: true, state: s })

it('Teilflotte und Klassenladung bleiben getrennt, auch bei Zielwechsel, Abbruch und Import', () => {
  const start = trainingState()
  const fleet = fleetAt(start, 'asterion')
  const s = act(start, begin, reduce)
  const part = group(2, { medium: 0, heavy: 1 })
  expect(planFleet(s.plan!)).toEqual(part)
  check(s)
  const loaded = act(s, { type: 'previewMove', to: 'silex' }, { type: 'setLoad', unit: 'elite', count: 1 },
    { type: 'setShips', count: 3 })
  expect(planFleet(loaded.plan!)).toEqual(fleet)
  expect(planLoad(loaded.plan!)).toEqual(batch('elite', 1))
  const ready = act(loaded, reduce)
  expect(ready.plan?.to).toBe('silex')
  expect(planFleet(ready.plan!)).toEqual(part)
  expect(planLoad(ready.plan!)).toEqual(batch('elite', 1))
  check(ready)
  const reset = act(ready, { type: 'changeDestination' })
  expect(planFleet(reset.plan!)).toEqual(part)
  expect(planLoad(reset.plan!)).toEqual(group(0))
  expect(act(reset, { type: 'cancelMove' })).toEqual(start)
  const sent = act(ready, send)
  expect(fleetAt(sent, 'asterion')).toEqual(batch('cruiser', 1))
  expect(groundAt(sent, 'asterion').total).toBe(groundAt(start, 'asterion').total - 1)
  check(sent)
  const arrived = act(sent, play, wait(7000), stop)
  expect(fleetAt(arrived, 'silex')).toEqual(part)
  expect(aboardAt(arrived, 'silex')).toEqual(batch('elite', 1))
  const next = act(arrived, { type: 'select', id: 'silex' }, begin, { type: 'previewMove', to: 'moros' },
    { type: 'setShips', count: 1 }, send)
  expect(fleetAt(next, 'silex')).toEqual(batch('ship', 1))
  expect(aboardAt(next, 'silex')).toEqual(group(0))
  expect(next.flights.at(-1)).toMatchObject({ ships: 1, troops: 1, manifest: {
    fleet: { medium: 0, heavy: 1 }, troops: { medium: 1, heavy: 0 },
  } })
  check(next)
})

it('Keine leere Flotte, Überbuchung, ungültige Stückzahl oder Flottenänderung ohne Plan', () => {
  const start = trainingState()
  expect(dispatch(start, reduce).ok).toBe(false)
  const single = act(start, begin, { type: 'setShips', count: 1 })
  for (const count of [0, -1, 0.5, 4, Infinity, NaN]) {
    expect(dispatch(single, { type: 'setShips', count })).toMatchObject({ ok: false, state: single })
  }
  expect(dispatch(single, { type: 'setShips', unit: 'ship', count: 2 }).ok).toBe(false)
  expect(dispatch(single, { type: 'setShips', unit: 'battleship', count: 0 }).ok).toBe(false)
  expect(dispatch(single, { type: 'setShips', unit: 'ship', count: 1 }).ok).toBe(true)
})

it('Neue Schiffe bleiben bis zur erneuten Auswahl zurück', () => {
  const plan = act(freshGame(build), { type: 'order', id: 1, planet: 'asterion', product: 'shipyard' },
    play, wait(8000), { type: 'order', id: 2, planet: 'asterion', product: 'ship' },
    begin, { type: 'previewMove', to: 'helion' }, wait(8000), stop)
  expect(fleetAt(plan, 'asterion').total).toBe(2)
  expect(plan.plan?.ships).toBe(1)
  expect(fleetAt(act(plan, send), 'asterion').total).toBe(1)
  expect(fleetAt(act(plan, { type: 'setShips', count: 2 }, send), 'asterion').total).toBe(0)
})

it('Expedition rekonstruiert Klassenwahl, Alle und Abflug und verwirft verfälschte Befehle', () => {
  const choose = { type: 'setShips', unit: 'ship', count: 1 } as const
  const ready = act(freshGame(build, 'free', true), { type: 'select', id: 'karth' },
    begin, { type: 'previewMove', to: 'asterion' }, send, play, wait(6000), stop,
    { type: 'select', id: 'asterion' }, begin, choose, { type: 'setShips', count: 2 },
    { type: 'previewMove', to: 'helion' }, { type: 'setCargo', count: 1 }, choose)
  expect(ready.plan?.ships).toBe(1)
  check(ready)
  const sent = act(ready, send, play, wait(2000), stop)
  check(sent)
  const data = serialize(sent)
  for (const command of [{ ...choose, unit: 'troop' }, { ...choose, count: 0 },
    { ...choose, count: 3 }, { ...choose, count: 0.5 }, { ...choose, ai: true }]) {
    const changed = data.replace(JSON.stringify(choose), JSON.stringify(command))
    expect(changed).not.toBe(data)
    expect(deserialize(changed, build).ok).toBe(false)
  }
})
