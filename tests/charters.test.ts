import { describe, expect, it } from 'vitest'
import { armyIds, objectiveOf, packs } from '../src/data/addons/registry'
import { planetIds } from '../src/data/sector'
import { charterCost, minBuildTicks } from '../src/data/charters'
import { productFor, productIds } from '../src/data/production'
import { deserialize, serialize } from '../src/persistence/format'
import { buildTicks, currentCharter, dailyIncome } from '../src/sim/charters'
import { dispatch, type Command } from '../src/sim/commands'
import { initialState, type GameState } from '../src/sim/state'
import example from './fixtures/paket-c.json' with { type: 'json' }
import { act, helionEconomy, morosContact, play, stop, wait } from './scenario'

const ready = helionEconomy()
const start = initialState(ready.build)
const ring = { type: 'charter', id: 3, choice: 'industry', planet: 'helion' } as const
const docks = { ...ring, planet: 'karth', id: 4 } as const
const tax = { ...ring, choice: 'tithe' } as const
const order = { type: 'order', planet: 'asterion', id: 5, product: 'ship' } as const
function rejected(state: GameState, command: Command) {
  const result = dispatch(state, command)
  expect(result.ok).toBe(false)
  expect(result.state).toBe(state)
}
function reload(state: GameState) {
  expect(deserialize(serialize(state), ready.build)).toEqual({ ok: true, state: { ...state, paused: true } })
}

