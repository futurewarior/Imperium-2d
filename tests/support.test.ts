import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { dispatch, type Command } from '../src/sim/commands'
import { plannedTroops, type Flight } from '../src/sim/movement'
import { setGround, setOrbit } from '../src/sim/orbit'
import { classicState, type GameState } from '../src/sim/state'
import { landingBalance, supportRoutes } from '../src/sim/support'
import { landingForecast, landingPreview, landingSites, reportSupport, routeAdvice } from '../src/ui/tactics'

const build = { version: '1.11.0', commit: 'd608f96' }
const first = classicState(build)
const launch = { type: 'sendFleet' } as const
const resume = { type: 'pause', paused: false } as const
const pause = { type: 'pause', paused: true } as const
const wait = (elapsedMs: number) => ({ type: 'advance', elapsedMs } as const)
const help = { type: 'previewSupport', from: 'karth', to: 'helion' } as const

function apply(state: GameState, ...orders: Command[]) {
  return orders.reduce((before, order) => {
    const result = dispatch(before, order)
    if (!result.ok) throw new Error(result.reason)
    return result.state
  }, state)
}

const empty = apply(first, { type: 'beginMove' }, { type: 'previewMove', to: 'helion' }, launch,
  resume, wait(8000), pause, { type: 'select', id: 'helion' })

describe('Landungsvorschau für anfliegende Flotten', () => {
  const orbit = setOrbit(setOrbit(first, 'varkos', 'chaos', 0, 0), 'varkos', 'imperium', 1, 0)
  const lyra: Flight = {
    id: 1, faction: 'imperium', from: 'lyra', to: 'varkos', troops: 1, ships: 1, durationMs: 7000, remainingMs: 2100,
  }
  const helion: Flight = { ...lyra, id: 2, from: 'helion', durationMs: 12000, remainingMs: 2700 }
  const enemy: Flight = { ...lyra, id: 3, from: 'moros', faction: 'chaos', durationMs: 6000, troops: 0 }

  it('findet die erste ausreichende Gruppe und zählt weder spätere noch fremde Ziele vorzeitig', () => {
    const later = { ...lyra, id: 4, remainingMs: 6000 }
    const state = { ...orbit, flights: [later, helion, { ...lyra, id: 5, to: 'karth' as const }, lyra] }
    const snapshot = structuredClone(state)
    expect(landingForecast(state, 'varkos')).toMatchObject({
      kind: 'advantage', remainingMs: 2700, balance: { aboard: 2, defenders: 1, missing: 0 },
      flights: [lyra, helion, later],
    })
    expect(landingForecast({ ...state, flights: [lyra, { ...helion, troops: 0 }] }, 'varkos'))
      .toMatchObject({ kind: 'short', balance: { aboard: 1, missing: 1 } })
    expect(landingForecast({ ...state, flights: [{ ...lyra, troops: 0 }] }, 'varkos').kind).toBe('unchanged')
    expect(state).toEqual(snapshot)
  })

  it('zählt gleichzeitige Transporte zusammen und warnt bei gleichzeitigem Feindkontakt unabhängig von der ID', () => {
    const pair = [lyra, { ...helion, remainingMs: lyra.remainingMs }]
    expect(landingForecast({ ...orbit, flights: pair }, 'varkos'))
      .toMatchObject({ kind: 'advantage', remainingMs: 2100, balance: { aboard: 2 } })
    for (const id of [1, 9]) {
      const flights = [{ ...lyra, id: 4, troops: 2 }, { ...enemy, id }]
      expect(landingForecast({ ...orbit, flights }, 'varkos')).toMatchObject({ kind: 'contact', remainingMs: 2100 })
    }
  })

  it('unterscheidet Kontakte vor und nach der entscheidenden Ankunft trotz gleicher gerundeter Sekunde', () => {
    const forecast = (remainingMs: number) => landingForecast({
      ...orbit, speed: 2, flights: [lyra, helion, { ...enemy, remainingMs }],
    }, 'varkos')
    expect(forecast(2699)).toMatchObject({ kind: 'contact', remainingMs: 2699 })
    expect(forecast(2701)).toMatchObject({ kind: 'advantage', remainingMs: 2700 })
  })
})

