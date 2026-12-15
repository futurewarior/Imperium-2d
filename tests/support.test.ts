import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { dispatch, type Command } from '../src/sim/commands'
import { plannedTroops } from '../src/sim/movement'
import { setGround, setOrbit } from '../src/sim/orbit'
import { initialState, type GameState } from '../src/sim/state'
import { landingBalance, supportRoutes } from '../src/sim/support'
import { reportSupport, routeAdvice } from '../src/ui/tactics'

const build = { version: '1.11.0', commit: 'd608f96' }
const first = initialState(build)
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

describe('Verstärkung bei einer Landung', () => {
  it('bereitet nur eine normale, änderbare v3-Verlegung vor und startet nie beim Prüfen', () => {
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
    expect(landingBalance(apply(closed, resume, wait(1000)), 'varkos').missing).toBe(0)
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
