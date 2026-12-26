import { describe, expect, it, vi } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { autosave } from '../src/persistence/storage'
import { TICK_MS } from '../src/sim/clock'
import { dispatch } from '../src/sim/commands'
import { simTime } from '../src/sim/objectives'
import { shipsAt } from '../src/sim/orbit'
import { freshGame } from '../src/sim/state'
import { act, play, stop, wait } from './scenario'

const build = { version: '2.9.0', commit: 'fixture' }
const checkpointMs = 7 * TICK_MS + 250

// Beide Aufträge starten bei Tick 0. Die Werft wird im selben Tick fertig, in dem das Schiff ankommt.
function departure(storms = false) {
  return act(freshGame(build, 'free', storms),
    { type: 'order', id: 1, planet: 'asterion', product: 'shipyard' },
    { type: 'beginMove' }, { type: 'previewMove', to: 'helion' }, { type: 'sendFleet' }, play)
}

describe('MT-04.2 · Spielstände und Zeitsprünge', () => {
  it.each([false, true])('erhält Werft und Flug bei Tick 7 + 250 ms · Stürme %s', storms => {
    const initial = act(departure(storms), wait(checkpointMs), stop)
    const raw = serialize(initial)
    expect(JSON.parse(raw)).toMatchObject({ format: 'imperium-2d', version: 4 })
    const loaded = deserialize(raw, build)
    if (!loaded.ok) throw new Error(loaded.reason)

    const state = loaded.state
    expect(Boolean(state.expedition)).toBe(storms)
    expect(state).toMatchObject({ ticks: 7, remainderMs: 250, paused: true })
    expect(state.production.asterion.queue).toMatchObject([{ product: 'shipyard', elapsedTicks: 7 }])
    expect(state.flights).toMatchObject([{ from: 'asterion', to: 'helion', remainingMs: 750 }])
    expect(state).toStrictEqual(initial)
    expect(serialize(state)).toBe(raw)
    expect(act(state, wait(TICK_MS))).toStrictEqual(initial)
  })

  it('verwirft beschädigte Spielstände und schützt den Autosave vor Überschreiben', () => {
    const fresh = freshGame(build)
    const invalidTime = serialize({ ...fresh, remainderMs: TICK_MS })
    for (const raw of ['{corrupt-json', invalidTime]) {
      expect(deserialize(raw, build).ok).toBe(false)
      const write = vi.fn()
      const slot = autosave(fresh, { read: () => raw, write })
      expect(slot.restored).toBe(false)
      expect(slot.initial).toBe(fresh)
      expect(slot.write(fresh)).toBe('invalid')
      expect(write).not.toHaveBeenCalled()
    }
  })

  it('vergleicht Einzelticks, direkte Sprünge und Fortsetzen nach dem Laden bis Tick 8 und 30', () => {
    const running = act(departure(), wait(checkpointMs))
    const loaded = deserialize(serialize(running), build)
    if (!loaded.ok) throw new Error(loaded.reason)
    expect(loaded.state).toStrictEqual(act(running, stop))

    // Eine Millisekunde vor der gemeinsamen Tickgrenze darf noch nichts abgeschlossen sein.
    let resumed = act(loaded.state, play, wait(8 * TICK_MS - checkpointMs - 1))
    expect(resumed.flights[0]?.remainingMs).toBe(1)
    expect(resumed.production.asterion.buildings).not.toContain('shipyard')

    let stepped = departure()
    for (const target of [8, 30]) {
      for (let i = stepped.ticks; i < target; i++) stepped = act(stepped, wait(TICK_MS))
      const targetMs = target * TICK_MS
      const jump = dispatch(departure(), wait(targetMs))
      if (!jump.ok) throw new Error(jump.reason)
      resumed = act(resumed, wait(targetMs - simTime(resumed)))

      expect(stepped).toMatchObject({ ticks: target, remainderMs: 0, paused: false })
      expect(stepped.production.asterion.buildings).toEqual(['shipyard'])
      expect(shipsAt(stepped, 'helion')).toBe(1)
      expect(stepped.log.filter(e => e.tick === 8).map(e => e.kind)).toEqual(['shipyard', 'arrival'])
      const expected = serialize(stepped)
      for (const actual of [jump.state, resumed]) {
        expect(actual).toStrictEqual(stepped)
        expect(serialize(actual)).toBe(expected)
      }
    }
    expect(stepped.chaosOrders).toBe(1)
  })
})
