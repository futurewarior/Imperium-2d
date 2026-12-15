import { describe, expect, it } from 'vitest'
import { artIds } from '../src/data/addons/contract'
import { armyIds } from '../src/data/addons/registry'
import { classArt } from '../src/assets/sprites/classes'
import { classIds, classes, unitStats } from '../src/data/classes'
import { batch, compare, group, join, matchup } from '../src/sim/formations'

describe('Einheitenklassen und Konterpaare', () => {
  it('liefert eigenständige lokale Grafiken und pro Seite sechs Bauprofile', () => {
    const images = Object.values(classArt).flatMap(side => Object.values(side))
    expect(new Set(images).size).toBe(artIds.length * classIds.length)
    expect(images.every(src => src.startsWith('data:image/webp;base64,'))).toBe(true)
    for (const id of classIds) for (const side of armyIds) {
      const unit = unitStats(side, id)
      expect(unit.cost).toBeGreaterThan(0)
      expect(unit.ticks).toBeGreaterThan(0)
      expect(unitStats(side, unit.strong).weak).toBe(id)
    }
  })
  for (const kind of ['orbit', 'ground'] as const) {
    it('wendet auf beiden Seiten den Konterkreis an und begrenzt Boni auf Ziele im ' + kind, () => {
      for (const id of classes[kind]) {
        const { strong, weak, power } = unitStats('chaos', id)
        const force = batch(id, 1)
        expect(compare(kind, force, batch(strong, 1)).won).toBe(true)
        expect(compare(kind, force, batch(weak, 1)).won).toBe(false)
        expect(matchup(kind, batch(id, 4), batch(strong, 1))).toMatchObject({ base: 4 * power, extra: 3 })
        expect(compare(kind, force, force).won).toBe(kind === 'orbit')
      }
    })
  }
  it('erhält bei Verlusten die schweren Klassen zuerst und berechnet die Zahl der Überlebenden exakt', () => {
    const force = join(group(2), batch('walker', 1))
    expect(compare('ground', force, group(2)).remaining).toEqual(batch('walker', 1))
    expect(compare('ground', group(5), group(2)).remaining).toEqual(group(3))
  })
})
