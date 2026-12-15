import { describe, expect, it } from 'vitest'
import { productIds, starting, type ProductId } from '../src/data/production'
import { home, type PlanetId } from '../src/data/sector'
import { dispatch, type Command } from '../src/sim/commands'
import { occupiedSlots, orderBlocker } from '../src/sim/production'
import { initialState, type GameState } from '../src/sim/state'

const start = () => initialState({ version: '0.3.0', commit: 'a77e1f2' })
const order = (id: number, product: ProductId, planet: PlanetId = home) =>
  ({ type: 'order', id, product, planet } as const)
const run = { type: 'pause', paused: false } as const
const wait = (elapsedMs: number) => ({ type: 'advance', elapsedMs } as const)

function apply(state: GameState, ...commands: Command[]): GameState {
  return commands.reduce((previous, command) => {
    const result = dispatch(previous, command)
    if (!result.ok) throw new Error(result.reason)
    return result.state
  }, state)
}

function blocked(state: GameState, command: Command, reason: string): void {
  const snapshot = structuredClone(state)
  const result = dispatch(state, command)
  if (result.ok) throw new Error('Befehl unerwartet angenommen')
  expect(result.state).toBe(state)
  expect(state).toEqual(snapshot)
  expect(result.reason).toContain(reason)
  if (command.type === 'order' && !reason.includes('Buchungsnummer')) {
    expect(result.reason).toBe(orderBlocker(state, command.planet, command.product))
  }
}

describe('Bauplätze und Voraussetzungen', () => {
  it('initialisiert die acht Standorte mit separaten Beständen und leeren Warteschlangen', () => {
    expect(productIds).toEqual(['shipyard', 'garrison', 'ship', 'troop', 'cruiser', 'battleship', 'elite', 'walker'])
    expect(start().production).toEqual({
      asterion: { buildings: [], units: { ship: 1, troop: 1 }, queue: [] },
      varkos: { buildings: ['garrison'], units: { ship: 1, troop: 1 }, queue: [] },
      helion: { buildings: [], units: { ship: 0, troop: 0 }, queue: [] },
      nivis: { buildings: [], units: { ship: 0, troop: 0 }, queue: [] },
      karth: { buildings: ['shipyard'], units: { ship: 1, troop: 1 }, queue: [] },
      lyra: { buildings: [], units: { ship: 0, troop: 0 }, queue: [] },
      silex: { buildings: [], units: { ship: 0, troop: 0 }, queue: [] },
      moros: { buildings: ['garrison'], units: { ship: 1, troop: 1 }, queue: [] },
    })
    expect([starting.asterion.slots, starting.varkos.slots, starting.helion.slots, starting.nivis.slots])
      .toEqual([2, 2, 1, 2])
  })

  it('prüft Kontrolle, Produkt, Planet und Buchungsnummer vor der Abbuchung', () => {
    const state = start()
    for (const planet of ['helion', 'nivis', 'varkos'] as const) {
      for (const product of productIds) blocked(state, order(1, product, planet), 'imperiale Kontrolle')
    }
    blocked(state, order(1, 'shipyard', '__proto__' as PlanetId), 'Unbekannter Planet')
    blocked(state, order(1, 'constructor' as ProductId), 'Unbekannter Auftrag')
    for (const id of [0, -1, 1.1, NaN, Number.MAX_SAFE_INTEGER + 1]) {
      blocked(state, order(id, 'shipyard'), 'Buchungsnummer')
    }
  })

  it('reserviert beim Bestellen und verhindert doppelte sowie überzählige Gebäude', () => {
    const first = apply(start(), order(1, 'shipyard'))
    expect(occupiedSlots(first.production[home])).toBe(1)
    blocked(first, order(2, 'shipyard'), 'bereits beauftragt')
    const reserved = apply(first, order(2, 'garrison'))
    expect(occupiedSlots(reserved.production[home])).toBe(2)
    blocked(reserved, order(3, 'garrison'), 'Kein freier Bauplatz')
    const done = apply(first, run, wait(8000))
    blocked(done, order(2, 'shipyard'), 'bereits vorhanden')
    const full = apply(done, order(2, 'garrison'))
    expect(occupiedSlots(full.production[home])).toBe(2)
    blocked(full, order(3, 'shipyard'), 'Kein freier Bauplatz')
    expect(orderBlocker(full, home, 'ship')).toBeNull()
    blocked(full, order(3, 'troop'), 'Garnison erforderlich')
  })

  it('akzeptiert erst eine fertiggestellte Werft und meldet den genauen Fehlbetrag', () => {
    const before = apply(start(), order(1, 'shipyard'), run, wait(7999))
    blocked(before, order(2, 'ship'), 'Werft erforderlich')
    const balance = apply(before, wait(1), order(2, 'ship'), order(3, 'ship'))
    expect(balance.requisition).toBe(0)
    blocked(balance, order(4, 'ship'), '30 Requisition')
    const income = apply(balance, wait(2000))
    blocked(income, order(4, 'ship'), '20 Requisition')
    const retry = apply(income, wait(20000), order(4, 'ship'))
    expect(retry.lastDebitId).toBe(4)
    expect(retry.requisition).toBe(0)
  })
})

