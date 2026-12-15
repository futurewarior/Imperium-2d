import { describe, expect, it } from 'vitest'
import { chaos } from '../src/data/addons/chaos'
import { imperium } from '../src/data/addons/imperium'
import { capitalOf, objectiveOf, packs, playerOf, register, rivalOf } from '../src/data/addons/registry'
import { planetIds } from '../src/data/sector'
import { deserialize, serialize } from '../src/persistence/format'
import { outcome } from '../src/sim/campaign'
import { buildTicks, dailyIncome, siteRule } from '../src/sim/charters'
import { dispatch, type Command } from '../src/sim/commands'
import { fleetAt, groundAt, shipsAt } from '../src/sim/orbit'
import { replay } from '../src/sim/rounds'
import { initialState, type GameState } from '../src/sim/state'
import { act, chaosAtHelion, play, stop, wait } from './scenario'
import sample from './fixtures/paket-d.json' with { type: 'json' }

const build = { version: '2.3.0', commit: 'fixture' }
const start = initialState(build, 'chaos')
const ready = chaosAtHelion()
const move = act(ready, { type: 'beginMove' }, { type: 'previewMove', to: 'asterion' }, { type: 'setCargo', count: 2 })
const flight = act(move, { type: 'sendFleet' })
const orbit = act(flight, play, wait(8000))
const resolve = (id: number) => ({ type: 'resolveBattle', id } as const)
const close = (id: number) => ({ type: 'closeBattle', id } as const)
const land = { type: 'land', planet: 'asterion' } as const

function roundtrip(state: GameState) {
  const result = deserialize(serialize(state), build)
  expect(result).toEqual({ ok: true, state: { ...state, paused: true } })
}
function reject(state: GameState, cmd: Command) {
  const result = dispatch(state, cmd)
  expect(result.ok).toBe(false)
  expect(result.state).toBe(state)
}

