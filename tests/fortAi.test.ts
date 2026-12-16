import { expect, it } from 'vitest'
import { armyIds, canPair, capitalOf, objectiveOf } from '../src/data/addons/registry'
import { initialState } from '../src/sim/state'
import { aiBalance } from '../src/sim/production'
import { outcome } from '../src/sim/campaign'
import { setFort } from '../src/sim/defenses'
import { act, play, wait } from './scenario'

const build = { version: '2.7.0', commit: 'test270' }
for (const player of armyIds) for (const rival of armyIds) if (canPair(player, rival)) {
  it(player + ' gegen ' + rival + ' · bezahlt, sammelt, sichert den Orbit und landet erst dann', () => {
    const start = initialState(build, player, rival)
    const b = act(start, play, wait(600000))
    expect(b.battle).toMatchObject({ kind: 'orbit', attacker: rival, planet: capitalOf(start) })
    expect(b.ticks).toBeGreaterThanOrEqual(80)
    expect(b.battle!.attack).toBeGreaterThanOrEqual(5)
    expect(aiBalance(b)).toBeGreaterThanOrEqual(0)
    expect(b.requisition).toBe(100 + Math.floor(b.ticks / 10) * 10)
    const after = act(b, { type: 'resolveBattle', id: 1 }, { type: 'closeBattle', id: 1 })
    expect(after.defenses!.sites[capitalOf(start)].orbit).toBeNull()
    expect(outcome(after)).toBeNull()
    const invasion = act(after, play, wait(20000))
    expect(invasion.battle).toMatchObject({ kind: 'ground', attacker: rival, planet: capitalOf(start) })
    expect(outcome(act(invasion, { type: 'resolveBattle', id: 2 }))).toBe('defeat')
    expect(act(start, play, ...Array.from({ length: b.ticks }, () => wait(1000)))).toEqual(b)
  })
}
it('KI setzt Reparatur vor Nachschub und zahlt genau einmal', () => {
  const state = initialState(build)
  const target = objectiveOf(state)
  const hit = { ...state, defenses: setFort(state.defenses!, target, 'orbit', { tier: 3, hp: 1 }) }
  const b = act(hit, play, wait(30000))
  expect(b.production[target].queue[0]?.product).toBe('fixOrbit3')
  expect(aiBalance(b)).toBe(110)
  expect(act(b, wait(6000)).defenses!.sites[target].orbit?.hp).toBe(26)
})
