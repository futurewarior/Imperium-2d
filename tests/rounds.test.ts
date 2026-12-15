import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { ClassId } from '../src/data/classes'
import { deserialize, serialize } from '../src/persistence/format'
import { battleOutcome, forces, type Battle } from '../src/sim/combat'
import { dispatch } from '../src/sim/commands'
import { group } from '../src/sim/formations'
import { cargoAt, fleetAt, groundAt } from '../src/sim/orbit'
import { canDirect, exchange, finishRounds, replay, roundLimit } from '../src/sim/rounds'
import type { GameState } from '../src/sim/state'
import { chooseShot, strength, type Skill } from '../src/sim/volley'
import { act, morosContact, play, wait } from './scenario'

const contact = morosContact()
const orbit = contact.battle!
const fire = (source: ClassId, target: ClassId, skill: Skill = 'salvo') => ({ source, target, skill })
const focus = fire('ship', 'battleship', 'guard')
const first = { type: 'playRound', id: 2, turn: 1, order: focus } as const
const finish = { type: 'resolveBattle', id: 2 } as const
const close = { type: 'closeBattle', id: 2 } as const
const progress = act(contact, first)
const victory = act(progress, finish)
const landing = act(victory, close, { type: 'land', planet: 'moros' })

function roundtrip(state: GameState) {
  const serialized = serialize(state)
  expect(JSON.parse(serialized).version).toBe(4)
  expect(deserialize(serialized, state.build)).toEqual({ ok: true, state })
}

