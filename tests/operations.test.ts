import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { reserve } from '../src/data/production'
import { deserialize, serialize } from '../src/persistence/format'
import { assessment } from '../src/sim/combat'
import { dispatch } from '../src/sim/commands'
import { compare, group, join, standardNeeded } from '../src/sim/formations'
import { aboardAt, fleetAt, groundAt } from '../src/sim/orbit'
import { initialState, type GameState } from '../src/sim/state'
import { landingBalance } from '../src/sim/support'
import { landingPreview, routeAdvice } from '../src/ui/tactics'
import { act, play, stop, trainingState, wait } from './scenario'

const ready = trainingState()
const begin = { type: 'beginMove' } as const
const send = { type: 'sendFleet' } as const
const medium = { type: 'setLoad', unit: 'elite', count: 2 } as const
const plan = act(ready, begin, { type: 'previewMove', to: 'silex' },
  { type: 'setLoad', unit: 'troop', count: 1 }, medium, { type: 'setLoad', unit: 'walker', count: 1 })
const flight = act(plan, send)
const arrived = act(flight, play, wait(7000), stop, { type: 'select', id: 'silex' })
const next = act(arrived, begin, { type: 'previewMove', to: 'moros' })
const battle = act(next, send, play, wait(10000))
const report = act(battle, { type: 'resolveBattle', id: 2 })
const orbit = act(report, { type: 'closeBattle', id: 2 })
const landing = act(orbit, { type: 'land', planet: 'moros' })
const capture = act(landing, { type: 'resolveBattle', id: 3 })

function reload(state: GameState) {
  const result = deserialize(serialize(state), state.build)
  if (!result.ok) throw new Error(result.reason)
  expect(result.state).toEqual({ ...state, paused: true })
}

