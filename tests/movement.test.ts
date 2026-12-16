import { describe, expect, it } from 'vitest'
import { home, planetIds, routeBetween, routes, target, type PlanetId } from '../src/data/sector'
import { dispatch, type Command } from '../src/sim/commands'
import { availableTroops, cargoAt, knownEnemies, moveBlocker, plannedTroops, shipsAt } from '../src/sim/movement'
import { classicState, type GameState } from '../src/sim/state'
import { flightsByArrival, flightStatus, travelTime } from '../src/ui/travel'
import { routeAdvice } from '../src/ui/tactics'

const start = () => classicState({ version: '0.4.0', commit: 'a77e1f2' })
const begin = { type: 'beginMove' } as const
const send = { type: 'sendFleet' } as const
const cancel = { type: 'cancelMove' } as const
const run = { type: 'pause', paused: false } as const
const preview = (to: PlanetId) => ({ type: 'previewMove', to } as const)
const select = (id: PlanetId) => ({ type: 'select', id } as const)
const wait = (elapsedMs: number) => ({ type: 'advance', elapsedMs } as const)
const build = (id: number, product: 'shipyard' | 'ship' | 'garrison' | 'troop') =>
  ({ type: 'order', id, planet: home, product } as const)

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
}

function inventory(state: GameState): number {
  const ready = planetIds.reduce((sum, id) => sum + shipsAt(state, id), 0)
  return state.flights.reduce((sum, flight) => sum + flight.ships, ready)
}

describe('Flottenübersicht und Routenvorschau', () => {
  it('sortiert nach exakter Ankunft und dann Flugnummer, ohne den Spielstand umzuordnen', () => {
    const first = apply(start(), select('karth'), begin, preview('lyra'), send, run, wait(1999))
    const both = apply(first, select(home), begin, preview('helion'), send, { type: 'pause', paused: true })
    const snapshot = structuredClone(both)
    expect(flightsByArrival(both.flights).map(f => f.remainingMs)).toEqual([8000, 8001])
    const tied = both.flights.map(f => ({ ...f, remainingMs: 8000 })).reverse()
    expect(flightsByArrival(tied).map(f => f.id)).toEqual([1, 2])
    expect(both).toEqual(snapshot)
  })

  it('unterscheidet leere und beladene Flüge und friert beide bei Pause ein', () => {
    const first = apply(start(), begin, preview('helion'), { type: 'setCargo', count: 1 }, send)
    const both = apply(first, select('karth'), begin, preview('lyra'), send)
    const frozen = apply(both, wait(9000), { type: 'speed', speed: 2 })
    expect(frozen.flights).toEqual(both.flights)
    expect(frozen.flights.map(f => [f.from, f.to, f.troops, flightStatus(frozen, f).seconds]))
      .toEqual([['asterion', 'helion', 1, 4], ['karth', 'lyra', 0, 5]])
    expect(flightStatus(frozen, frozen.flights[0]!).phase).toBe('Wartet auf Fortsetzen')
    const stopped = apply(frozen, run, wait(1500), { type: 'pause', paused: true }, wait(60000))
    expect(flightStatus(stopped, stopped.flights[0]!)).toEqual({ progress: 3000, seconds: 3, phase: 'Pausiert' })
    expect(stopped.flights[1]?.remainingMs).toBe(7000)
    expect(stopped.flights[1]?.troops).toBe(0)
  })

  it('zeigt nur direkte Routen und trennt die Vorschau von der tatsächlichen Abreise', () => {
    expect(travelTime(home, 'silex', 2).time).toBe('3,5 s')
    expect(() => travelTime(home, target, 1)).toThrow('Warp-Route fehlt')
    const empty = apply(start(), begin, preview('helion'))
    const loaded = apply(empty, { type: 'setCargo', count: 1 })
    expect(routeAdvice(empty)?.text).toContain('Ohne Bodentrupps')
    expect(routeAdvice(loaded)?.text).toContain('Landung starten')
    expect(loaded.flights).toEqual([])
    expect(loaded.production).toBe(empty.production)
    expect(loaded.paused).toBe(true)
  })
})

