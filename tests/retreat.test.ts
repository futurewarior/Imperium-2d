import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../src/persistence/format'
import { dispatch } from '../src/sim/commands'
import { group } from '../src/sim/formations'
import { setOrbit } from '../src/sim/orbit'
import { retreatOptions, retreatTargets } from '../src/sim/retreat'
import { freshGame, type GameState } from '../src/sim/state'
import { deploy, withdraw } from '../src/sim/volley'
import { flightStatus } from '../src/ui/travel'
import { defendAsterion, siegeVarkos } from './fortScenarios'
import { act, morosContact, play, stop, wait } from './scenario'

const build = { version: '2.9.0', commit: 'test' }
const retreat = { type: 'retreat', id: 1, turn: 2, to: 'asterion' } as const
const close = { type: 'closeBattle', id: 1 } as const
const guard = { type: 'playSiege', id: 1, turn: 1, order: { source: 'ship', target: 'fort', skill: 'guard' } } as const

function contact(storms = false) {
  return act(freshGame(build, 'free', storms), { type: 'beginMove' }, { type: 'previewMove', to: 'nivis' },
    { type: 'setCargo', count: 1 }, { type: 'sendFleet' }, play, wait(10000))
}

function reload(s: GameState) {
  const result = deserialize(serialize(s), s.build)
  if (!result.ok) throw new Error(result.reason)
  expect(result.state).toEqual({ ...s, paused: true })
  return result.state
}

