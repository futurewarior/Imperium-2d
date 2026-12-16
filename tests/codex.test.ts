import { describe, expect, it } from 'vitest'
import { packs } from '../src/data/addons/registry'
import { planetIds, worlds } from '../src/data/atlas'
import { classIds } from '../src/data/archetypes'
import { codex, codexCategories, codexFactions, filterCodex, readCodex } from '../src/data/codex'
import packet from '../src/data/vespera.json' with { type: 'json' }

describe('Vespera · Kodex 1.0.0', () => {
  it('übernimmt alle Texte unverändert, nummeriert von 01 bis 38', () => {
    expect(codex.map(row => row.id)).toEqual(Array.from({ length: 38 }, (_, n) =>
      'KODEX-' + String(n + 1).padStart(2, '0')))
    expect(codex).toMatchObject(packet.entries)
    expect(codex[4]).toMatchObject({ title: 'Asterion', faction: 'Imperium', army: 'imperium', planet: 'asterion' })
    const planets = codex.filter(entry => entry.category === 'Planet')
    expect(planets.map(e => e.planet).sort()).toEqual([...planetIds].sort())
    for (const entry of planets) expect(worlds[entry.planet].name).toBe(entry.title)
  })

  it('verbindet alle 18 Karten mit der richtigen Fraktion und Klasse', () => {
    const units = codex.filter(entry => entry.category === 'Einheit')
    for (const army of ['imperium', 'chaos', 'pack-klans'] as const) {
      expect(units.filter(e => e.army === army).map(e => e.unit).sort()).toEqual([...classIds].sort())
    }
    for (const entry of units) {
      const expected = entry.id === 'KODEX-13' ? 'Legionäre' : entry.title
      expect(packs[entry.army].units[entry.unit].name).toBe(expected)
      expect(packs[entry.army].identity.short).toBe(entry.faction)
    }
  })

  it('kombiniert alle 25 Filterpaare einschließlich leerer Schnittmengen', () => {
    const counts = [
      [38, 6, 8, 18, 6], [13, 2, 2, 6, 3], [10, 1, 2, 6, 1], [10, 1, 1, 6, 2], [5, 2, 3, 0, 0],
    ]
    codexFactions.forEach((faction, r) => codexCategories.forEach((category, c) => {
      const found = filterCodex(faction, category)
      expect(found.length).toBe(counts[r]![c])
      expect(found.every(e => (faction === 'Alle' || e.faction === faction)
        && (category === 'Alle' || e.category === category))).toBe(true)
    }))
    expect(filterCodex('Subsektor', 'Chronik').map(e => e.id)).toEqual(['KODEX-01', 'KODEX-37'])
  })

  it('weist Lücken, Dubletten, falsche Verweise und unvollständige Einträge zurück', () => {
    for (const change of [{ id: 'KODEX-01' }, { faction: 'Neutral' }, { paragraphs: ['fehlt'] },
      { quote: ' ' }, { source: '' }, { category: 'Planet' }, { faction: 'Subsektor' }]) {
      const bad = structuredClone(packet)
      Object.assign(bad.entries[12]!, change)
      expect(() => readCodex(bad)).toThrow()
    }
    expect(() => readCodex({ ...packet, entries: packet.entries.slice(1) })).toThrow()
    expect(() => readCodex({ ...packet, schemaVersion: '2.0.0' })).toThrow()
  })
})