describe('Gezielte Beladung', () => {
  const load = (count: number) => ({ type: 'setCargo', count } as const)
  const pause = { type: 'pause', paused: true } as const
  const garrison = apply(start(), build(1, 'garrison'), run, wait(6000))
  const ready = apply(garrison, build(2, 'troop'), build(3, 'troop'), wait(8000), pause)
  const plan = apply(ready, begin, preview('helion'))

  it('entnimmt erst beim Senden genau die eingestellte Anzahl und hält die Reise in Pause', () => {
    for (const count of [0, 1, 2, 3]) {
      const chosen = apply(plan, load(3), load(count), wait(30000))
      expect(plannedTroops(chosen)).toBe(count)
      expect(chosen.production).toBe(ready.production)
      expect(apply(chosen, cancel)).toEqual(ready)
      const sent = apply(chosen, send)
      expect(sent.flights).toHaveLength(1)
      expect(sent.flights[0]).toMatchObject({ troops: count, remainingMs: 8000 })
      expect(availableTroops(sent, home)).toBe(3 - count)
      expect(sent.requisition).toBe(ready.requisition)
      expect(apply(sent, wait(30000))).toBe(sent)
      blocked(sent, send, 'Keine Verlegung')
    }
  })

  it('nimmt später rekrutierte Trupps nur nach erneuter Auswahl mit', () => {
    const recruiting = apply(garrison, build(2, 'troop'), begin, preview('helion'), load(1))
    const finished = apply(recruiting, wait(4000))
    expect(availableTroops(finished, home)).toBe(2)
    expect(plannedTroops(finished)).toBe(1)
    expect(availableTroops(apply(finished, send), home)).toBe(1)
    expect(availableTroops(apply(finished, load(2), send), home)).toBe(0)
  })

  it('verwirft ungültige Mengen, auch bei einer ungültig gewordenen Vorschau', () => {
    for (const count of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      blocked(plan, load(count), 'Ungültige Anzahl')
    }
    blocked(plan, load(4), 'Nur 3')
    const chosen = apply(plan, load(2))
    blocked({ ...chosen, production: start().production }, send, 'Nur 1')
    expect(apply(chosen, preview('helion'))).toBe(chosen)
    expect(plannedTroops(apply(chosen, preview('nivis')))).toBe(0)
  })

  it('behält beim Weiterflug die Teilmenge an Bord und setzt nur sie zur Landung ein', () => {
    const orbit = apply(plan, load(2), send, run, wait(8000), select('helion'), begin, preview('nivis'))
    expect(availableTroops(orbit, 'helion')).toBe(0)
    blocked(orbit, load(1), 'Keine eigenen')
    expect(plannedTroops(apply(orbit, load(0)))).toBe(2)
    const arrived = apply(orbit, send, wait(6000))
    expect(cargoAt(arrived, 'helion')).toBe(0)
    expect(cargoAt(arrived, 'nivis')).toBe(2)
    const landing = apply(arrived, { type: 'land', planet: 'nivis' })
    expect(landing.battle).toMatchObject({ kind: 'ground', attack: 2 })
    const landed = apply(landing, { type: 'resolveBattle', id: 1 })
    expect(availableTroops(landed, home)).toBe(1)
    expect(availableTroops(landed, 'nivis')).toBe(2)
    expect(cargoAt(landed, 'nivis')).toBe(0)
  })
})

describe('Verlegeplanung', () => {
  it('verwendet feste Reisezeiten in beiden Richtungen und keine indirekten Wege', () => {
    expect(Object.fromEntries(routes.map(r => [r.id, r.ticks])))
      .toEqual({
        'a-h': 8, 'a-n': 10, 'h-n': 6, 'h-v': 12, 'n-v': 8, 'a-k': 6, 'k-h': 7,
        'k-l': 10, 'l-v': 7, 'a-s': 7, 's-m': 10, 'm-n': 6, 'm-v': 6,
      })
    for (const route of routes) {
      expect(routeBetween(route.from, route.to)).toBe(route)
      expect(routeBetween(route.to, route.from)).toBe(route)
    }
    expect(routeBetween(home, target)).toBeUndefined()
    expect(routeBetween(home, home)).toBeUndefined()
  })

  it('trennt imperiale Schiffe, Feinde und leere Orbits', () => {
    const state = start()
    expect(moveBlocker(state, home)).toBeNull()
    expect(knownEnemies(state, home)).toEqual({ ship: 0, troop: 0 })
    expect(knownEnemies(state, target)).toEqual({ ship: 1, troop: 1 })
    for (const planet of ['nivis', 'helion', target] as const) {
      expect(shipsAt(state, planet)).toBe(0)
      blocked(apply(state, select(planet)), begin, 'Keine imperialen Schiffe')
    }
    expect(moveBlocker(state, '__proto__' as PlanetId)).toContain('Unbekannter Planet')
  })

  it('verlangt eine explizite Vorschau, ermöglicht Zielwechsel und bricht folgenlos ab', () => {
    const state = start()
    for (const command of [preview('helion'), send, cancel]) blocked(state, command, 'Keine Verlegung')
    const plan = apply(state, begin)
    expect(plan.plan).toEqual({ from: home, to: null, ships: 1, troopsToLoad: 0 })
    blocked(plan, begin, 'bereits')
    blocked(plan, send, 'Ziel wählen')
    blocked(plan, select('helion'), 'abbrechen')
    blocked(plan, preview('constructor' as PlanetId), 'Unbekannter Zielplanet')
    blocked(plan, preview(home), 'Keine direkte Warp-Route')
    const confirmedTarget = apply(plan, preview('helion'), preview('nivis'))
    expect(confirmedTarget.plan).toEqual({ from: home, to: 'nivis', ships: 1, troopsToLoad: 0 })
    blocked(confirmedTarget, preview(target), 'Keine direkte Warp-Route')
    const reset = apply(confirmedTarget, { type: 'changeDestination' })
    expect(reset).toEqual(plan)
    blocked(reset, send, 'Ziel wählen')
    expect(apply(confirmedTarget, cancel)).toEqual(state)
    expect(apply(confirmedTarget, run, wait(20000)).flights).toEqual([])
  })

  it('entnimmt die bestätigte Flotte genau einmal, kostenlos und auch in Pause', () => {
    const state = start()
    const sent = apply(state, begin, preview('helion'), send)
    expect(sent).toMatchObject({
      selected: home, paused: true, plan: null, requisition: 100, lastDebitId: 0,
      flights: [{ id: 1, from: home, to: 'helion', ships: 1, durationMs: 8000, remainingMs: 8000 }],
    })
    expect(state.production[home].units).toEqual({ ship: 1, troop: 1 })
    expect(sent.production[home].units).toEqual({ ship: 0, troop: 1 })
    expect(apply(sent, wait(90000))).toBe(sent)
    blocked(sent, send, 'Keine Verlegung')
    blocked(sent, begin, 'Keine imperialen Schiffe')
  })
})

