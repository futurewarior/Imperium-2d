import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { readSave } from '../src/persistence/files'
import { format, version } from '../src/persistence/schema'
import { autosave, type StoragePort } from '../src/persistence/storage'
import { dispatch, type Command } from '../src/sim/commands'
import { classicState, type GameState } from '../src/sim/state'
import legacy from './fixtures/v1.0.0.json' with { type: 'json' }

const build = { version: '0.6.0', commit: 'a77e1f2' }
const first = classicState(build)
const run = { type: 'pause', paused: false } as const
const wait = (elapsedMs: number) => ({ type: 'advance', elapsedMs } as const)
const resolve = (id: number) => ({ type: 'resolveBattle', id } as const)
const close = (id: number) => ({ type: 'closeBattle', id } as const)
const begin = { type: 'beginMove' } as const
const helion = { type: 'previewMove', to: 'helion' } as const
const load = { type: 'setCargo', count: 1 } as const
const send = { type: 'sendFleet' } as const
const shipyard = { type: 'order', id: 1, planet: 'asterion', product: 'shipyard' } as const
const garrison = { ...shipyard, id: 2, product: 'garrison' } as const

function apply(state: GameState, ...actions: Command[]): GameState {
  return actions.reduce((current, action) => {
    const next = dispatch(current, action)
    if (!next.ok) throw new Error(next.reason)
    return next.state
  }, state)
}

function reload(state: GameState): GameState {
  const reloaded = deserialize(serialize(state), build)
  if (!reloaded.ok) throw new Error(reloaded.reason)
  expect(reloaded.state).toEqual({ ...state, paused: true })
  return reloaded.state
}

const travel = apply(first, shipyard, garrison, run, wait(275), begin, helion, load, send, wait(3100))
const contact = apply(first, run, wait(100000))
const report = apply(contact, resolve(1))

