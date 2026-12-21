import { describe, expect, it } from 'vitest'
import { worlds } from '../src/data/atlas'
import { deserialize, serialize } from '../src/persistence/format'
import { intact, neutralTier, setFort } from '../src/sim/defenses'
import { freshGame, startGame, type GameState } from '../src/sim/state'
import { act, play, wait } from './scenario'

const build = { version: '2.9.0', commit: 'test' }
const accepts = (s: GameState) => deserialize(serialize(s), build).ok

describe('Neutrale Anlagen', () => {
  it.each([
    ['helion', 0, 0], ['lyra', 1, 0], ['nivis', 1, 1], ['silex', 2, 0],
  ] as const)('%s unterscheidet den Neuanfang vom Altstand', (planet, tier, orbit) => {
    const fresh = freshGame(build), old = startGame(build, 'free')
    expect(fresh.neutralRules).toBe(1)
    expect(fresh.defenses!.sites[planet]).toEqual({ ground: intact('ground', tier), orbit: intact('orbit', orbit) })
    expect(old.defenses!.sites[planet].ground).toEqual(intact('ground', planet === 'nivis' ? 1 : 0))
    expect(fresh.production[planet].units).toEqual({ ship: 0, troop: 0 })
    expect(accepts(fresh)).toBe(true)
    const changed = setFort(fresh.defenses!, planet, 'ground', intact('ground', tier ? 0 : 1))
    expect(accepts({ ...fresh, defenses: changed })).toBe(false)
    expect(accepts({ ...fresh, ticks: 9, defenses: changed })).toBe(false)
    expect(accepts({ ...old, defenses: fresh.defenses! })).toBe(false)
  })

  it('Industrie und Kernwelt haben Vorrang vor kargem Gelände', () => {
    const barren = { ...worlds.lyra, kind: 'dune' } as const
    expect(neutralTier(barren)).toBe(0)
    expect(neutralTier({ ...barren, kind: 'forge' })).toBe(2)
    expect(neutralTier({ ...barren, capital: true })).toBe(2)
    expect(neutralTier({ ...barren, neutralRole: 'industry' })).toBe(2)
  })

  it.each([undefined, 1] as const)('Silex mit Kennung %s bleibt samt Landung und Bericht rekonstruierbar', rules => {
    const s = act(startGame(build, 'free', false, undefined, undefined, undefined, rules),
      { type: 'beginMove' }, { type: 'previewMove', to: 'silex' }, { type: 'setCargo', count: 1 },
      { type: 'sendFleet' }, play, wait(7000), { type: 'land', planet: 'silex' })
    expect(s.battle?.siege?.fort.tier).toBe(rules ? 2 : undefined)
    expect(accepts(s)).toBe(true)
    const report = act(s, { type: 'resolveBattle', id: 1 })
    expect(report.owners.silex).toBe(rules ? 'neutral' : 'imperium')
    expect(accepts(report)).toBe(true)
  })

  it('weist unbekannte Kennungen und v4-Regeln ohne Anlagen zurück', () => {
    const { build: _build, defenses, ...s } = freshGame(build)
    const load = (state: unknown) => deserialize(JSON.stringify({ format: 'imperium-2d', version: 4, state }), build).ok
    expect(load(s)).toBe(false)
    for (const value of [0, 3, '1', null, false]) {
      expect(load({ ...s, defenses, neutralRules: value })).toBe(false)
      expect(load({ ...s, defenses, aiRules: value })).toBe(false)
    }
  })
})
