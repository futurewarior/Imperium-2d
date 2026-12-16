import { armyIds, packs, type Army } from './addons/registry'
import type { ClassId } from './archetypes'
import { worlds, type PlanetId } from './atlas'
import { chapterFor, subjects, type Chapter, type Subject } from './codexIndex'
import { scenarios } from './scenarios'
import packet from './vespera.json' with { type: 'json' }

const factions = ['Imperium', 'Chaos', 'Nietklans', 'Subsektor'] as const
export const codexFactions = ['Alle', ...factions, 'Xenos'] as const
export const originalCategories = ['Alle', 'Chronik', 'Planet', 'Einheit', 'Fraktion'] as const
export const topics = ['Szenario', 'Anomalie', 'Kriegstechnik', 'Schlacht', 'Grenzraum'] as const
export const codexCategories = [...originalCategories, ...topics] as const
export type FactionFilter = typeof codexFactions[number]
export type CategoryFilter = typeof codexCategories[number]

interface RecordText {
  readonly id: string
  readonly chapter: Chapter
  readonly subject: Subject | undefined
  readonly faction: typeof factions[number]
  readonly title: string
  readonly subtitle: string
  readonly paragraphs: readonly [string, string]
  readonly quote: string
  readonly source: string
}

export type CodexEntry = RecordText & (
  | { readonly category: 'Chronik' | 'Fraktion', readonly army: Army | null }
  | { readonly category: 'Planet', readonly army: Army | null, readonly planet: PlanetId | null }
  | { readonly category: 'Einheit', readonly army: Army, readonly unit: ClassId }
)

// Stable keys: neither a translation nor the current campaign determines the artwork.
const planets: Readonly<Partial<Record<string, [PlanetId, Army | null]>>> = {
  'KODEX-05': ['asterion', 'imperium'], 'KODEX-06': ['karth', 'imperium'],
  'KODEX-07': ['helion', null], 'KODEX-08': ['nivis', 'pack-klans'],
  'KODEX-09': ['lyra', null], 'KODEX-10': ['silex', null],
  'KODEX-11': ['moros', 'chaos'], 'KODEX-12': ['varkos', 'chaos'],
}
const units: Readonly<Partial<Record<string, ClassId>>> = {
  'KODEX-13': 'troop', 'KODEX-14': 'elite', 'KODEX-15': 'walker',
  'KODEX-16': 'ship', 'KODEX-17': 'cruiser', 'KODEX-18': 'battleship',
  'KODEX-19': 'troop', 'KODEX-20': 'elite', 'KODEX-21': 'walker',
  'KODEX-22': 'ship', 'KODEX-23': 'cruiser', 'KODEX-24': 'battleship',
  'KODEX-25': 'troop', 'KODEX-26': 'elite', 'KODEX-27': 'walker',
  'KODEX-28': 'ship', 'KODEX-29': 'cruiser', 'KODEX-30': 'battleship',
}

function resolveEntry(row: typeof packet.entries[number], index: number): CodexEntry {
  const { id, title, subtitle, paragraphs, quote, source, category } = row
  const faction = factions.find(name => name === row.faction)
  if (id !== 'KODEX-' + String(index + 1).padStart(2, '0') || !faction
    || !Array.isArray(paragraphs) || paragraphs.length !== 2
    || ![title, subtitle, ...paragraphs, quote, source].every(s => typeof s === 'string' && s.trim())) {
    throw new Error('Unvollständiger oder falsch nummerierter Kodexeintrag ' + id)
  }
  const army = faction === 'Subsektor' ? null : armyIds.find(key => packs[key].identity.short === faction)
  if (army === undefined) throw new Error('Unbekannte Fraktion in ' + id)
  const subject = subjects[id]
  const text: RecordText = { id, title, subtitle, paragraphs: [paragraphs[0]!, paragraphs[1]!], quote, source, faction,
    chapter: chapterFor(index + 1), subject }
  const world = planets[id]
  const unit = units[id]
  if (world && category === 'Planet' && worlds[world[0]].name === title && world[1] === army) {
    return { ...text, category, army, planet: world[0] }
  }
  if (unit && category === 'Einheit' && army) {
    const name = id === 'KODEX-13' && title === 'Legionär' ? 'Legionäre' : title
    if (packs[army].units[unit].name === name) return { ...text, category, army, unit }
  }
  if (id === 'KODEX-50') {
    if (category === 'Planet' && !army && title === 'Ferrum-IX') return { ...text, category, army, planet: null }
    throw new Error('Ungültige Grenzwelt ' + id)
  }
  if (subject?.kind === 'Szenario') {
    const mission = scenarios[subject.scenario]
    if (mission.player !== army || mission.name !== title) throw new Error('Ungültiges Szenario ' + id)
  }
  if (subject?.kind === 'Grenzraum' && army) throw new Error('Ungültige Grenzraumzuordnung ' + id)
  const organization = (id >= 'KODEX-31' && id <= 'KODEX-36') || (id >= 'KODEX-46' && id <= 'KODEX-49')
  if (!world && !unit && category === (organization ? 'Fraktion' : 'Chronik')) {
    return { ...text, category, army }
  }
  throw new Error('Ungültiger Kodexverweis ' + id)
}

export function readCodex(data: typeof packet): readonly CodexEntry[] {
  if (data.game !== 'Imperium 2D' || data.subsector !== 'Vespera' || data.schemaVersion !== '1.1.0'
    || data.entries.length !== 54) throw new Error('Unbekanntes oder unvollständiges Kodexpaket')
  return data.entries.map(resolveEntry)
}

export const codex = readCodex(packet)

export function filterCodex(faction: FactionFilter, category: CategoryFilter): readonly CodexEntry[] {
  return codex.filter(({ faction: owner, category: type, subject }) => {
    const xenos = faction === 'Xenos' && subject?.kind === 'Grenzraum' && subject.xenos
    return (faction === 'Alle' || owner === faction || xenos)
      && (category === 'Alle' || type === category || subject?.kind === category)
  })
}