describe('Produktion in Simulationszeit', () => {
  it('belastet in Pause genau einmal und teilt die Nummernfolge mit Testabbuchungen', () => {
    const initial = start()
    const paid = apply(initial, order(4, 'garrison'))
    expect(paid.requisition).toBe(70)
    expect(initial.production[home].queue).toEqual([])
    expect(paid.production[home].queue).toEqual([{ id: 4, product: 'garrison', elapsedTicks: 0 }])
    expect(apply(paid, wait(90000))).toBe(paid)
    blocked(paid, { type: 'debit', id: 4 }, 'Buchungsnummer')
    blocked(paid, order(4, 'shipyard'), 'Buchungsnummer')
    const resumed = apply(paid, { type: 'debit', id: 5 }, run, wait(6000))
    blocked(resumed, order(5, 'shipyard'), 'Buchungsnummer')
    const troops = apply(resumed, order(6, 'troop'))
    expect(troops.requisition).toBe(40)
    blocked(apply(troops, wait(4000)), order(6, 'troop'), 'Buchungsnummer')
  })

  it('behält angefangene Arbeit und Restzeit bei Pause und Tempowechsel', () => {
    const paused = apply(start(), order(1, 'garrison'), run, wait(4500), { type: 'pause', paused: true })
    expect(paused.production[home].queue[0]?.elapsedTicks).toBe(4)
    const faster = apply(paused, { type: 'speed', speed: 2 }, wait(100000), run, wait(749))
    expect(faster.production[home].queue[0]?.elapsedTicks).toBe(5)
    expect(faster.production[home].buildings).toEqual([])
    const done = apply(faster, wait(1))
    expect(done.production[home].buildings).toEqual(['garrison'])
    expect(done.production[home].queue).toEqual([])
    expect(done.requisition).toBe(70)
  })

  it('verarbeitet lange Intervalle in Reihenfolge und verbucht jede Einheit genau einmal', () => {
    const queued = apply(start(), order(1, 'garrison'), run, wait(6000),
      order(2, 'shipyard'), order(3, 'troop'), wait(4000), order(4, 'troop'))
    expect(queued.requisition).toBe(0)
    expect(queued.production[home].queue.map(job => job.elapsedTicks)).toEqual([4, 0, 0])
    const partial = apply(queued, wait(10000))
    expect(partial.production[home]).toEqual({
      buildings: ['garrison', 'shipyard'], units: { ship: 1, troop: 2 },
      queue: [{ id: 4, product: 'troop', elapsedTicks: 2 }],
    })
    const done = apply(queued, wait(60000))
    expect(done).toEqual(apply(partial, wait(50000)))
    expect(done.production[home]).toEqual({
      buildings: ['garrison', 'shipyard'], units: { ship: 1, troop: 3 }, queue: [],
    })
    expect(done.production.varkos).toBe(queued.production.varkos)
    expect(done.requisition).toBe(60)
    const more = apply(done, order(5, 'ship'), order(6, 'ship'), wait(11999))
    expect(more.production[home].units.ship).toBe(2)
    expect(apply(more, wait(1)).production[home].units.ship).toBe(3)
  })
})
