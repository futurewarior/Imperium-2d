import { describe, expect, it } from 'vitest'
import { frontOf, opposing, seatOf } from '../src/data/addons/registry'
import { classIds, classStats, theatreOf } from '../src/data/classes'
import { productFor } from '../src/data/production'
import { deserialize, serialize } from '../src/persistence/format'
import { chooseAction, nextDecisionMs } from '../src/sim/ai'
import { planOperation } from '../src/sim/aiOperations'
import { purchase } from '../src/sim/aiPurchase'
import { aiView, knownWeather } from '../src/sim/aiView'
import { quote } from '../src/sim/charters'
import { batch, group } from '../src/sim/formations'
import { station } from '../src/sim/orbit'
import { aiBalance } from '../src/sim/production'
import { freshGame, startGame } from '../src/sim/state'
import { act, play, wait } from './scenario'

const build = { version: '2.9.0', commit: 'test' }

describe('Gebundene KI-Regeln', () => {
  it('hält die Regeln ohne nachträgliche Aktivierung über einen Neustart der Simulation fest', () => {
    for (const aiRules of [undefined, 2] as const) {
      const start = startGame(build, 'fire', false, undefined, undefined, aiRules)
      const active = act(start, play, wait(30000))
      const read = deserialize(serialize(active), build)
      if (!read.ok) throw new Error(read.reason)
      expect(read.state.aiRules).toBe(aiRules)
      expect(read.state.neutralRules).toBeUndefined()
      expect(act(read.state, play, wait(10000))).toEqual(act(active, wait(10000)))
      const altered = JSON.parse(serialize(active)) as { state: { aiRules?: number } }
      altered.state.aiRules = 3
      expect(deserialize(JSON.stringify(altered), build).ok).toBe(false)
    }
  })

  it('rechnet nur ab Tick 30 auf ganzen Zehnerticks und lehnt einen unplausiblen KI-Einkauf ab', () => {
    const s = freshGame(build)
    expect(chooseAction({ ...s, ticks: 20 })).toBeNull()
    expect(chooseAction({ ...s, ticks: 31 })).toBeNull()
    expect(chooseAction({ ...s, ticks: 30, remainderMs: 1 })).toBeNull()
    const action = chooseAction({ ...s, ticks: 30 })
    if (action?.type !== 'order') throw new Error('Bestellung fehlt')
    const paid = act(s, play, wait(30000))
    expect(paid.defenses!.spent).toBe(productFor('chaos', action.product).cost)
    expect(aiBalance(paid)).toBe(130 - paid.defenses!.spent)
    for (const spent of [0, paid.defenses!.spent + 1, 150]) {
      expect(deserialize(serialize({ ...paid, defenses: { ...paid.defenses!, spent } }), build).ok).toBe(false)
    }
    expect(deserialize(serialize({ ...paid, ticks: 31 }), build).ok).toBe(false)
  })

  it.each(['imperium', 'chaos'] as const)('liest als %s keine fremden Aufträge, verdeckten Kräfte oder Pläne', side => {
    const start = { ...freshGame(build, 'free', true), ticks: 30 }
    const foe = opposing(start, side), capital = frontOf(foe, start).capital
    const hidden = station(start, 'helion', foe, group(5), group(5))
    const expected = aiView(start, side)
    const forbidden = () => { throw new Error('Verbotener Zugriff') }
    Object.defineProperty(hidden.production[capital], 'queue', { get: forbidden })
    Object.defineProperty(hidden.rosters.helion, seatOf(foe, start), { get: forbidden })
    Object.defineProperty(hidden.production.helion, 'units', { get: forbidden })
    Object.defineProperty(hidden, 'plan', { get: forbidden })
    if (side === 'chaos') Object.defineProperty(hidden, 'requisition', { get: forbidden })
    const view = aiView(hidden, side)
    expect(view).toEqual(expected)
    expect(view.sites.helion.enemy).toBeNull()
    expect(view.sites[capital].queue).toBeNull()
    expect(view.sites[view.home].queue).toEqual([])
    expect(knownWeather(view, 60)).toBeNull()
    if (side === 'chaos') {
      expect(chooseAction(hidden)).toEqual(chooseAction(start))
      expect(nextDecisionMs(hidden)).toBe(nextDecisionMs(start))
    }
  })

  it.each(classIds)('wählt den wirksamen Konter gegen %s mit regulärem Preis und Bauzeit', enemy => {
    const view = aiView(freshGame(build)), kind = theatreOf(enemy)
    const { home: from, goal: target } = view
    view.sites[from].buildings = ['shipyard', 'garrison']
    view.sites[target].forts[kind] = null
    view.sites[target].enemy![kind === 'orbit' ? 'fleet' : 'ground'] = batch(enemy, 1)
    const need = { from, target, kind, force: group(0), via: ['helion'] } as const
    const pick = purchase(view, need)
    const counter = classStats(enemy).weak
    expect(pick).toMatchObject({ product: counter, won: true, turningCounter: true,
      cost: productFor(view.side, counter).cost, ticks: quote(view, view.side, counter, from) })
    expect(purchase(view, { ...need, deadline: 1 })).toBeNull()
    expect(purchase({ ...view, balance: 0 }, need)).toBeNull()
    expect(purchase({ ...view, balance: 0 }, { ...need, allowSaving: true })?.wait).toBeGreaterThan(0)
  })

  it('lässt nur eine erreichbare und ungestörte Bergung zu', () => {
    const view = aiView({ ...freshGame(build, 'free', true, 'chaos', 'imperium'), ticks: 50 })
    view.fields = [{ id: 'b1', planet: 'helion', open: 50000, end: 63000, claim: null, available: false }]
    expect(planOperation(view)).toMatchObject({ type: 'sendFleet', plan: { from: 'karth', to: 'helion', ships: 1, troopsToLoad: 0 } })
    expect(planOperation(view, false, 10001)?.type).not.toBe('sendFleet')
    view.fields[0]!.end--
    expect(planOperation(view)?.type).not.toBe('sendFleet')
    view.fields[0]!.end++
    view.flights.push({ id: 1, faction: 'chaos', from: 'varkos', to: 'helion', ships: 1, troops: 0, durationMs: 12000, remainingMs: 12000 })
    expect(planOperation(view)?.type).not.toBe('sendFleet')
  })
})
