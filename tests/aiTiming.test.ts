import { describe, expect, it } from 'vitest'
import { capitalOf, isArmy, rivalOf } from '../src/data/addons/registry'
import { modes, type Mode } from '../src/data/scenarios'
import { deserialize, serialize } from '../src/persistence/format'
import { nextDecisionMs } from '../src/sim/ai'
import { outcome } from '../src/sim/campaign'
import { simTime } from '../src/sim/objectives'
import { setGround, setOrbit } from '../src/sim/orbit'
import { aiBalance } from '../src/sim/production'
import { freshGame, type GameState } from '../src/sim/state'
import reference from './reference6c5d94c.json'
import { act, play, stop, wait } from './scenario'

const build = { version: '2.9.0', commit: 'test' }
const irregular = [13, 3749, 701, 29999, 1, 8209, 1024, 5317]

function reload(state: GameState) {
  const result = deserialize(serialize(state), build)
  if (!result.ok) throw new Error(result.reason)
  expect(result.state).toEqual({ ...state, paused: true })
  return result.state
}

// A contact consumes only the time up to its occurrence. Resume from that exact point.
function until(start: GameState, targetMs: number, steps: number[], speed: 1 | 2 = 1) {
  let s = start, index = 0
  while (simTime(s) < targetMs && !outcome(s)) {
    if (s.battle) {
      const { id, report } = s.battle
      s = act(s, { type: report ? 'closeBattle' : 'resolveBattle', id })
      continue
    }
    const warning = s.expedition?.warning
    if (warning) s = act(s, { type: 'acknowledge', start: warning })
    if (s.speed !== speed) s = act(s, { type: 'speed', speed })
    if (s.paused) s = act(s, play)
    const at = simTime(s)
    const step = Math.min(steps[index++ % steps.length]!, (targetMs - at) / speed)
    s = act(s, wait(step))
    if (simTime(s) <= at || aiBalance(s) < 0) throw new Error('Zeit oder Budget ungültig')
    if (s.ticks < 80 && s.flights.some(f => f.faction === rivalOf(s) && f.to === capitalOf(s))) {
      throw new Error('Verfrühter Hauptweltangriff')
    }
  }
  return { ...s, speed: 1 as const }
}

function opening(mode: 'fire' | 'salvage') {
  return act(freshGame(build, mode, false), { type: 'beginMove' },
    { type: 'previewMove', to: 'helion' }, { type: 'sendFleet' })
}

describe('Einkaufszeitpunkte der KI', () => {
  for (const mode of ['fire', 'salvage'] as const) {
    it(mode + ' · gleiche Aufträge bei einem Sprung, Einzel-, Zehner- und unregelmäßigen Schritten', () => {
      const start = opening(mode)
      const reference = until(start, 150000, [1000])
      expect(reference.chaosOrders).toBe(5)
      expect(reference.defenses?.spent).toBe(236)
      const canonical = serialize(reference)
      for (const steps of [[150000], [10000], irregular]) {
        for (const speed of [1, 2] as const) {
          expect(serialize(until(start, 150000, steps, speed))).toBe(canonical)
        }
      }
      reload(reference)
    })
    it(mode + ' · der günstigere Kauf nutzt das Einkommen bei Tick 110 genau einmal', () => {
      const before = until(opening(mode), 109999, [150000])
      expect(before.chaosOrders).toBe(3)
      expect(aiBalance(before)).toBe(24)
      expect(nextDecisionMs(before)).toBe(1)
      const paused = act(before, stop)
      expect(act(paused, wait(60000))).toEqual(paused)
      const purchase = act(reload(paused), play, wait(1))
      expect(purchase.chaosOrders).toBe(4)
      expect(purchase.production.asterion.queue).toMatchObject([{ id: 4, product: 'ship', elapsedTicks: 0 }])
      expect(aiBalance(purchase)).toBe(4)
      expect(act(purchase, wait(0), wait(1)).chaosOrders).toBe(4)
      const resumed = until(reload(purchase), 150000, irregular, 2)
      expect(resumed).toEqual(until(opening(mode), 150000, [150000]))
    })
  }
  it('überspringt den Leerlauf, wacht aber nach einer fertigen Produktion wieder auf', () => {
    const start = { ...freshGame(build), ticks: 1000 }
    const strong = setGround(setOrbit(start, 'asterion', 'imperium', 1000, 0), 'asterion', 1000)
    const idle = setGround(setOrbit(strong, 'moros', 'chaos', 32, 0), 'moros', 32)
    expect(nextDecisionMs(idle)).toBe(Infinity)
    expect(act(idle, play, wait(1_000_000_000)).ticks).toBe(1_001_000)

    const queue = [{ id: 1, product: 'troop', elapsedTicks: 0 }] as const
    const moros = { ...start.production.moros, queue }
    const busy = { ...start, chaosOrders: 1, production: { ...start.production, moros } }
    expect(nextDecisionMs(busy)).toBe(Infinity)
    const done = act(busy, play, wait(10000))
    expect(done.production.moros.queue).toMatchObject([{ id: 2, product: 'shipyard', elapsedTicks: 0 }])
    expect(act(busy, play, wait(4001), wait(5999))).toEqual(done)
  })

  it.each(reference.starts)('$mode · $player gegen $rival · Stürme $storms', ({ mode, player, rival, storms }) => {
    if (!isArmy(player) || !isArmy(rival) || !modes.some(m => m === mode)) throw new Error('Start fehlt')
    const start = freshGame(build, mode as Mode, storms, player, rival)
    const baseline = until(start, 400000, [400000])
    const cut = until(start, 79002, irregular, 2)
    expect(serialize(until(reload(cut), 400000, irregular))).toBe(serialize(baseline))
    expect(serialize(until(start, 400000, [501, 7217, 14999], 2))).toBe(serialize(baseline))
  })
})
