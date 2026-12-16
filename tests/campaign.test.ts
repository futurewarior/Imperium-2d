import { describe, expect, it } from 'vitest'
import { home, target, type PlanetId } from '../src/data/sector'
import { deserialize, serialize } from '../src/persistence/format'
import { version } from '../src/persistence/schema'
import { eventKinds, logLimit, outcome, record, type CampaignEvent } from '../src/sim/campaign'
import { dispatch, type Command } from '../src/sim/commands'
import { classicState, type GameState } from '../src/sim/state'
import { filterLog } from '../src/ui/logFilter'
import legacy from './fixtures/v0.6.0.json' with { type: 'json' }

const build = { version: '1.0.0', commit: 'a77e1f2' }
const start = () => classicState(build)

it('ordnet jede Meldung einer Rubrik zu und erhält Reihenfolge und Ort des v3-Logs', () => {
  const events: CampaignEvent[] = eventKinds.map(kind => ({ kind, side: 'imperium', planet: home, tick: 8 }))
  const original = structuredClone(events)
  expect(filterLog(events, 'Flotten').map(e => e.kind)).toEqual(['departure', 'arrival'])
  expect(filterLog(events, 'Ausbau').map(e => e.kind).sort()).toEqual([
    'battery', 'battleship', 'bunker', 'cruiser', 'elite', 'garrison', 'industry', 'ship', 'shipyard', 'tithe', 'troop', 'walker',
  ])
  expect(filterLog(events, 'Gefechte').map(e => e.kind)).toEqual([
    'contact', 'orbit', 'landing', 'capture', 'repelled', 'victory', 'defeat',
  ])
  expect(filterLog(events, 'Alle')).toEqual(original)
  expect(events).toEqual(original)
})

const run = { type: 'pause', paused: false } as const
const wait = (elapsedMs: number) => ({ type: 'advance', elapsedMs } as const)
const resolve = (id: number) => ({ type: 'resolveBattle', id } as const)
const close = (id: number) => ({ type: 'closeBattle', id } as const)

function apply(state: GameState, ...actions: Command[]) {
  return actions.reduce((current, action) => {
    const next = dispatch(current, action)
    if (!next.ok) throw new Error(next.reason)
    return next.state
  }, state)
}

function move(from: PlanetId, to: PlanetId, embark = false): Command[] {
  const commands: Command[] = [{ type: 'select', id: from }, { type: 'beginMove' }, { type: 'previewMove', to }]
  if (embark) commands.push({ type: 'setCargo', count: 1 })
  return [...commands, { type: 'sendFleet' }]
}

function restored(text: string) {
  const result = deserialize(text, build)
  if (!result.ok) throw new Error(result.reason)
  return result.state
}

