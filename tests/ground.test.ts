import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { landingForces, stationed } from '../src/render/groundForces'
import { dispatch, type Command } from '../src/sim/commands'
import { setGround, setOrbit } from '../src/sim/orbit'
import { classicState, initialState, type GameState } from '../src/sim/state'

const build = { version: '1.4.0', commit: 'a77e1f2' }

function apply(state: GameState, command: Command) {
  const result = dispatch(state, command)
  if (!result.ok) throw new Error(result.reason)
  return result.state
}

function positions(state: GameState) {
  if (!state.battle) throw new Error('Kontakt fehlt')
  return landingForces(state.battle, stationed(state, state.battle.planet))
}

describe('Bodentrupps und Garnisonen', () => {
  it('zeichnet nur fertiggestellte Garnisonen und erfindet keine Besatzung', () => {
    const start = initialState(build)
    expect(stationed(start, 'helion')).toBeNull()
    const empty = setGround(start, 'asterion', 0)
    const order = apply(empty, { type: 'order', planet: 'asterion', product: 'garrison', id: 1 })
    expect(stationed(order, 'asterion')).toBeNull()
    const run = apply(order, { type: 'pause', paused: false })
    const pending = apply(run, { type: 'advance', elapsedMs: 5999 })
    expect(stationed(pending, 'asterion')).toBeNull()
    const built = apply(pending, { type: 'advance', elapsedMs: 1 })
    expect(stationed(built, 'asterion')).toEqual({ side: 'imperium', troops: 0, garrison: true })
  })

  it('trennt Truppen im Orbit von einer unverteidigten Landung auf neutralem Boden', () => {
    const arrival = setOrbit(classicState(build), 'nivis', 'imperium', 1, 2)
    expect(stationed(arrival, 'nivis')).toBeNull()
    const landing = apply(arrival, { type: 'land', planet: 'nivis' })
    expect(positions(landing)).toEqual({ attack: { side: 'imperium', troops: 2, garrison: false }, defense: null })
  })

  it.each([1, 2])('behält nach der Landung mit %i Trupps nur Überlebende und den Gebäudebesitzer im Bild', count => {
    // Exported immediately after the orbital battle on Varkos in 4bd5801.
    const save = readFileSync('tests/fixtures/v1.3.0.json', 'utf8')
    const loaded = deserialize(save, build)
    if (!loaded.ok) throw new Error(loaded.reason)
    const { rosters, chaosOrders, ...migrated } = JSON.parse(serialize(loaded.state)).state
    expect(migrated).toEqual(JSON.parse(save).state)
    expect(chaosOrders).toBe(0)
    expect(rosters.varkos.ground).toEqual({ medium: 0, heavy: 0 })
    const arrival = setOrbit(loaded.state, 'varkos', 'imperium', 1, count)
    const landing = apply(arrival, { type: 'land', planet: 'varkos' })
    const defenders = { side: 'chaos', troops: 1, garrison: true }
    expect(positions(landing)).toEqual({
      attack: { side: 'imperium', troops: count, garrison: false }, defense: defenders,
    })
    const report = apply(landing, { type: 'resolveBattle', id: landing.lastBattleId })
    const before = serialize(report)
    expect(positions(report)).toEqual(count === 2
      ? { attack: { side: 'imperium', troops: 1, garrison: true }, defense: null }
      : { attack: null, defense: defenders })
    expect(serialize(report)).toBe(before)
  })
})
