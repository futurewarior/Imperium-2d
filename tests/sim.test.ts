import { describe, expect, it } from 'vitest'
import { home, neighbours, planetIds, routes, target, worlds } from '../src/data/sector'
import { classicState, initialState, type GameState } from '../src/sim/state'
import { dispatch, type Command } from '../src/sim/commands'
import { dayOf, tickOfDay } from '../src/sim/clock'

const build = { version: '0.3.0', commit: 'a77e1f2' }

function apply(state: GameState, command: Command): GameState {
  const result = dispatch(Object.freeze(state), command)
  if (!result.ok) throw new Error(result.reason)
  return result.state
}

function rejected(state: GameState, command: unknown): string {
  const result = dispatch(Object.freeze(state), command as Command)
  if (result.ok) throw new Error('Befehl unerwartet angenommen')
  expect(result.state).toBe(state)
  expect(result.reason).toMatch(/\S/)
  return result.reason
}

const startGame = () => apply(initialState(build), { type: 'pause', paused: false })
const advance = (state: GameState, elapsedMs: number) => apply(state, { type: 'advance', elapsedMs })

describe('Sektorkarte', () => {
  it('startet pausiert auf der eigenen Hauptwelt', () => {
    expect(initialState(build)).toMatchObject({
      selected: home, paused: true, build, speed: 1,
      ticks: 0, remainderMs: 0, requisition: 100, lastDebitId: 0,
    })
    expect(worlds[home].faction).toBe('imperium')
    expect(worlds[target].faction).toBe('chaos')
    expect(planetIds.filter(id => worlds[id].capital)).toEqual([home, target])
    expect(planetIds.filter(id => worlds[id].faction === 'neutral')).toHaveLength(4)
  })

  it('trennt Inspektion und Pausenstatus, ohne den Ausgangszustand zu ändern', () => {
    const start = Object.freeze(initialState(build))
    const selected = apply(start, { type: 'select', id: 'nivis' })
    expect(selected).toEqual({ ...start, selected: 'nivis' })
    const running = apply(selected, { type: 'pause', paused: false })
    expect(running).toEqual({ ...selected, paused: false })
    expect(apply(running, { type: 'select', id: target }).paused).toBe(false)
    expect(apply(running, { type: 'pause', paused: true })).toEqual(selected)
    expect(start.selected).toBe(home)
  })

  it('verbindet alle acht Welten durch eindeutige, bidirektionale Routen', () => {
    expect(planetIds).toHaveLength(8)
    expect(new Set(routes.map(route => route.id)).size).toBe(routes.length)
    const seen = new Set<typeof planetIds[number]>([home])
    for (const id of seen) {
      const connected = neighbours(id)
      expect(connected).not.toContain(id)
      expect(new Set(connected).size).toBe(connected.length)
      for (const destination of connected) {
        expect(planetIds).toContain(destination)
        expect(neighbours(destination)).toContain(id)
        seen.add(destination)
      }
    }
    expect(seen).toEqual(new Set(planetIds))
  })
})

describe('Simulationsuhr und Tageseinkommen', () => {
  it('zählt ab Tag 1 und zahlt genau am Tageswechsel', () => {
    const before = advance(startGame(), 9999)
    expect(before).toMatchObject({ ticks: 9, remainderMs: 999, requisition: 100 })
    expect([dayOf(before.ticks), tickOfDay(before.ticks)]).toEqual([1, 9])
    const after = advance(before, 1)
    expect(after).toMatchObject({ ticks: 10, remainderMs: 0, requisition: 110 })
    expect([dayOf(after.ticks), tickOfDay(after.ticks)]).toEqual([2, 0])
    expect(advance(after, 0)).toBe(after)
    expect(advance(after, 40001)).toMatchObject({ ticks: 50, remainderMs: 1, requisition: 150 })
  })

  it.each([1, 2] as const)('ist bei %i× unabhängig von der Aufteilung der Zeitspanne', speed => {
    const start = apply(startGame(), { type: 'speed', speed })
    const elapsed = 123456
    const single = advance(start, elapsed)
    for (const step of [16, 33, 250, 999, 1000, 10001]) {
      let state = start
      for (let time = 0; time < elapsed; time += step) {
        state = advance(state, Math.min(step, elapsed - time))
      }
      expect(state).toEqual(single)
    }
  })

  it('friert Restzeit und Einkommen ein und beschleunigt nur neue Zeit', () => {
    const paused = apply(advance(startGame(), 9750), { type: 'pause', paused: true })
    const faster = apply(paused, { type: 'speed', speed: 2 })
    expect(advance(faster, 60000)).toBe(faster)
    const running = apply(faster, { type: 'pause', paused: false })
    const before = advance(running, 124)
    expect(before).toMatchObject({ ticks: 9, remainderMs: 998, requisition: 100 })
    const normal = apply(before, { type: 'speed', speed: 1 })
    expect(advance(normal, 2)).toMatchObject({ ticks: 10, remainderMs: 0, requisition: 110 })
  })

  it('verarbeitet lange Intervalle und lehnt Überläufe atomar ab', () => {
    const max = Number.MAX_SAFE_INTEGER
    // The pre-fort AI never rebuilds an absent invasion fleet.
    const running = apply(classicState(build), { type: 'pause', paused: false })
    const varkos = { ...running.production.varkos, units: { ship: 0, troop: 1 } }
    const start = { ...running, production: { ...running.production, varkos } }
    expect(advance(start, max)).toMatchObject({
      ticks: 9007199254740, remainderMs: 991, requisition: 9007199254840,
    })
    const overflow = { type: 'advance', elapsedMs: max }
    rejected(apply(start, { type: 'speed', speed: 2 }), overflow)
    rejected(advance(start, 1), overflow)
    rejected({ ...start, ticks: max }, { type: 'advance', elapsedMs: 1000 })
    rejected({ ...start, requisition: max }, { type: 'advance', elapsedMs: 10000 })
  })
})

describe('Befehlsprüfung und Requisition', () => {
  it('bucht in Pause sofort ab und verwirft Wiederholungen auch nach dem Fortsetzen', () => {
    const paid = apply(initialState(build), { type: 'debit', id: 4 })
    expect(paid).toMatchObject({ paused: true, requisition: 90, lastDebitId: 4 })
    rejected(paid, { type: 'debit', id: 4 })
    const running = apply(paid, { type: 'pause', paused: false })
    rejected(running, { type: 'debit', id: 3 })
    rejected(running, { type: 'debit', id: 4 })
    expect(advance(running, 10000).requisition).toBe(100)
  })

  it('erlaubt Nullsaldo, verhindert Überziehung und verbraucht abgelehnte IDs nicht', () => {
    let state = startGame()
    for (let id = 1; id <= 10; id++) state = apply(state, { type: 'debit', id })
    expect(state.requisition).toBe(0)
    const request = { type: 'debit', id: 11 } as const
    expect(rejected(state, request)).toContain('10 Requisition')
    expect(apply(advance(state, 10000), request)).toMatchObject({ requisition: 0, lastDebitId: 11 })
  })

  it('weist ungültige Befehle ohne Zustandsänderung zurück', () => {
    const start = initialState(build)
    for (const command of [
      null, undefined, {}, { type: 'unknown' }, { type: 'select', id: '__proto__' },
      { type: 'pause', paused: 'false' }, { type: 'speed', speed: 3 },
      { type: 'speed', speed: '2' }, { type: 'debit', id: 0 },
    ]) rejected(start, command)
    for (const value of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '1', null, undefined]) {
      rejected(start, { type: 'advance', elapsedMs: value })
      rejected(start, { type: 'debit', id: value })
    }
  })
})