describe('Vespera-Kampagne', () => {
  it('vereint beide Startflotten bei Helion und wertet erst die Landung auf Varkos als Sieg', () => {
    const orders = apply(start(), ...move(home, 'helion', true), ...move('karth', 'helion', true))
    const contact = apply(orders, run, wait(8000), ...move('helion', target), wait(12000))
    expect(contact.battle).toMatchObject({ kind: 'orbit', attack: 2, defense: 1 })
    const orbit = apply(contact, resolve(1), close(1))
    expect(outcome(orbit)).toBeNull()
    const landing = apply(orbit, { type: 'land', planet: target })
    expect(outcome(landing)).toBeNull()
    const report = apply(landing, resolve(2))
    expect(outcome(report)).toBe('victory')
    expect(report.log.slice(-2).map(event => event.kind)).toEqual(['capture', 'victory'])
    const loaded = restored(serialize(report))
    expect(loaded).toEqual(report)
    expect(dispatch(loaded, resolve(2)).ok).toBe(false)
    const final = apply(loaded, close(2))
    expect(restored(serialize(final))).toEqual(final)
    for (const command of [run, { type: 'speed', speed: 2 }, { type: 'debit', id: 1 }, { type: 'beginMove' },
      { type: 'land', planet: 'lyra' }, { type: 'order', id: 1, product: 'shipyard', planet: home }] as const) {
      expect(dispatch(final, command)).toMatchObject({ ok: false, state: final })
    }
    expect(apply(final, wait(250000), { type: 'select', id: 'silex' })).toEqual({ ...final, selected: 'silex' })
    expect(outcome(start())).toBeNull()
  })

  it('beendet die Partie weder bei einer neutralen Eroberung noch beim Verlust des eigenen Orbits', () => {
    const colony = apply(start(), ...move(home, 'silex', true), run, wait(7000),
      { type: 'land', planet: 'silex' }, resolve(1), close(1))
    expect(colony.owners.silex).toBe('imperium')
    expect(outcome(colony)).toBeNull()
    const lostOrbit = apply(colony, run, wait(93000), resolve(2), close(2))
    expect(outcome(lostOrbit)).toBeNull()
    const lost = apply(lostOrbit, run, wait(10000), resolve(3), close(3))
    expect(outcome(lost)).toBe('defeat')
    expect(lost.log.at(-1)).toEqual({ planet: home, tick: 110, kind: 'defeat', side: 'chaos' })
    expect(restored(serialize(lost))).toEqual(lost)
    expect(apply(lost, wait(10000))).toBe(lost)
  })

  it('protokolliert Bau, Ankünfte und Feindkontakt bei groben und feinen Zeitschritten gleich', () => {
    const active = apply(start(), { type: 'order', id: 1, product: 'shipyard', planet: home },
      ...move(home, 'helion'), run)
    const coarse = apply(active, wait(120000))
    const fine = apply(active, ...Array.from({ length: 480 }, () => wait(250)))
    expect(coarse).toEqual(fine)
    expect(coarse.log.map(e => [e.tick, e.kind, e.planet])).toEqual([
      [0, 'departure', 'helion'], [8, 'shipyard', home], [8, 'arrival', 'helion'],
      [80, 'departure', 'nivis'], [88, 'arrival', 'nivis'], [90, 'departure', home],
      [100, 'arrival', home], [100, 'contact', home],
    ])
    expect(coarse.log.at(-2)?.side).toBe('chaos')
    expect(restored(serialize(coarse)).log).toEqual(coarse.log)
  })

  it('begrenzt den Verlauf und prüft Inhalt, Reihenfolge und Zeitstempel', () => {
    let state = start()
    for (let tick = 0; tick <= logLimit; tick++) {
      state = record({ ...state, ticks: tick }, 'arrival', 'lyra', 'imperium')
    }
    expect(state.log).toHaveLength(logLimit)
    expect(state.log[0]?.tick).toBe(1)
    expect(restored(serialize(state))).toEqual(state)
    const entry = state.log[0]!
    for (const log of [[...state.log, state.log.at(-1)], [entry, { ...entry, tick: 0 }],
      [{ ...entry, tick: state.ticks + 1 }], [{ ...entry, kind: '<script>' }], [{ ...entry, side: 'neutral' }],
      [{ ...entry, planet: 'unbekannt' }]]) {
      const file = { format: 'imperium-2d', version, state: { ...state, build: undefined, log } }
      expect(deserialize(JSON.stringify(file), build).ok).toBe(false)
    }
  })
})

describe('Originalexport aus v0.6.0 (c73c7b1)', () => {
  it('übernimmt laufende Aufträge und Flüge und ergänzt nur die neuen Standorte', () => {
    const migrated = restored(JSON.stringify(legacy))
    expect(migrated).toMatchObject({ ...legacy.state, paused: true, log: [] })
    expect(migrated.production.karth).toEqual(start().production.karth)
    expect(migrated.owners.moros).toBe('chaos')
    const arrived = apply(migrated, run, wait(2375))
    expect(arrived.cargo.imperium.helion).toBe(1)
    expect(arrived.production.asterion.buildings).toEqual(['shipyard'])
    expect(arrived.log.map(e => e.kind)).toEqual(['shipyard', 'arrival'])
  })

  it('lehnt lückenhafte oder vermischte Versionen vor der Übernahme ab', () => {
    const old = legacy.state
    for (const patch of [{ owners: { ...old.owners, nivis: undefined } }, { log: [] }, { selected: 'karth' },
      { cargo: { ...old.cargo, chaos: { ...old.cargo.chaos, lyra: 0 } } },
      { flights: [{ ...old.flights[0], to: 'silex', durationMs: 7000 }] }, { requisition: -1 }]) {
      const text = JSON.stringify({ ...legacy, state: { ...old, ...patch } })
      expect(deserialize(text, build).ok).toBe(false)
    }
  })
})
