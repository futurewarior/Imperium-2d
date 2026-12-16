import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { packs } from '../src/data/addons/registry'
import { planetIds, worlds } from '../src/data/atlas'
import { classIds } from '../src/data/archetypes'
import { codex, codexCategories, codexFactions, filterCodex, readCodex } from '../src/data/codex'
import { connectEntries, relatedEntries } from '../src/data/codexRelations'
import packet from '../src/data/vespera.json' with { type: 'json' }

it('bewahrt Wortlaut und Zuordnung von KODEX-01 bis KODEX-38 aus v2.8.0', () => {
  // Independent of the working JSON, its formatting and any new navigation metadata.
  // Baseline: src/data/vespera.json at 3cab7ba, in the field order below.
  const originals = codex.slice(0, 38).map(entry => [
    entry.id, entry.faction, entry.category, entry.title, entry.subtitle,
    entry.paragraphs, entry.quote, entry.source,
  ])
  expect(createHash('sha256').update(JSON.stringify(originals)).digest('hex'))
    .toBe('4c2a0a63c42fefba2feaa508a8e38b02a0a0802ad387993c4ca965ae712e484f')
})

describe('Vespera · Kodex 1.1.0', () => {
  it('verknüpft alle Karten beidseitig und lehnt doppelte, fehlende oder eigene Ziele ab', () => {
    for (const entry of codex) {
      const links = relatedEntries(entry)
      expect(links.length, entry.id).toBeGreaterThan(0)
      expect(links.every(target => relatedEntries(target).includes(entry))).toBe(true)
    }
    expect(() => connectEntries([[1, 55]])).toThrow()
    expect(() => connectEntries([[2, 2]])).toThrow()
    expect(() => connectEntries([[3, 5], [5, 3]])).toThrow()
  })

  it('bewahrt die vier neuen Chroniken des Subsektors und der Nietklans', () => {
    const records = packet.entries.slice(38, 42).map(e => [
      e.id, e.faction, e.category, e.title, e.subtitle, e.paragraphs, e.quote, e.source,
    ])
    expect(createHash('sha256').update(JSON.stringify(records)).digest('hex'))
      .toBe('a64138e9eeb5a06065322ce17749fe2e8311aa1796b83f6b3beac6610de0a496')
  })

  it('bewahrt die zwölf neuen Originale aus Kapitel 5 bis 7', () => {
    const records = packet.entries.slice(42).map(e => [
      e.id, e.faction, e.category, e.title, e.subtitle, e.paragraphs, e.quote, e.source,
    ])
    expect(createHash('sha256').update(JSON.stringify(records)).digest('hex'))
      .toBe('f895a42092ae62e0b95a82aecea3a66f9c12637b2c1bc03ae407a608bb1cf056')
    expect(codex.slice(42).map(e => e.chapter.number)).toEqual([5,5,5,6,6,6,6,6,7,7,7,7])
  })

  it('führt Ferrum-IX nur im Archiv und erkennt falsche Szenario- und Grenzraumverweise', () => {
    expect(codex[49]).toMatchObject({ title: 'Ferrum-IX', category: 'Planet', planet: null, army: null })
    expect(planetIds).toHaveLength(8)
    for (const [index, edit] of [[42, { faction: 'Chaos' }], [44, { title: 'Das Feuer von Moros' }],
      [46, { faction: 'Imperium' }], [49, { title: 'Nivis' }], [49, { category: 'Chronik' }]] as const) {
      const bad = structuredClone(packet)
      Object.assign(bad.entries[index]!, edit)
      expect(() => readCodex(bad)).toThrow(bad.entries[index]!.id)
    }
  })

  it('übernimmt alle Texte unverändert, nummeriert von 01 bis 54', () => {
    expect(codex.map(row => row.id)).toEqual(Array.from({ length: 54 }, (_, n) =>
      'KODEX-' + String(n + 1).padStart(2, '0')))
    expect(codex).toMatchObject(packet.entries)
    expect(codex[4]).toMatchObject({ title: 'Asterion', faction: 'Imperium', army: 'imperium', planet: 'asterion' })
    const planets = codex.filter(entry => entry.category === 'Planet')
    expect(planets.flatMap(e => e.planet ?? []).sort()).toEqual([...planetIds].sort())
    for (const entry of planets) if (entry.planet) expect(worlds[entry.planet].name).toBe(entry.title)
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

  it('kombiniert alle 60 Filterpaare einschließlich leerer Schnittmengen', () => {
    const counts = [
      [54, 17, 9, 18, 10, 3, 3, 7, 2, 6],
      [15, 4, 2, 6, 3, 1, 0, 2, 2, 0],
      [12, 3, 2, 6, 1, 1, 0, 1, 0, 0],
      [13, 4, 1, 6, 2, 1, 1, 4, 0, 0],
      [14, 6, 4, 0, 4, 0, 2, 0, 0, 6],
      [2, 0, 0, 0, 2, 0, 0, 0, 0, 2],
    ]
    expect(codexFactions.length * codexCategories.length).toBe(60)
    codexFactions.forEach((faction, r) => codexCategories.forEach((category, c) => {
      const found = filterCodex(faction, category)
      expect(found.length, faction + ' · ' + category).toBe(counts[r]![c])
      expect(found.every(e => (faction === 'Alle' || e.faction === faction ||
        (faction === 'Xenos' && ['KODEX-46', 'KODEX-47'].includes(e.id)))
        && (category === 'Alle' || e.category === category || e.subject?.kind === category))).toBe(true)
      const ids = found.map(e => e.id)
      expect(ids).toEqual([...new Set(ids)].sort())
    }))
    expect(filterCodex('Subsektor', 'Chronik').map(e => e.id)).toEqual([
      'KODEX-01', 'KODEX-37', 'KODEX-39', 'KODEX-41', 'KODEX-42', 'KODEX-52',
    ])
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

  it('erkennt falsche Bilder und Zugehörigkeiten auch bei formal gültigen Texten', () => {
    for (const [index, edit] of [[4, { faction: 'Subsektor' }], [7, { title: 'Karth' }],
      [15, { faction: 'Chaos' }], [21, { title: 'Nachtwind' }]] as const) {
      const bad = structuredClone(packet)
      Object.assign(bad.entries[index]!, edit)
      expect(() => readCodex(bad)).toThrow(bad.entries[index]!.id)
    }
  })
})