describe('Gehaltene Orbits und Landungsvorschau', () => {
  const land = { type: 'land', planet: 'varkos' } as const
  const resolve = { type: 'resolveBattle', id: 1 } as const
  const close = { type: 'closeBattle', id: 1 } as const
  const cleared = setOrbit(first, 'varkos', 'chaos', 0, 0)

  it('unterscheidet leere und umkämpfte Orbits und wartet auf die tatsächliche Ankunft', () => {
    expect(landingSites(empty)).toEqual(['helion'])
    expect(landingPreview(empty, 'helion')).toBeNull()
    const contested = setOrbit(setOrbit(empty, 'helion', 'imperium', 1, 1), 'helion', 'chaos', 1, 0)
    expect(landingSites(contested)).toEqual([])
    expect(landingPreview(contested, 'helion')).toBeNull()
    const sent = apply(empty, help, launch, wait(60000))
    expect(dispatch(sent, { type: 'land', planet: 'helion' }).ok).toBe(false)
    expect(landingPreview(sent, 'helion')).toBeNull()
    const near = apply(sent, resume, wait(6999))
    expect(landingPreview(near, 'helion')).toBeNull()
    const ready = apply(near, wait(1), pause)
    expect(landingPreview(ready, 'helion')).toMatchObject({ winner: 'imperium', survivors: 1 })
  })

  it.each([[1, 'chaos', 1], [2, 'imperium', 1], [4, 'imperium', 3]] as const)(
    'sagt bei %i Trupps die Überlebenden voraus und ändert keinen Spielwert', (count, winner, survivors) => {
      const state = setOrbit(cleared, 'varkos', 'imperium', 1, count)
      const before = structuredClone(state)
      const preview = landingPreview(state, 'varkos')
      expect(preview).toMatchObject({ winner, survivors })
      expect(state).toEqual(before)
      const report = apply(state, land, resolve)
      expect(report.battle?.report).toEqual({ ...preview, cargoLost: 0 })
      expect(landingSites(report)).toEqual([])
      if (winner === 'imperium') expect(reportSupport(report)).toBeNull()
    })

  it('hält den leeren Orbit in v4 erreichbar und sperrt eine weitere Landung ohne Trupps', () => {
    const report = apply(setOrbit(cleared, 'varkos', 'imperium', 1, 1), land, resolve)
    expect(reportSupport(report)).toBe('2 Trupps fehlen zum Vorteil')
    const state = apply(report, close, wait(30000))
    expect(state.paused).toBe(true)
    expect(landingSites(state)).toEqual(['varkos'])
    expect(landingPreview(state, 'varkos')).toBeNull()
    expect(dispatch(state, land)).toMatchObject({ ok: false, state })
    expect(deserialize(serialize(state), build)).toMatchObject({ ok: true, state })
  })
})