describe('Rückzug im Orbit', () => {
  it('prüft Runde, Gefechtsnummer, eigenes Nachbarsystem und die tatsächliche Orbitkontrolle', () => {
    const start = contact()
    expect(dispatch(start, { ...retreat, turn: 1 })).toMatchObject({ ok: false, state: start })
    const s = reload(act(start, guard))
    expect(retreatOptions(s)).toMatchObject({ turn: 2, targets: ['asterion'], lost: 0 })
    for (const change of [{ id: 2 }, { turn: 1 }, { turn: 3 }, { to: 'helion' }, { to: 'varkos' }, { to: 'karth' }] as const) {
      expect(dispatch(s, { ...retreat, ...change })).toMatchObject({ ok: false, state: s })
    }
    const blocked = setOrbit(s, 'asterion', 'chaos', 1, 0)
    expect(retreatTargets(blocked, 'nivis')).toEqual([])
    expect(dispatch(blocked, retreat).ok).toBe(false)
    expect(dispatch({ ...s, lastFlightId: Number.MAX_SAFE_INTEGER - 1 }, retreat).ok).toBe(false)
  })

  it('schützt das letzte Schiff und seine Ladung bis auf die letzte Millisekunde der Sammelzeit', () => {
    const report = reload(act(contact(), guard, retreat))
    expect(report.battle?.report).toMatchObject({ winner: 'neutral', cargoLost: 0, attackerLosses: 0 })
    expect(report.defenses?.sites.nivis.orbit?.hp).toBe(12)
    expect(dispatch(report, retreat).ok).toBe(false)
    const transit = act(report, close)
    expect(transit.flights[0]).toMatchObject({ ships: 1, troops: 1, durationMs: 13000, retreat: { at: 10000, battleId: 1 } })
    expect(act(transit, wait(13000))).toEqual(transit)
    const holding = reload(act(transit, play, wait(10000), stop))
    expect(flightStatus(holding, holding.flights[0]!).phase).toBe('Sammeln · gesperrt')
    const before = act(holding, play, wait(2999))
    expect(before.production.asterion.units.ship).toBe(0)
    const home = act(before, wait(1))
    expect(home.production.asterion.units).toEqual({ ship: 1, troop: 1 })
    expect(home.flights).toHaveLength(0)
    expect(act(transit, { type: 'speed', speed: 2 }, play, wait(6500))).toEqual({ ...home, speed: 2 })
  })

  it('verliert genau das leichteste noch vorhandene Schiff, unabhängig vom Startbestand', () => {
    for (const [alive, saved] of [
      [group(3, { medium: 1, heavy: 1 }), group(2, { medium: 1, heavy: 1 })],
      [group(2, { medium: 1, heavy: 1 }), group(1, { medium: 0, heavy: 1 })],
      [group(1), group(1)],
    ] as const) {
      const wing = deploy('orbit', 'imperium', alive)
      expect(withdraw('imperium', wing)).toEqual({ fleet: saved, side: 'imperium', lost: alive.total - saved.total })
    }
  })

  it('lässt die Batterie mit den verbliebenen LP weiterkämpfen und zählt die Nachhut einmal', () => {
    const second = act(defendAsterion(), { ...guard, order: { ...guard.order, target: 'ship' } })
    expect(retreatOptions(second)).toMatchObject({ targets: ['karth'], lost: 1, fleet: group(2) })
    const report = reload(act(second, { ...retreat, to: 'karth' }))
    expect(report.battle?.report?.defenderLosses).toBe(1)
    expect(report.flights.at(-1)).toMatchObject({ ships: 2, to: 'karth' })
    expect(report.defenses?.sites.asterion.orbit?.hp ?? 0).toBeLessThan(20)
  })

  it('sperrt den Rückzug bei allein kämpfender Anlage und in jeder Bodenrunde', () => {
    const alone = act(defendAsterion(), { ...guard, order: { ...guard.order, skill: 'salvo', target: 'ship' } })
    expect(retreatOptions(alone)).toMatchObject({ hint: 'keine Schiffe' })
    expect(dispatch(alone, { ...retreat, to: 'karth' }).ok).toBe(false)
    const ground = act(siegeVarkos(), { type: 'resolveBattle', id: 1 }, close, { type: 'land', planet: 'varkos' },
      { type: 'playSiege', id: 2, turn: 1, order: { source: 'troop', target: 'troop', skill: 'salvo' } })
    expect(ground.battle?.kind).toBe('ground')
    expect(dispatch(ground, { ...retreat, id: 2 }).ok).toBe(false)
  })

  it('wertet das offene Duell nur mit einer sicheren Verbindung als Rückzug aus', () => {
    const duel = act(morosContact(), { type: 'playRound', id: 2, turn: 1,
      order: { source: 'cruiser', target: 'ship', skill: 'guard' } })
    expect(retreatOptions(duel)).toMatchObject({ hint: 'kein Ziel' })
    const accessible: GameState = { ...duel, owners: { ...duel.owners, silex: 'imperium' } }
    const result = reload(act(accessible, { ...retreat, id: 2, to: 'silex' }))
    expect(result.battle?.report).toMatchObject({ winner: 'chaos', cargoLost: 0 })
    expect(result.flights.at(-1)).toMatchObject({ troops: 4, to: 'silex' })
  })

  it('verwirft gefälschte Flüge, Nachhut, Bericht und Fracht', () => {
    const report = act(contact(), guard, retreat)
    const flight = report.flights.at(-1)!
    for (const change of [{ ships: 2 }, { troops: 0 }, { durationMs: 10000 }, { faction: 'chaos' }, { remainingMs: 12999 },
      { retreat: { battleId: 2, at: 10000 } }, { retreat: { battleId: 1, at: 9000 } }] as const) {
      expect(deserialize(serialize({ ...report, flights: [{ ...flight, ...change }] }), build).ok).toBe(false)
    }
    const battle = report.battle!
    for (const change of [{ report: null }, { retreat: { to: 'asterion', cargo: group(0) } },
      { report: { ...battle.report!, attackerLosses: 1 } }] as const) {
      expect(deserialize(serialize({ ...report, battle: { ...battle, ...change } }), build).ok).toBe(false)
    }
  })

  it('rekonstruiert eine Expedition mit Warnung im Rückflug und weist eine manipulierte Runde ab', () => {
    const report = reload(act(contact(true), guard, retreat))
    const warning = reload(act(report, close, play, wait(10000)))
    expect(warning.expedition?.warning).toBe(30)
    const end = reload(act(warning, { type: 'acknowledge', start: 30 }, play, wait(3000), stop))
    expect(end.production.asterion.units.ship).toBe(1)
    const e = end.expedition!
    const journal = e.journal.map(j => j.command.type === 'retreat' ? { ...j, command: { ...j.command, turn: 1 } } : j)
    expect(deserialize(serialize({ ...end, expedition: { ...e, journal } }), build).ok).toBe(false)
  })
})