describe('Wirtschaft des Vespera-Subsektors', () => {
  it('reproduziert die pausierte Abnahme auf Helion über normale Befehle', () => {
    expect(JSON.parse(serialize(ready))).toEqual(example)
    expect(ready).toMatchObject({ selected: 'helion', paused: true, ticks: 40, requisition: 70 })
    expect(ready.production.asterion.buildings).toEqual(['shipyard', 'garrison'])
    expect(ready.charters).toBeUndefined()
    expect(dailyIncome(ready)).toBe(10)
    reload(ready)
  })

  it('zieht einmal ab, sperrt doppelte Befehle und friert Wechsel, Bau und Einkommen ein', () => {
    const next = act(ready, ring)
    expect(next.requisition).toBe(70 - charterCost)
    expect(act(next, wait(90000))).toBe(next)
    rejected(next, ring)
    rejected(next, { ...ring, id: 4 })
    rejected(next, { ...tax, id: 4 })
    rejected(next, { ...order, id: 3 })
    rejected(next, { ...docks, planet: 'lyra' })
    rejected({ ...next, requisition: 9 }, docks)
    expect(currentCharter(next, 'helion')?.choice).toBe('industry')
    reload(next)
  })

  it('zahlt erst am Tageswechsel, auch nach einem Wechsel, und schützt das Importbudget', () => {
    const before = act(ready, tax, play, wait(9999))
    expect(dailyIncome(before)).toBe(16)
    expect(before.requisition).toBe(60)
    rejected(before, { ...ring, id: 4 })
    const after = act(before, wait(1), stop, { ...ring, id: 4 })
    expect(after.requisition).toBe(66)
    expect(dailyIncome(after)).toBe(10)
    reload(after)
    const rich = act(start, { ...tax, planet: 'asterion', id: 1 }, play, wait(50000))
    expect(rich.requisition).toBe(155)
    reload(rich)
    expect(deserialize(serialize({ ...rich, requisition: 156 }), ready.build).ok).toBe(false)
  })

  it('kombiniert Ringwache und Glutdocks sektorweit nur bei neuen Aufträgen', () => {
    const old = act(ready, { ...order, id: 3 }, { ...ring, id: 4 }, { ...docks, id: 5 })
    expect(buildTicks(old, 'imperium', 'ship', 3)).toBe(6)
    expect(buildTicks(old, 'imperium', 'ship')).toBe(2)
    expect(buildTicks(old, 'imperium', 'cruiser')).toBe(7)
    expect(buildTicks(old, 'chaos', 'ship')).toBe(6)
    expect(dailyIncome(old)).toBe(10)
    const inProgress = act(old, play, wait(5000))
    expect(inProgress.production.asterion.queue[0]?.elapsedTicks).toBe(5)
    reload(inProgress)
    const fast = act(ready, ring, docks, order)
    expect(fast.requisition).toBe(20)
    const almost = act(fast, play, wait(1999))
    expect(almost.production.asterion.units.ship).toBe(1)
    expect(act(almost, wait(1)).production.asterion.units.ship).toBe(2)
    reload(almost)
  })

  it('bewahrt die vereinbarte Dauer auch hinter einem anderen Auftrag und nach einem Wechsel', () => {
    const queued = act(start, { ...docks, id: 1 }, { ...order, id: 2, product: 'cruiser', planet: 'karth' },
      { ...order, id: 3, planet: 'karth' }, play, wait(10000), { ...tax, id: 4, planet: 'karth' })
    expect(queued.production.karth.queue[0]?.elapsedTicks).toBe(3)
    expect(buildTicks(queued, 'imperium', 'ship')).toBe(6)
    expect(act(queued, wait(1000)).production.karth.units.ship).toBe(3)
    reload(queued)
  })

  it('trennt Boden, Orbit, Verlegevorschau und Gefechte', () => {
    const orbit = act(start, { type: 'beginMove' }, { type: 'previewMove', to: 'helion' },
      { type: 'setCargo', count: 1 }, { type: 'sendFleet' }, play, wait(8000), stop)
    rejected(orbit, ring)
    rejected(act(ready, { type: 'beginMove' }), tax)
    rejected(morosContact(), { ...docks, id: 50 })
    rejected(ready, { ...tax, planet: 'varkos' })
    rejected(ready, { ...tax, choice: 'bogus' } as unknown as Command)
  })

  for (const player of armyIds) {
    const session = initialState(ready.build, player)
    it.each(planetIds.filter(id => id !== objectiveOf(session)))(player + ' · Doktrin und Zehnt auf %s', planet => {
      const owned = { ...session, owners: { ...session.owners, [planet]: player } }
      const next = act(owned, { ...ring, planet })
      const rule = packs[player].sites[planet]!
      for (const id of productIds) {
        const benefit = rule.products.includes(id) ? rule.reduction : 0
        expect(buildTicks(next, player, id)).toBe(Math.max(minBuildTicks, productFor(player, id).ticks - benefit))
      }
      expect(dailyIncome(act(owned, { ...tax, planet }))).toBe(10 + rule.tithe)
    })
  }

  it('bleibt bei geteilter Zeit, 2× und gespeichertem Kontakt deterministisch', () => {
    const state = act(ready, tax, docks, order, { type: 'speed', speed: 2 }, play)
    const complete = act(state, wait(35000))
    expect(complete).toEqual(act(state, ...Array.from({ length: 350 }, () => wait(100))))
    expect(complete.battle?.kind).toBe('orbit')
    reload(complete)
  })

  it('weist fremde, manipulierte, rückdatierte und doppelt belegte Buchungen zurück', () => {
    const state = act(ready, ring, docks, order)
    const first = state.charters![0]!
    for (const patch of [{ tick: 41 }, { tick: 39 }, { id: 3 }, { id: 5 }, { id: 7 }, { planet: 'varkos' },
      { planet: 'moros' }, { planet: 'helion' }, { choice: null }, { income: 100 }]) {
      const charters = [first, { ...state.charters![1], ...patch }]
      expect(deserialize(JSON.stringify({ format: 'imperium-2d', version: 4, state: {
        ...JSON.parse(serialize(state)).state, charters,
      } }), ready.build).ok).toBe(false)
    }
    const badJob = { ...state.production.asterion.queue[0]!, elapsedTicks: 2 }
    const site = { ...state.production.asterion, queue: [badJob] }
    expect(deserialize(serialize({ ...state, production: { ...state.production, asterion: site } }), ready.build).ok).toBe(false)
  })
})
