import { expect, it } from 'vitest'
import { dispatch } from '../src/sim/commands'
import { initialState } from '../src/sim/state'
import { buildTicks } from '../src/sim/charters'
import { fortAt, setFort } from '../src/sim/defenses'
import { occupiedSlots } from '../src/sim/production'
import { serialize, deserialize } from '../src/persistence/format'
import { act, play, wait } from './scenario'

const build = { version: '2.7.0', commit: 'test270' }
const start = initialState(build)
const upgrade = { type: 'order', planet: 'asterion', product: 'orbit3', id: 2 } as const
const industry = { type: 'charter', planet: 'asterion', choice: 'industry', id: 1 } as const
it('bezahlt einmal, pausiert und verbraucht keinen Bauplatz', () => {
  const state = act(start, industry, upgrade)
  expect(state.requisition).toBe(30)
  expect(occupiedSlots(state.production.asterion)).toBe(0)
  expect(dispatch(state, upgrade).ok).toBe(false)
  expect(dispatch(state, { ...upgrade, id: 3 }).ok).toBe(false)
  expect(act(state, wait(60000))).toBe(state)
  const running = act(state, play, wait(9000))
  expect(fortAt(running, 'asterion', 'orbit')?.tier).toBe(2)
  expect(deserialize(serialize(running), build).ok).toBe(true)
  expect(fortAt(act(running, wait(1000)), 'asterion', 'orbit')).toEqual({ tier: 3, hp: 26 })
})
it('berücksichtigt den Buchungszeitpunkt und alle drei Fraktionen', () => {
  const after = act(start, upgrade, { ...industry, id: 3 })
  expect(buildTicks(after, 'imperium', 'orbit3', 2)).toBe(12)
  expect(buildTicks(after, 'imperium', 'ground1')).toBe(4)
  const chaos = act(initialState(build, 'chaos'), { ...industry, planet: 'varkos' })
  expect(buildTicks(chaos, 'chaos', 'orbit1')).toBe(6)
  const klans = act(initialState(build, 'pack-klans'), { ...industry, planet: 'varkos' })
  expect(buildTicks(klans, 'pack-klans', 'orbit1')).toBe(5)
  expect(buildTicks(klans, 'pack-klans', 'ground1')).toBe(6)
  const alternate = act(initialState(build, 'pack-klans', 'chaos'), industry)
  expect(buildTicks(alternate, 'pack-klans', 'ground1')).toBe(3)
})
it('repariert nur beschädigte Anlagen und nie kostenlos', () => {
  const repair = { ...upgrade, product: 'fixOrbit2' } as const
  expect(dispatch(start, repair).ok).toBe(false)
  const hurt = { ...start, defenses: setFort(start.defenses!, 'asterion', 'orbit', { tier: 2, hp: 4 }) }
  expect(dispatch(hurt, upgrade).ok).toBe(false)
  const fixed = act(hurt, repair, play, wait(5000))
  expect(fixed.requisition).toBe(85)
  expect(fortAt(fixed, 'asterion', 'orbit')?.hp).toBe(20)
})