describe('Paket A · gemischte Verbände', () => {
  it('baut beide Kataloge im regulären Spiel und reproduziert die Abnahme ohne Sonderbefehle', () => {
    expect(JSON.parse(serialize(ready))).toEqual(JSON.parse(readFileSync('tests/fixtures/paket-a.json', 'utf8')))
    expect(ready.requisition).toBe(115)
    expect(ready.chaosOrders).toBe(5)
    expect(reserve(ready.chaosOrders)).toBe(0)
    expect(fleetAt(ready, 'moros', 'chaos')).toEqual(group(3, { medium: 1, heavy: 1 }))
    expect(groundAt(ready, 'moros')).toEqual(group(3, { medium: 1, heavy: 1 }))
    const start = initialState(ready.build)
    const coarse = act(start, play, wait(70500))
    const fine = act(start, play, ...Array.from({ length: 141 }, () => wait(500)))
    expect(coarse).toEqual(fine)
    expect(coarse.production.moros.queue.map(job => job.product)).toEqual(['walker', 'battleship'])
    reload(coarse)
    expect(dispatch(start, { type: 'order', id: 1, planet: 'moros', product: 'elite' }).ok).toBe(false)
  })

  it('friert Aufträge, Flotte und gemischte Fracht ein und bucht nur einmal ab', () => {
    const order = { type: 'order', id: 9, planet: 'asterion', product: 'cruiser' } as const
    const paid = act(plan, order, wait(100000))
    expect(paid.requisition).toBe(67)
    expect(paid.production.asterion.queue[0]?.elapsedTicks).toBe(0)
    expect(dispatch(paid, order)).toMatchObject({ ok: false, state: paid })
    expect(act(flight, wait(120000))).toBe(flight)
    expect(flight.flights[0]?.remainingMs).toBe(7000)
    const built = act(paid, { type: 'speed', speed: 2 }, play, wait(4500), stop, send)
    expect(fleetAt(built, 'asterion')).toEqual(group(1, { medium: 1, heavy: 0 }))
    expect(built.flights[0]?.manifest).toEqual(flight.flights[0]?.manifest)
    expect(groundAt(built, 'asterion')).toEqual(group(1))
    reload(built)
  })

  it('setzt einzelne Klassen zurück, prüft Grenzen und entlädt nach einer Rückkehr exakt', () => {
    for (const count of [3, -1, 0.1, NaN]) expect(dispatch(plan, { ...medium, count }).ok).toBe(false)
    expect(act(plan, { ...medium, count: 0 }).plan?.troopsToLoad).toBe(2)
    expect(act(plan, { type: 'changeDestination' }).plan).toEqual(act(ready, begin).plan)
    expect(aboardAt(arrived, 'silex')).toEqual(group(4, { medium: 2, heavy: 1 }))
    const back = act(arrived, begin, { type: 'previewMove', to: 'asterion' }, send, play, wait(7000), stop)
    expect(back.production.asterion.units).toEqual(ready.production.asterion.units)
    expect(back.rosters).toEqual(ready.rosters)
  })

  it('wertet Konter bei Orbitgleichstand und Landung einmalig aus und speichert jeden Zwischenzustand', () => {
    for (const state of [ready, plan, flight, arrived, next, battle, report, orbit, landing, capture]) reload(state)
    expect(routeAdvice(next)).toMatchObject({ orbit: 'Orbit 18:18 Pkt.', risk: false })
    expect(assessment(battle.battle!)).toMatchObject({ left: { score: 18 }, right: { score: 18 }, won: true })
    expect(report.battle?.report).toMatchObject({ winner: 'imperium', survivors: 1 })
    expect(fleetAt(orbit, 'moros')).toEqual(group(1, { medium: 0, heavy: 1 }))
    expect(orbit.owners.moros).toBe('chaos')
    expect(landingBalance(orbit, 'moros')).toMatchObject({ points: '21:18', missing: 0 })
    expect(landingPreview(orbit, 'moros')).toMatchObject({ winner: 'imperium', survivors: 1 })
    expect(capture.owners.moros).toBe('imperium')
    expect(groundAt(capture, 'moros')).toEqual(group(1, { medium: 0, heavy: 1 }))
    expect(fleetAt(capture, 'moros')).toEqual(fleetAt(orbit, 'moros'))
    expect(dispatch(capture, { type: 'resolveBattle', id: 3 }).ok).toBe(false)
    expect(act(capture, { type: 'closeBattle', id: 3 }).paused).toBe(true)
  })

  it('zeigt für denselben Orbit je nach Beladung eine gehaltene oder eine eroberte Welt an', () => {
    const equal = act(plan, { ...medium, count: 1 }, send, play, wait(7000), stop,
      { type: 'select', id: 'silex' }, begin, { type: 'previewMove', to: 'moros' })
    expect(routeAdvice(equal)).toEqual({ orbit: 'Orbit 18:18 Pkt.', text: 'Boden 18:18 Pkt. · +1 Infanterie nötig', risk: true })
    expect(routeAdvice(next)).toEqual({ orbit: 'Orbit 18:18 Pkt.', text: 'Boden 21:18 Pkt. · Vorteil', risk: false })
    const repelled = act(equal, send, play, wait(10000), { type: 'resolveBattle', id: 2 }, { type: 'closeBattle', id: 2 },
      { type: 'land', planet: 'moros' }, { type: 'resolveBattle', id: 3 })
    expect(repelled.owners.moros).toBe('chaos')
    expect(groundAt(repelled, 'moros')).toEqual(group(1, { medium: 0, heavy: 1 }))
    expect(repelled.paused).toBe(true)
    reload(repelled)
  })

  it('verwirft überzählige Klassen, gefälschte Manifeste und widersprüchliche Berichte', () => {
    for (const state of [
      { ...ready, chaosOrders: 9 },
      { ...ready, rosters: { ...ready.rosters, karth: ready.rosters.asterion } },
      { ...plan, plan: { ...plan.plan, manifest: { fleet: { medium: 0, heavy: 3 }, troops: { medium: 2, heavy: 1 } } } },
      { ...flight, flights: [{ ...flight.flights[0], troops: 2 }] },
      { ...landing, battle: { ...landing.battle, lineup: { offense: { medium: 0, heavy: 0 }, defense: { medium: 0, heavy: 0 } } } },
      { ...capture, battle: { ...capture.battle, report: { ...capture.battle?.report, survivors: 4 } } },
    ]) {
      const file = JSON.stringify({ format: 'imperium-2d', version: 4, state: { ...state, build: undefined } })
      expect(deserialize(file, ready.build).ok).toBe(false)
    }
  })

  it('ermittelt den kleinsten nötigen Standardnachschub auch bei gegnerischem Konter', () => {
    const forces = [group(0), group(2), group(3, { medium: 2, heavy: 1 }), group(6, { medium: 1, heavy: 4 })]
    for (const kind of ['orbit', 'ground'] as const) for (const a of forces) for (const b of forces) {
      const needed = standardNeeded(kind, a, b)
      expect(compare(kind, join(a, group(needed)), b).won).toBe(true)
      for (let i = 0; i < needed; i++) expect(compare(kind, join(a, group(i)), b).won).toBe(false)
    }
  })
})
