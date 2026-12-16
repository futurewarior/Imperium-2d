import { expect, it } from 'vitest'
import { naval } from '../src/data/archetypes'
import { initialState } from '../src/sim/state'
import { intact } from '../src/sim/defenses'
import { forces, landingBlocker } from '../src/sim/combat'
import { siegeRounds } from '../src/sim/siege'
import { batch, group } from '../src/sim/formations'
import { setOrbit } from '../src/sim/orbit'
import { holdsOrbit } from '../src/sim/support'
import { act, play, wait } from './scenario'

const start = initialState({ version: '2.7.0', commit: 'test270' })
const close = [{ type: 'resolveBattle', id: 1 }, { type: 'closeBattle', id: 1 }] as const

it.each(naval)('einzelnes Schiff %s unterliegt selbst mit Reserve einer isolierten Batterie', source => {
  for (const skill of ['guard', 'boost', 'salvo'] as const) {
    const result = siegeRounds({ kind: 'orbit', attacker: 'imperium', defender: 'neutral',
      ...forces(batch(source, 1), group(0)), siege: { fort: intact('orbit', 1)!, moves: [{ source, target: 'fort', skill }] } }, 'imperium', true)
    expect(result?.won).toBe(false)
  }
})
it('stoppt den Start-Rush über Lyra auf Varkos mit Ladung', () => {
  const b = act(start, { type: 'select', id: 'karth' }, { type: 'beginMove' }, { type: 'previewMove', to: 'lyra' },
    { type: 'setCargo', count: 1 }, { type: 'sendFleet' }, play, wait(10000), { type: 'select', id: 'lyra' },
    { type: 'beginMove' }, { type: 'previewMove', to: 'varkos' }, { type: 'sendFleet' }, wait(60000))
  expect(b.ticks).toBe(17)
  expect(b.paused).toBe(true)
  expect(b.battle?.siege?.fort.hp).toBe(26)
  const report = act(b, close[0])
  expect(report.battle?.report).toMatchObject({ winner: 'chaos', cargoLost: 1 })
  expect(act(report, close[1]).owners.varkos).toBe('chaos')
})
it('sichert den Orbit erst nach Sieg über Nivis und überträgt keinen Bodenbesitz', () => {
  const blocked = setOrbit(start, 'nivis', 'imperium', 1, 1)
  expect(landingBlocker(blocked, 'nivis')).toContain('Orbitalverteidigung')
  expect(holdsOrbit(blocked, 'nivis')).toBe(false)
  for (const ships of [1, 3]) {
    const s = setOrbit(start, 'asterion', 'imperium', ships, 0)
    const b = act(s, { type: 'beginMove' }, { type: 'previewMove', to: 'nivis' }, { type: 'setCargo', count: 1 },
      { type: 'sendFleet' }, play, wait(10000))
    expect(b.battle?.defender).toBe('neutral')
    const result = act(b, ...close)
    expect(result.owners.nivis).toBe('neutral')
    expect(holdsOrbit(result, 'nivis')).toBe(ships === 3)
    expect(result.defenses?.sites.nivis.orbit?.hp ?? 0).toBe(ships === 3 ? 0 : 10)
  }
})
