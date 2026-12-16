import { expect, it } from 'vitest'
import { initialState } from '../src/sim/state'
import { landingBalance } from '../src/sim/support'
import { dispatch } from '../src/sim/commands'
import { forces } from '../src/sim/combat'
import { group } from '../src/sim/formations'
import { siegeRounds } from '../src/sim/siege'
import { intact, setFort } from '../src/sim/defenses'
import { setOrbit } from '../src/sim/orbit'
import { landingPreview } from '../src/ui/tactics'
import { act, wait } from './scenario'

const start = initialState({ version: '2.7.0', commit: 'test270' })
const land = { type: 'land', planet: 'nivis' } as const
const orbital = { ...start, defenses: setFort(start.defenses!, 'nivis', 'orbit', null) }
const resolve = { type: 'resolveBattle', id: 1 } as const
const order = { type: 'playSiege', id: 1, turn: 1, order: { source: 'troop', target: 'fort', skill: 'guard' } } as const

it('Bunker hält einen Trupp auf. Einmalige Reserve, persistenter Schaden und unveränderte Uhr', () => {
  const b = act(setOrbit(orbital, 'nivis', 'imperium', 1, 1), land)
  const played = act(b, order, wait(7000))
  expect(played.ticks).toBe(0)
  expect(played.battle?.report).toBeNull()
  expect(dispatch(played, order).ok).toBe(false)
  expect(dispatch(played, { ...order, turn: 2 }).ok).toBe(false)
  const result = act(played, resolve)
  expect(result.battle?.report).toMatchObject({ winner: 'neutral', survivors: 0 })
  expect(result.defenses?.sites.nivis.ground?.hp).toBe(2)
  expect(dispatch(result, resolve).ok).toBe(false)
})
it('Landungsvorschau, Zusatzbedarf und Besitz nach gewonnenem Gefecht stimmen überein', () => {
  const state = setOrbit(orbital, 'nivis', 'imperium', 3, 0)
  const { missing } = landingBalance(state, 'nivis')
  expect(missing).toBe(2)
  const force = setOrbit(state, 'nivis', 'imperium', 3, missing)
  const end = act(force, land, resolve)
  expect(end.battle?.report).toMatchObject(landingPreview(force, 'nivis')!)
  expect(end.owners.nivis).toBe('imperium')
  expect(end.defenses?.sites.nivis.ground).toBeNull()
  expect(end.production.nivis.units.troop).toBeGreaterThan(0)
})
it.each([[1, 4, 3], [2, 5, 4], [3, 6, 4]] as const)('koordinierter Angriff überwindet Stufe %i und je eine mobile Einheit', (tier, fleet, ground) => {
  for (const kind of ['orbit', 'ground'] as const) {
    const fort = intact(kind, kind === 'ground' && tier === 3 ? 2 : tier)!
    const battle = { kind, attacker: 'imperium', defender: 'chaos',
      ...forces(group(kind === 'ground' ? ground : fleet), group(1)), siege: { fort, moves: [] } } as const
    const result = siegeRounds(battle, 'imperium', true)!
    expect(result.won, kind).toBe(true)
    expect(result.hp).toBe(0)
    expect(result.rounds.length).toBeLessThanOrEqual(8)
  }
})
it('Schutz gilt für reguläre Verteidiger und endet mit dem Fall des Bunkers', () => {
  const result = siegeRounds({ kind: 'ground', attacker: 'imperium', defender: 'chaos', attack: 5, defense: 5,
    siege: { fort: { tier: 2, hp: 16 }, moves: [{ source: 'troop', target: 'troop', skill: 'salvo' }] } }, 'imperium', false)!
  expect(result.rounds[0]).toMatchObject({ dealt: 8, support: 4, hp: 16 })
})
