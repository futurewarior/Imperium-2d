import { describe, expect, it } from 'vitest'
import { klans } from '../src/data/addons/klans'
import { activeArmies, capitalOf, objectiveOf, packs } from '../src/data/addons/registry'
import { bonus, classIds, theatreOf, unitStats } from '../src/data/classes'
import { deserialize, serialize } from '../src/persistence/format'
import { outcome } from '../src/sim/campaign'
import { buildTicks, dailyIncome } from '../src/sim/charters'
import { batch, matchup } from '../src/sim/formations'
import { initialState } from '../src/sim/state'
import { deploy, shot } from '../src/sim/volley'
import { act, clansAtNivis, play, wait } from './scenario'
import sample from './fixtures/nietklans.json' with { type: 'json' }

const side = klans.id
const start = initialState({ version: '2.4.0', commit: 'fixture' }, side)

describe('Nietklans von Vespera', () => {
  it('startet mit eigener Identität, zwei Garnisonen und der Werftentscheidung', () => {
    expect(packs[side]).toBe(klans)
    expect(activeArmies(start)).toEqual([side, 'imperium'])
    expect([capitalOf(start), objectiveOf(start)]).toEqual(['varkos', 'asterion'])
    expect(start.production.moros.buildings).toEqual(['garrison'])
    const charter = act(start, { type: 'charter', planet: 'varkos', choice: 'industry', id: 1 })
    expect(buildTicks(charter, side, 'shipyard')).toBe(5)
    const paid = act(charter, { type: 'order', planet: 'varkos', product: 'shipyard', id: 2 })
    expect(paid.requisition).toBe(50)
    expect(act(paid, wait(60000))).toBe(paid)
    expect(act(paid, play, wait(4999)).production.varkos.buildings).toEqual(['garrison'])
    expect(act(paid, play, wait(5000)).production.varkos.buildings).toContain('shipyard')
  })

  it.each(classIds)('prüft Modell und Konter im automatischen und manuellen Gefecht für %s', id => {
    const data = unitStats(side, id)
    for (const other of ['imperium', 'chaos'] as const) {
      expect(data.name).not.toBe(unitStats(other, id).name)
      expect(data.weapon).not.toBe(unitStats(other, id).weapon)
      const kind = theatreOf(id)
      const force = batch(id, 2)
      const own = deploy(kind, side, force)
      for (const target of [data.strong, data.weak, id]) {
        const foe = batch(target, 1)
        const extra = target === data.strong ? bonus : 0
        expect(matchup(kind, force, foe).extra).toBe(extra)
        expect(shot(side, own, deploy(kind, other, foe), { source: id, target, skill: 'salvo' }))
          .toMatchObject({ base: 2 * data.power, extra })
      }
    }
  })

  it('erzeugt die v4-Abnahme auf Nivis und lässt Kaltguss oder Zehnt offen', () => {
    const ready = clansAtNivis()
    expect(JSON.parse(serialize(ready))).toEqual(sample)
    expect(ready).toMatchObject({ selected: 'nivis', ticks: 48, paused: true, requisition: 14 })
    expect(deserialize(JSON.stringify(sample), start.build)).toEqual({ ok: true, state: ready })
    const foundry = act(ready, { type: 'charter', planet: 'nivis', choice: 'industry', id: 5 })
    expect(buildTicks(foundry, side, 'cruiser')).toBe(6)
    expect(buildTicks(foundry, side, 'battleship')).toBe(11)
    const tax = act(ready, { type: 'charter', planet: 'nivis', choice: 'tithe', id: 5 })
    expect(dailyIncome(tax)).toBe(14)
    expect(act(tax, play, wait(2000)).requisition).toBe(18)
    const orbit = act(tax, { type: 'beginMove' }, { type: 'previewMove', to: 'asterion' },
      { type: 'setCargo', count: 2 }, { type: 'sendFleet' }, play, wait(10000), { type: 'resolveBattle', id: 2 })
    expect(orbit.battle?.report?.winner).toBe(side)
    expect(outcome(orbit)).toBeNull()
    const won = act(orbit, { type: 'closeBattle', id: 2 }, { type: 'land', planet: 'asterion' },
      { type: 'resolveBattle', id: 3 }, { type: 'closeBattle', id: 3 })
    expect(outcome(won)).toBe('victory')
    expect(deserialize(serialize(won), start.build)).toEqual({ ok: true, state: won })
  })
})