describe('Paket B · Gefechtsrunden', () => {
  it('erreicht die Testpartie aus einem regulären v4-Spiel und lässt die Sofortauswertung unverändert', () => {
    expect(JSON.parse(serialize(contact))).toEqual(JSON.parse(readFileSync('tests/fixtures/paket-b.json', 'utf8')))
    expect(orbit.orders).toBeUndefined()
    expect(canDirect(orbit)).toBe(true)
    const result = act(contact, finish)
    expect(result.battle?.report).toMatchObject({ winner: 'imperium', survivors: 1, cargoLost: 0 })
    expect(result.battle?.orders).toBeUndefined()
    expect(canDirect({ ...orbit, defense: 0 })).toBe(false)
    expect(replay({ ...orbit, defender: 'neutral' })).toBeNull()
    roundtrip(contact)
    roundtrip(result)
  })

  it('berechnet beide Salven aus demselben Stand und respektiert Konter und Schild', () => {
    const { board } = replay(orbit)!
    const hit = exchange(board, focus)!
    expect(hit.imperium).toMatchObject({ base: 2, extra: 3, damage: 5, losses: 0 })
    expect(hit.chaos).toMatchObject({ order: fire('cruiser', 'ship'), blocked: true, damage: 0 })
    expect(strength(hit.after.imperium)).toBe(24)
    expect(strength(hit.after.chaos)).toBe(19)
    expect(hit.after.imperium.reserve).toBe(false)
    expect(exchange(hit.after, focus)).toBeNull()
    expect(exchange(hit.after, fire('ship', 'battleship', 'boost'))).toBeNull()
    expect(exchange(board, fire('ship', 'battleship'))).toMatchObject({
      imperium: { damage: 5 }, chaos: { damage: 6, losses: 1, order: hit.chaos.order },
    })
    expect(replay(progress.battle!)?.board).toEqual(hit.after)
    expect(strength(board.chaos)).toBe(24)
  })

  it('sperrt veraltete, doppelte und ungültige Befehle und hält die Kampagne an', () => {
    for (const command of [first, { ...first, turn: 2, id: 1 }, { ...first, turn: 2 },
      { ...first, turn: 2, order: fire('elite', 'ship') }, { ...first, turn: 2, order: fire('ship', 'walker') },
      play, close, { type: 'order', id: 9, planet: 'asterion', product: 'ship' }] as const) {
      expect(dispatch(progress, command)).toMatchObject({ ok: false, state: progress })
    }
    const without = act(contact, { ...first, order: fire('ship', 'battleship') })
    expect(dispatch(without, { ...first, turn: 2, order: fire('ship', 'cruiser') }).ok).toBe(false)
    expect(act(progress, wait(345678))).toBe(progress)
    expect(progress).toEqual({ ...contact, battle: { ...orbit, orders: [focus] } })
    expect(landing.ticks).toBe(contact.ticks)
    expect(landing.requisition).toBe(contact.requisition)
    expect(landing.paused).toBe(true)
    roundtrip(progress)
  })

  it('übernimmt die Wirkung der Zielwahl auch bei automatischer Fortsetzung und verbucht Verluste nur einmal', () => {
    const directed = (target: ClassId) => act(contact, { ...first, order: fire('ship', target) }, finish)
    const win = directed('battleship')
    const loss = directed('ship')
    expect(win.battle?.report?.winner).toBe('imperium')
    expect(loss.battle?.report).toMatchObject({ winner: 'chaos', cargoLost: 4, attackerLosses: 3 })
    expect(loss.battle?.orders?.slice(1)).toEqual(Array(4).fill('auto'))
    expect(cargoAt(loss, 'moros')).toBe(0)
    expect(cargoAt(win, 'moros')).toBe(4)
    expect(win.owners.moros).toBe('chaos')
    for (const state of [win, loss, victory]) {
      roundtrip(state)
      expect(dispatch(state, finish).ok).toBe(false)
      expect(dispatch(state, first).ok).toBe(false)
      expect(act(state, close).paused).toBe(true)
    }
  })

  it('wertet die Landung mit der tatsächlichen Zusammensetzung aus, unabhängig vom Orbit', () => {
    const advance = act(landing, { ...first, id: 3, order: fire('troop', 'walker', 'guard') })
    const conquered = act(advance, { ...finish, id: 3 })
    expect(advance.owners.moros).toBe('chaos')
    expect(conquered.battle?.report).toMatchObject({ winner: 'imperium', survivors: 2 })
    expect(groundAt(conquered, 'moros')).toEqual(replay(conquered.battle!)?.verdict?.remaining)
    expect(conquered.owners.moros).toBe('imperium')
    const repelled = act(landing, { ...first, id: 3, order: fire('troop', 'troop') }, { ...finish, id: 3 })
    expect(repelled.owners.moros).toBe('chaos')
    for (const state of [conquered, repelled]) {
      expect(fleetAt(state, 'moros')).toEqual(fleetAt(landing, 'moros'))
      expect(cargoAt(state, 'moros')).toBe(0)
      roundtrip(state)
    }
    roundtrip(advance)
  })

  it('stimmt zwischen einzeln gespielten Zügen und der Automatik überein', () => {
    let next = progress
    while (!next.battle?.report) {
      const match = replay(next.battle!)!
      const { imperium, chaos } = match.board
      expect(match.rounds.length).toBeLessThan(roundLimit)
      const order = chooseShot('imperium', imperium, chaos, true)
      next = act(next, { ...first, turn: match.rounds.length + 1, order })
      roundtrip(next)
    }
    expect(next.battle.report).toEqual(victory.battle?.report)
    expect(next.rosters).toEqual(victory.rosters)
    expect(next.production).toEqual(victory.production)
    expect(next.log).toEqual(victory.log)
  })

  it('entscheidet gleichzeitige Ausfälle für den Angreifer im Orbit und die Verteidigung am Boden', () => {
    for (const kind of ['orbit', 'ground'] as const) for (const attacker of ['chaos', 'imperium'] as const) {
      const id = kind === 'orbit' ? 'ship' : 'troop'
      const defender = attacker === 'chaos' ? 'imperium' : 'chaos'
      const duel: Battle = { kind, id: 1, planet: 'moros', attacker, defender, attack: 1, defense: 1, report: null,
        orders: [fire(id, id), fire(id, id, 'boost')] }
      expect(replay(duel)?.verdict?.reason).toBe('tie')
      expect(battleOutcome(duel)).toMatchObject({ winner: kind === 'orbit' ? attacker : defender, survivors: 1 })
    }
  })

  it('prüft auch große Verbände ohne eine Schleife über Einheiten und begrenzt die Rundenzahl', () => {
    const force = group(3000000, { medium: 1000000, heavy: 1000000 })
    const scenario = { ...orbit, ...forces(force, force), orders: [focus] }
    const orders = finishRounds(scenario)
    expect(orders.length).toBeLessThanOrEqual(roundLimit)
    expect(replay({ ...scenario, orders })?.verdict).toBeTruthy()
  })

  it('verwirft gefälschte Aktionen, Berichte, unvollständige Automatik und Befehle in wartenden Kontakten', () => {
    function changed(state: GameState, fields: object, pending = false) {
      const file = JSON.parse(serialize(state))
      if (pending) {
        file.state.lastBattleId++
        file.state.pendingBattles = [{ ...file.state.battle, ...fields, planet: 'varkos', id: 3 }]
      } else Object.assign(file.state.battle, fields)
      return deserialize(JSON.stringify(file), state.build)
    }
    for (const orders of [[], ['auto'], [focus, 'auto'], [focus, focus], [fire('walker', 'walker')],
      [{ ...focus, damage: 500 }], [{ ...focus, skill: 'invalid' }], [...victory.battle!.orders!, focus], Array(9).fill(focus)]) {
      expect(changed(progress, { orders }).ok).toBe(false)
    }
    expect(changed(victory, { orders: [focus] }).ok).toBe(false)
    expect(changed(progress, { orders: victory.battle!.orders }).ok).toBe(false)
    expect(changed(contact, { orders: [focus] }, true).ok).toBe(false)
  })
})