describe('Versionierte Spielstände', () => {
  it('übernimmt die Vorschau aus v1.0.0 und speichert danach eine Teilmenge', () => {
    const old = deserialize(JSON.stringify(legacy), build)
    if (!old.ok) throw new Error(old.reason)
    expect(old.state.plan).toEqual({ from: 'asterion', to: 'helion', ships: 1, troopsToLoad: 2 })
    const reduced = reload(apply(old.state, load))
    expect(reduced.production.asterion.units.troop).toBe(2)
    const sent = reload(apply(reduced, send))
    expect(sent.flights[0]?.troops).toBe(1)
    expect(sent.production.asterion.units.troop).toBe(1)
    const off = { ...legacy.state.plan, loadCargo: false }
    const unchecked = deserialize(JSON.stringify({ ...legacy, state: { ...legacy.state, plan: off } }), build)
    expect(unchecked).toMatchObject({ ok: true, state: { plan: { troopsToLoad: 0 } } })
  })

  it('verwirft zu große, vermischte und unvollständige Transportpläne', () => {
    const { state } = legacy
    const route = { from: 'asterion', to: 'helion', ships: 1 }
    const plan = { ...route, troopsToLoad: 1 }
    for (const bad of [state.plan, { ...plan, to: null }, { ...plan, loadCargo: true }, route,
      ...[true, null, '1', 1.5, -1, 3].map(troopsToLoad => ({ ...route, troopsToLoad }))]) {
      invalid(JSON.stringify({ format, version, state: { ...state, plan: bad } }))
    }
    for (const bad of [plan, { ...state.plan, loadCargo: 1 }, { ...state.plan, to: null }]) {
      invalid(JSON.stringify({ ...legacy, state: { ...state, plan: bad } }))
    }
  })

  it('trennt Spielversion und Formatversion und übernimmt die Identität des ladenden Builds', () => {
    const other = { version: '0.6.1', commit: 'a8b7c6d' }
    const text = serialize(first)
    expect(text).not.toContain(build.commit)
    expect(JSON.parse(text)).toMatchObject({ format: 'imperium-2d', version: 4 })
    expect(deserialize(text, other)).toEqual({ ok: true, state: classicState(other) })
  })

  it('erhält angebrochene Ticks, zwei Bauaufträge und eine zwischen Ticks gestartete Reise bei 2×', () => {
    const fast = apply(travel, { type: 'speed', speed: 2 })
    expect(fast).toMatchObject({ ticks: 3, remainderMs: 375, requisition: 30, lastDebitId: 2 })
    expect(fast.flights[0]).toMatchObject({ remainingMs: 4900, troops: 1 })
    const saved = reload(fast)
    expect(apply(saved, wait(60000))).toBe(saved)
    expect(dispatch(saved, shipyard).ok).toBe(false)
    const before = apply(saved, run, wait(2449))
    expect(before.production.asterion.buildings).toEqual(['shipyard'])
    expect(before.flights[0]?.remainingMs).toBe(2)
    const after = apply(before, wait(1))
    expect(after.cargo.imperium.helion).toBe(1)
    expect(after).toEqual(apply(fast, wait(2450)))
    expect(apply(after, wait(5500))).toEqual(apply(fast, wait(7950)))
  })

  it('behält eine unbestätigte Vorschau ohne vorzeitiges Einschiffen', () => {
    const plan = reload(apply(first, begin, helion, load))
    expect(plan.production.asterion.units.troop).toBe(1)
    expect(plan.flights).toHaveLength(0)
    expect(apply(plan, send).flights[0]?.troops).toBe(1)
  })

  it('erhält beide KI-Flüge, den Orbitkontakt und den Bericht ohne zweite Auswertung', () => {
    const invasion = reload(apply(first, run, wait(82000)))
    const second = reload(apply(invasion, run, wait(10500)))
    expect(second.flights[0]?.to).toBe('asterion')
    expect(reload(apply(second, run, wait(7500)))).toEqual(contact)
    const orbital = reload(apply(reload(contact), resolve(1)))
    expect(dispatch(orbital, resolve(1)).ok).toBe(false)
    expect(orbital.owners.asterion).toBe('imperium')
    expect(orbital.chaosVisitors.asterion).toBe(1)
    const ground = reload(apply(orbital, close(1), run, wait(10000)))
    const defended = reload(apply(ground, resolve(2)))
    expect(dispatch(defended, resolve(2)).ok).toBe(false)
    expect(apply(defended, close(2)).paused).toBe(true)
  })

  it('stellt zwei gleichzeitige Kontakte mitsamt Bericht und Reihenfolge wieder her', () => {
    const opposite = apply(first, begin, helion, load, send, run, wait(88000),
      { type: 'select', id: 'helion' }, begin, { type: 'previewMove', to: 'varkos' }, send, wait(12000))
    const current = reload(opposite)
    expect(current.battle?.planet).toBe('asterion')
    expect(current.pendingBattles.map(b => b.planet)).toEqual(['varkos'])
    const firstReport = reload(apply(current, resolve(1)))
    const other = reload(apply(firstReport, close(1)))
    expect(other.battle?.planet).toBe('varkos')
    expect(dispatch(other, resolve(1)).ok).toBe(false)
    expect(reload(apply(other, resolve(2), close(2))).pendingBattles).toHaveLength(0)
  })

  it('bewahrt Bodenbesitz, Schiffe, Bauplätze und Verluste nach einer Eroberung', () => {
    const fleet = apply(first, garrison, run, wait(6000),
      { type: 'order', planet: 'asterion', product: 'troop', id: 3 }, wait(4000), begin, helion,
      { type: 'setCargo', count: 2 }, send, wait(8000))
    const destination = apply(fleet, { type: 'select', id: 'helion' }, begin,
      { type: 'previewMove', to: 'varkos' }, send, wait(12000), resolve(1), close(1))
    const ground = reload(apply(reload(destination), { type: 'land', planet: 'varkos' }))
    const taken = reload(apply(ground, resolve(2)))
    expect(taken.production.varkos).toMatchObject({ units: { ship: 1, troop: 1 }, buildings: ['garrison'] })
    expect(taken.owners.varkos).toBe('imperium')
    expect(taken.battle?.report?.attackerLosses).toBe(1)
    expect(reload(apply(taken, close(2))).battle).toBeNull()
  })
})

function invalid(text: string) {
  const loaded = deserialize(text, build)
  expect(loaded.ok).toBe(false)
  if (!loaded.ok) expect(loaded.reason).toMatch(/\S/)
}

// Mutate the wire format directly so the exporter cannot strip invalid fields.
function invalidTravel(patch: Record<string, unknown>) {
  const { build: _build, ...state } = travel
  invalid(JSON.stringify({ format, version, state: { ...state, ...patch } }))
}

