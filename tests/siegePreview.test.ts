import { expect, it } from 'vitest'
import { forces } from '../src/sim/combat'
import { intact } from '../src/sim/defenses'
import { batch, group } from '../src/sim/formations'
import { previewSiege, siegeRounds } from '../src/sim/siege'

const fort = intact('orbit', 1)!
const battle = { kind: 'orbit', attacker: 'imperium', defender: 'neutral',
  ...forces(group(2), group(0)), siege: { fort, moves: [] } } as const
const boost = { source: 'ship', target: 'fort', skill: 'boost' } as const

it('Vorschau verbraucht weder Reserve noch LP und entspricht exakt der ausgeführten Runde', () => {
  const before = structuredClone(battle)
  const round = previewSiege(battle, 'imperium', boost)
  expect(round).toMatchObject({ attackHit: { base: 4, extra: 0, boost: 4, damage: 8 }, support: 5, hp: 6 })
  expect(previewSiege(battle, 'imperium', { ...boost, skill: 'guard' })).toMatchObject({ dealt: 4, support: 0 })
  const played = { ...battle, siege: { fort, moves: [boost] } }
  expect(siegeRounds(played, 'imperium', false)?.rounds).toEqual([round])
  expect(previewSiege(played, 'imperium', boost)).toBeNull()
  expect(previewSiege(played, 'imperium')).toEqual(siegeRounds(played, 'imperium', true)?.rounds[1])
  expect(battle).toEqual(before)
})

it('Ziel-LP, Konter, Abwehr und Anlagenfeuer zählen pro Ziel getrennt', () => {
  const damaged = { ...battle, siege: { fort: { ...fort, hp: 3 }, moves: [] } }
  expect(previewSiege(damaged, 'imperium', boost)).toMatchObject({ dealt: 3, support: 5, hp: 0 })
  const mixed = { ...battle, defender: 'chaos', ...forces(group(1), batch('battleship', 1)) } as const
  expect(previewSiege(mixed, 'imperium', { ...boost, target: 'battleship' })?.attackHit)
    .toEqual({ base: 2, extra: 3, boost: 2, damage: 7 })
  expect(previewSiege(mixed, 'chaos', { source: 'battleship', target: 'ship', skill: 'guard' }))
    .toMatchObject({ dealt: 0, received: 4, support: 2 })
  expect(previewSiege(mixed, 'imperium', { ...boost, target: 'battleship', skill: 'guard' }))
    .toMatchObject({ received: 0, support: 0 })
})

it('Bunkerschutz gilt nur für die Garnison, die Anlage selbst erhält den vollen Treffer', () => {
  const ground = { ...battle, kind: 'ground', defender: 'chaos', ...forces(group(5), group(5)),
    siege: { fort: intact('ground', 2)!, moves: [] } } as const
  const order = { source: 'troop', target: 'troop', skill: 'salvo' } as const
  expect(previewSiege(ground, 'imperium', order)?.attackHit).toMatchObject({ base: 10, damage: 8 })
  expect(previewSiege(ground, 'imperium', { ...order, target: 'fort' })?.dealt).toBe(10)
})
