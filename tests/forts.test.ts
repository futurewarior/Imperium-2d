import { describe, expect, it } from 'vitest'
import { armyIds, canPair } from '../src/data/addons/registry'
import { planetIds } from '../src/data/sector'
import { layers } from '../src/data/defenses'
import { fortAt, fortName } from '../src/sim/defenses'
import { initialState } from '../src/sim/state'
import { deserialize, serialize } from '../src/persistence/format'

export const build = { version: '2.7.0', commit: 'test270' }
describe('Festungen von Vespera', () => {
  for (const player of armyIds) for (const rival of armyIds) if (canPair(player, rival)) {
    it(player + ' gegen ' + rival + ' · feste Stellungen gehören zum Standort', () => {
      const state = initialState(build, player, rival)
      const levels = Object.fromEntries(planetIds.map(id => [id, layers.map(k => fortAt(state, id, k)?.tier ?? 0)]))
      expect(levels).toEqual({ asterion: [2, 2], karth: [1, 1], varkos: [3, 2], moros: [1, 1],
        nivis: [1, 1], helion: [0, 0], lyra: [0, 0], silex: [0, 0] })
      expect(state.owners.nivis).toBe('neutral')
      expect(state.production.nivis.units.troop).toBe(0)
      expect(state.production.varkos.units.troop).toBe(1)
      expect(fortAt(state, 'varkos', 'orbit')?.hp).toBe(26)
      expect(deserialize(serialize(state), build)).toEqual({ ok: true, state })
    })
  }
  it('unterscheidet alle sechs Bauformen', () => {
    expect(new Set(armyIds.flatMap(a => layers.map(l => fortName(a, l)))).size).toBe(6)
  })
})