describe('Strenge Eingabeprüfung vor der Übernahme', () => {
  it('verwirft defektes JSON, andere Formate, Versionswechsel und zusätzliche Schlüssel', () => {
    const text = serialize(travel)
    for (const candidate of ['{', 'null', '[]', '{}', text.slice(0, -1), text.replace('imperium-2d', 'anders'),
      text.replace('"version":' + version, '"version":99'), text.replace('"version":' + version, '"version":"3"'),
      text.replace('"version":' + version, '"version":1'),
      text.replace('"state":', '"__proto__":{},"state":')]) invalid(candidate)
  })

  it('verwirft fehlerhafte Felder, unbekannte Planeten und unmögliche Werte ohne Typumwandlung', () => {
    for (const patch of [
      { selected: 'constructor' }, { selected: undefined }, { paused: 'false' }, { speed: 3 }, { ticks: -1 },
      { ticks: Number.MAX_SAFE_INTEGER }, { remainderMs: 1000 }, { requisition: -1 }, { requisition: 5.3 },
      { requisition: 9999 }, { build }, { owners: { ...travel.owners, helion: 'eldar' } },
      { owners: { ...travel.owners, helion: undefined } }, { chaosVisitors: null }, { production: [] },
      { lastFlightId: 0 }, { lastDebitId: 1 }, { cargo: { ...travel.cargo, imperium: { ...travel.cargo.imperium, helion: 1 } } },
    ]) invalidTravel(patch)
  })

  it('prüft Voraussetzungen, Bauplätze, Fortschritte, Auftrags-IDs und Warteposition', () => {
    const site = travel.production.asterion
    const [a, b] = site.queue
    for (const patch of [
      { buildings: ['shipyard'] }, { buildings: ['garrison', 'garrison'] }, { buildings: ['ship'] },
      { queue: [{ ...a, product: 'ship' }] }, { queue: [{ ...a, elapsedTicks: 8 }] },
      { queue: [a, a] }, { queue: [b, a] }, { queue: [a, { ...b, elapsedTicks: 1 }] },
      { queue: [{ ...a, product: 'unknown' }] }, { units: { troop: 1, ship: -1 } },
    ]) invalidTravel({ production: { ...travel.production, asterion: { ...site, ...patch } } })
  })

  it('prüft Flug-IDs, Warp-Routen, Restzeiten, Ladung und laufende Gefechte', () => {
    const flight = travel.flights[0]!
    for (const patch of [{ to: 'varkos' }, { remainingMs: 0 }, { remainingMs: 8001 },
      { durationMs: 9999 }, { ships: 0 }, { troops: -1 }, { id: 2 }, { remainingMs: 0.1 }]) {
      invalidTravel({ flights: [{ ...flight, ...patch }] })
    }
    invalidTravel({ flights: [flight, flight] })
    invalid(serialize({ ...contact, battle: null }))
    invalid(serialize({ ...contact, paused: false }))
    invalid(serialize({ ...contact, lastBattleId: 0 }))
    invalid(serialize({ ...contact, pendingBattles: [contact.battle!] }))
    invalid(serialize({ ...report, battle: { ...report.battle!, report: null } }))
    invalid(serialize({ ...report, battle: { ...report.battle!, report: { ...report.battle!.report!, survivors: 2 } } }))
  })

  it('lehnt ungültiges UTF-8 und zu große Dateien ab', async () => {
    for (const bytes of [new Uint8Array([0xff, 0x80]), new Uint8Array(4 * 1024 * 1024 + 1)]) {
      const file = new File([bytes], 'file.json')
      expect((await readSave(file, build)).ok).toBe(false)
    }
  })
})

describe('Automatische Sicherung', () => {
  function memory(value: string | null = null) {
    return { read: () => value, write: (text: string) => { value = text } }
  }

  it('lädt den letzten vollständigen Stand pausiert und erkennt Konflikte mit einem zweiten Tab', () => {
    const port = memory()
    const original = autosave(first, port)
    expect(original.status).toBe('saved')
    original.write(travel)
    const another = autosave(first, port)
    expect(another.initial).toEqual({ ...travel, paused: true })
    expect(another.restored).toBe(true)
    another.write(contact)
    expect(original.write(first)).toBe('conflict')
    expect(port.read()).toBe(serialize(contact))
  })

  it('überschreibt einen unlesbaren Stand erst nach bestätigter Ersetzung', () => {
    const port = memory('defekt')
    const game = autosave(first, port)
    expect(game.initial).toBe(first)
    expect(game.write(travel)).toBe('invalid')
    expect(port.read()).toBe('defekt')
    expect(game.write(travel, true)).toBe('saved')
    expect(port.read()).toBe(serialize(travel))
  })

  it('bleibt bei blockiertem Speicher oder fehlendem Platz spielbar', () => {
    const fail = (): never => { throw new Error('Zugriff blockiert') }
    const ports: StoragePort[] = [{ read: fail, write: fail }, { read: () => null, write: fail }]
    for (const port of ports) {
      const game = autosave(first, port)
      expect(game.initial).toBe(first)
      expect(game.write(travel)).toBe('unavailable')
      expect(reload(travel).flights).toHaveLength(1)
    }
  })
})