describe('Verstärkung bei einer Landung', () => {
  it('bereitet nur eine normale, änderbare v4-Verlegung vor und startet nie beim Prüfen', () => {
    const snapshot = structuredClone(empty)
    const preview = apply(empty, help)
    expect(preview).toEqual(apply(empty, { type: 'select', id: 'karth' }, { type: 'beginMove' },
      { type: 'previewMove', to: 'helion' }, { type: 'setCargo', count: 1 }))
    expect(empty).toEqual(snapshot)
    expect(apply(preview, wait(90000))).toBe(preview)
    expect(preview.flights).toHaveLength(0)
    expect(preview.production.karth.units.troop).toBe(1)
    expect(deserialize(serialize(preview), build)).toMatchObject({ ok: true, state: preview })
    const changed = apply(preview, { type: 'setCargo', count: 0 })
    expect(plannedTroops(changed)).toBe(0)
    expect(apply(changed, { type: 'cancelMove' })).toEqual({ ...empty, selected: 'karth' })
    const sent = apply(preview, launch, wait(30000))
    expect(sent.flights).toMatchObject([{ troops: 1, remainingMs: 7000 }])
    expect(landingBalance(sent, 'helion').aboard).toBe(0)
    const near = apply(sent, { type: 'speed', speed: 2 }, resume, wait(3499))
    expect(landingBalance(near, 'helion').aboard).toBe(0)
    expect(landingBalance(apply(near, wait(1)), 'helion').aboard).toBe(1)
  })

  it('ordnet direkte Routen nach Dauer und trennt vorhandene Fracht vom nötigen Zustieg', () => {
    const orbit = setOrbit(empty, 'helion', 'imperium', 1, 1)
    const lyra = setOrbit(orbit, 'lyra', 'imperium', 1, 2)
    const capturedOrbit = setOrbit(setOrbit(lyra, 'varkos', 'chaos', 0, 0), 'varkos', 'imperium', 1, 1)
    const state = { ...capturedOrbit, selected: 'varkos' } as const
    expect(supportRoutes(state, 'varkos').map(r => r.from)).toEqual(['lyra', 'helion'])
    const preview = apply(state, { type: 'previewSupport', from: 'lyra', to: 'varkos' })
    expect(preview.plan?.troopsToLoad).toBe(0)
    expect(plannedTroops(preview)).toBe(2)
    expect(routeAdvice(preview)?.text).toBe('Boden 3:1 · Vorteil')
    const reserves = setGround(empty, 'karth', 4)
    expect(apply(reserves, help).plan?.troopsToLoad).toBe(1)
    expect(supportRoutes(setGround(empty, 'karth', 0), 'helion')).toHaveLength(0)
  })

  it('trennt eine noch reisende Verstärkung im Bericht von der aktuellen Landestärke', () => {
    const withCargo = { type: 'setCargo', count: 1 } as const
    const begin = { type: 'beginMove' } as const
    const varkos = { type: 'previewMove', to: 'varkos' } as const
    const contact = apply(first, begin, { type: 'previewMove', to: 'helion' }, withCargo, launch,
      { type: 'select', id: 'karth' }, begin, { type: 'previewMove', to: 'lyra' }, withCargo, launch,
      resume, wait(10000), { type: 'select', id: 'helion' }, begin, varkos, launch,
      wait(6000), { type: 'select', id: 'lyra' }, begin, varkos, launch, wait(6000))
    expect(reportSupport(contact)).toBeNull()
    const report = apply(contact, { type: 'resolveBattle', id: 1 })
    expect(reportSupport(report)).toBe('1 Trupp im Anflug aus Lyra · 1 s')
    expect(landingBalance(report, 'varkos')).toEqual({ aboard: 1, defenders: 1, missing: 1 })
    const closed = apply(report, { type: 'closeBattle', id: 1 }, wait(10000))
    expect(closed.flights[0]?.remainingMs).toBe(1000)
    expect(landingPreview(closed, 'varkos')).toMatchObject({ winner: 'chaos', survivors: 1 })
    const reinforced = apply(closed, resume, wait(1000))
    expect(landingBalance(reinforced, 'varkos').missing).toBe(0)
    expect(landingPreview(reinforced, 'varkos')).toMatchObject({ winner: 'imperium', survivors: 1 })
  })

  it('verwirft veraltete, falsche und blockierte Routen ohne Teiländerung', () => {
    for (const [state, command] of [
      [first, help], [empty, { ...help, to: 'lyra' }], [empty, { ...help, from: 'moros' }],
      [empty, { ...help, from: 'asterion' }], [apply(empty, { type: 'beginMove' }), help],
      [setGround(empty, 'karth', 0), help], [setOrbit(empty, 'helion', 'chaos', 1, 0), help],
      [apply(empty, resume, wait(92000)), help],
    ] as const) {
      const result = dispatch(state, command)
      expect(result.ok).toBe(false)
      expect(result.state).toBe(state)
    }
  })
})