describe('Paket D · Fraktionspakete und Vespera', () => {
  it('registriert ein drittes Datenpaket und verweigert unvollständige oder mehrdeutige Einträge', () => {
    const extra = { ...chaos, id: 'pack-probe', identity: { ...chaos.identity, short: 'Probe', color: '#b5db78' },
      emblem: 'M1 1L12 23L23 1Z', units: { ...chaos.units, ship: { ...chaos.units.ship, cost: 31 } } } as const
    expect(() => register([])).toThrow()
    const db = register([imperium, chaos, extra])
    expect(db['pack-probe'].units.ship.cost).toBe(31)
    expect(db.chaos.units.ship.cost).toBe(30)
    for (const bad of [chaos, { ...extra, id: 'neutral' }, { ...extra, rival: 'unknown' },
      { ...extra, rival: 'chaos' }, { ...extra, stories: { ...extra.stories, ship: '' } },
      { ...extra, sites: { ...extra.sites, moros: null } }, { ...extra, identity: imperium.identity }]) {
      expect(() => register([imperium, chaos, bad])).toThrow()
    }
  })

  it('ordnet alte v4-Partien weiter dem Imperium zu und trennt Spieler von Startposition', () => {
    const old = initialState(build)
    expect(playerOf(old)).toBe('imperium')
    expect(JSON.parse(serialize(old)).state).not.toHaveProperty('player')
    expect(start.owners).toEqual(old.owners)
    expect(start).toMatchObject({ player: 'chaos', selected: 'varkos', paused: true, requisition: 100 })
    expect([capitalOf(start), objectiveOf(start), rivalOf(start)]).toEqual(['varkos', 'asterion', 'imperium'])
    expect(planetIds.filter(id => siteRule(start, id))).toHaveLength(7)
    expect(siteRule(start, 'asterion')).toBeNull()
    expect(fleetAt(start, 'moros').total).toBe(1)
    expect(shipsAt(start, 'karth')).toBe(0)
    roundtrip(start)
    roundtrip(old)
  })

  it('reserviert die Chaos-Kosten in Pause und erlaubt keine Befehle im Namen des Gegners', () => {
    const order = { type: 'order', planet: 'varkos', product: 'elite', id: 1 } as const
    const next = act(start, order)
    expect(next.requisition).toBe(66)
    expect(act(next, wait(60000))).toBe(next)
    expect(act(next, play, wait(5999)).production.varkos.queue[0]?.elapsedTicks).toBe(5)
    expect(groundAt(act(next, play, wait(6000)), 'varkos').medium).toBe(1)
    reject(next, order)
    reject(start, { ...order, planet: 'karth', product: 'ship', ai: true } as Command)
    reject(act(start, { type: 'select', id: 'asterion' }), { type: 'beginMove' })
    reject(start, { type: 'charter', planet: 'asterion', choice: 'tithe', id: 1 })
    roundtrip(next)
  })

  it('trennt Wirtschaft, Zehnt und KI-Budget auch beim Rollenwechsel', () => {
    const both = act(start, { type: 'charter', planet: 'varkos', choice: 'tithe', id: 1 },
      { type: 'charter', planet: 'moros', choice: 'industry', id: 2 })
    expect(buildTicks(both, 'chaos', 'cruiser')).toBe(8)
    expect(buildTicks(both, 'imperium', 'cruiser')).toBe(9)
    expect(dailyIncome(both)).toBe(13)
    const next = act(both, play, wait(30000))
    expect(next.requisition).toBe(119)
    expect(next.production.karth.queue[0]?.product).toBe('garrison')
    expect(next.production.moros.queue).toHaveLength(0)
    expect(next.lastDebitId).toBe(2)
    roundtrip(next)
  })

  it('spielt die Testpartie bis zum Sieg, mit separater Eroberung und reproduzierbaren v4-Runden', () => {
    expect(JSON.parse(serialize(ready))).toEqual(sample)
    expect(ready).toMatchObject({ selected: 'helion', ticks: 62, paused: true, requisition: 32 })
    expect(flight.flights[0]).toMatchObject({ faction: 'chaos', troops: 2, ships: 2 })
    expect(orbit.battle).toMatchObject({ attacker: 'chaos', defender: 'imperium', kind: 'orbit' })
    expect(orbit.paused).toBe(true)
    const first = act(orbit, { type: 'playRound', id: 2, turn: 1, order: { source: 'cruiser', target: 'ship', skill: 'guard' } })
    const combat = replay(first.battle!, playerOf(first))!
    expect(combat.rounds[0]!.chaos.order.source).toBe('cruiser')
    expect(combat.rounds[0]!.imperium.blocked).toBe(true)
    expect(combat.board.chaos.reserve).toBe(false)
    expect(first.owners.asterion).toBe('imperium')
    const won = first.battle?.report ? first : act(first, resolve(2))
    expect(won.battle?.report?.winner).toBe('chaos')
    const landing = act(won, close(2), land)
    expect(outcome(landing)).toBeNull()
    const result = act(landing, { type: 'playRound', id: 3, turn: 1, order: { source: 'elite', target: 'troop', skill: 'guard' } })
    const victory = result.battle?.report ? result : act(result, resolve(3))
    expect(outcome(victory)).toBe('victory')
    expect(victory.owners.asterion).toBe('chaos')
    const done = act(victory, close(3))
    reject(done, play)
    for (const game of [ready, move, flight, orbit, first, won, landing, victory, done]) roundtrip(game)
  })

  it('behandelt imperiale Angriffe über Nivis und eine verlorene Hauptstadt korrekt', () => {
    const empty = act(start, { type: 'beginMove' }, { type: 'previewMove', to: 'helion' },
      { type: 'setCargo', count: 1 }, { type: 'sendFleet' })
    const contact = act(empty, play, wait(120000))
    expect(contact.battle).toMatchObject({ planet: 'varkos', kind: 'orbit', attacker: 'imperium', defense: 0 })
    const landing = act(contact, resolve(1), close(1), play, wait(10000))
    expect(landing.battle).toMatchObject({ planet: 'varkos', kind: 'ground', attacker: 'imperium' })
    const lost = act(landing, resolve(2))
    expect(outcome(lost)).toBe('defeat')
    expect(dailyIncome(lost)).toBe(0)
    for (const game of [contact, landing, lost, act(lost, close(2))]) roundtrip(game)
  })

  it('wehrt einen Angriff mit der tatsächlich gewählten Fraktion ab', () => {
    const contact = act(start, { type: 'order', id: 1, planet: 'varkos', product: 'shipyard' },
      play, wait(8000), stop, { type: 'order', id: 2, planet: 'varkos', product: 'ship' }, play, wait(110000))
    const duel = act(contact, { type: 'playRound', id: 1, turn: 1,
      order: { source: 'ship', target: 'ship', skill: 'guard' } })
    expect(duel.battle?.attacker).toBe('imperium')
    expect(replay(duel.battle!, 'chaos')?.rounds[0]?.imperium.blocked).toBe(true)
    roundtrip(duel)
    expect(act(duel, resolve(1)).battle?.report?.winner).toBe('chaos')
    // Without the second ship, simultaneous losses favour the attacking Imperial fleet.
    const tie = act(start, play, wait(110000), { type: 'playRound', id: 1, turn: 1,
      order: { source: 'ship', target: 'ship', skill: 'guard' } }, resolve(1))
    expect(tie.battle?.report?.winner).toBe('imperium')
    roundtrip(tie)
  })

  it('weist unbekannte Fraktionen und widersprüchliche Aufträge zurück', () => {
    for (const player of ['neutral', '', 'constructor', null, { id: 'chaos' }, 'imperium']) {
      const file = { ...sample, state: { ...sample.state, player } }
      expect(deserialize(JSON.stringify(file), build).ok).toBe(false)
    }
    const a = act(start, play, wait(81000), stop)
    expect(a.flights[0]).toMatchObject({ from: 'asterion', to: 'nivis', faction: 'imperium' })
    expect(packs[playerOf(a)].units.walker.name).toBe('Malmer')
    roundtrip(a)
  })
})