describe('Reise und Ankunft', () => {
  it('misst ab Bestätigung auf die Millisekunde genau, auch bei Tempowechsel und Pause', () => {
    const sent = apply(start(), run, wait(831), begin, preview('helion'), wait(50), send)
    const paused = apply(sent, wait(2501), { type: 'pause', paused: true })
    expect(paused.flights[0]?.remainingMs).toBe(5499)
    const fast = apply(paused, { type: 'speed', speed: 2 }, wait(100000), run, wait(2749))
    expect(fast.flights[0]?.remainingMs).toBe(1)
    expect(shipsAt(fast, 'helion')).toBe(0)
    const arrived = apply(fast, { type: 'speed', speed: 1 }, wait(1))
    expect(arrived.flights).toEqual([])
    expect(shipsAt(arrived, 'helion')).toBe(1)
    expect(arrived).toEqual(apply(sent, wait(8000)))
  })

  it('lässt die Flotte nach gewonnenem Orbit zurückfliegen und belässt feindliche Bodentruppen', () => {
    const state = start()
    const first = apply(state, begin, preview('helion'), send, select('nivis'), run, wait(8000))
    expect(first.selected).toBe('nivis')
    expect(knownEnemies(first, 'helion')).toEqual({ ship: 0, troop: 0 })
    const hostile = apply(first, select('helion'), begin, preview(target), send, wait(12000))
    expect(shipsAt(hostile, 'helion')).toBe(0)
    expect(shipsAt(hostile, target)).toBe(1)
    expect(knownEnemies(hostile, target)).toEqual({ ship: 1, troop: 1 })
    expect(hostile.production[target]).toEqual(state.production[target])
    const report = apply(hostile, { type: 'resolveBattle', id: 1 }, { type: 'closeBattle', id: 1 })
    const neutral = apply(report, run, begin, preview('nivis'), send, wait(8000))
    const back = apply(neutral, select('nivis'), begin, preview(home), send, wait(10000))
    expect(back.production[target].units).toEqual({ ship: 0, troop: 1 })
    expect(back.production[home]).toEqual(state.production[home])
    expect(back.flights).toEqual([])
    expect(back.visitingShips).toEqual(state.visitingShips)
    expect(back.lastFlightId).toBe(4)
    expect(inventory(apply(back, wait(30000)))).toBe(inventory(state))
  })

  it('belässt während der Planung produzierte Schiffe am Start und verarbeitet parallele Flüge', () => {
    const planned = apply(start(), build(1, 'shipyard'), run, wait(8000),
      build(2, 'ship'), begin, preview('helion'), wait(6000))
    expect(shipsAt(planned, home)).toBe(2)
    expect(planned.plan?.ships).toBe(1)
    const first = apply(planned, send)
    expect(shipsAt(first, home)).toBe(1)
    const both = apply(first, wait(500), begin, preview('helion'), send)
    expect(both.flights.map(f => f.id)).toEqual([1, 2])
    expect(inventory(both)).toBe(3)
    const partial = apply(both, wait(7500))
    expect(shipsAt(partial, 'helion')).toBe(1)
    expect(partial.flights[0]?.remainingMs).toBe(500)
    const delayed = apply(both, wait(50000))
    expect(delayed).toEqual(apply(partial, wait(42500)))
    expect(shipsAt(delayed, 'helion')).toBe(2)
    expect(inventory(delayed)).toBe(3)
    const joined = apply(delayed, select('helion'), begin, preview(home), send)
    expect(joined.flights[0]?.ships).toBe(2)
    expect(shipsAt(joined, 'helion')).toBe(0)
    const arrived = apply(joined, build(3, 'ship'), wait(8000))
    expect(shipsAt(arrived, home)).toBe(3)
    expect(inventory(arrived)).toBe(4)
  })
})
