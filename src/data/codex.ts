import { armyIds, packs, type Army } from './addons/registry'
import type { ClassId } from './archetypes'
import { worlds, type PlanetId } from './atlas'
import packet from './vespera.json' with { type: 'json' }

export const codexFactions = ['Alle', 'Imperium', 'Chaos', 'Nietklans', 'Subsektor'] as const
export const codexCategories = ['Alle', 'Chronik', 'Planet', 'Einheit', 'Fraktion'] as const
export type FactionFilter = typeof codexFactions[number]
export type CategoryFilter = typeof codexCategories[number]

interface RecordText {
  readonly id: string
  readonly faction: Exclude<FactionFilter, 'Alle'>
  readonly title: string
  readonly subtitle: string
  readonly paragraphs: readonly [string, string]
  readonly quote: string
  readonly source: string
}

export type CodexEntry = RecordText & (
  | { readonly category: 'Chronik' | 'Fraktion', readonly army: Army | null }
  | { readonly category: 'Planet', readonly army: Army | null, readonly planet: PlanetId }
  | { readonly category: 'Einheit', readonly army: Army, readonly unit: ClassId }
)

// Stable keys: neither a translation nor the current campaign determines the artwork.
const planets: Readonly<Record<string, PlanetId>> = {
  'KODEX-05': 'asterion', 'KODEX-06': 'karth', 'KODEX-07': 'helion', 'KODEX-08': 'nivis',
  'KODEX-09': 'lyra', 'KODEX-10': 'silex', 'KODEX-11': 'moros', 'KODEX-12': 'varkos',
}
const units: Readonly<Record<string, ClassId>> = {
  'KODEX-13': 'troop', 'KODEX-14': 'elite', 'KODEX-15': 'walker',
  'KODEX-16': 'ship', 'KODEX-17': 'cruiser', 'KODEX-18': 'battleship',
  'KODEX-19': 'troop', 'KODEX-20': 'elite', 'KODEX-21': 'walker',
  'KODEX-22': 'ship', 'KODEX-23': 'cruiser', 'KODEX-24': 'battleship',
  'KODEX-25': 'troop', 'KODEX-26': 'elite', 'KODEX-27': 'walker',
  'KODEX-28': 'ship', 'KODEX-29': 'cruiser', 'KODEX-30': 'battleship',
}

function resolveEntry(row: typeof packet.entries[number], index: number): CodexEntry {
  const { id, title, subtitle, paragraphs, quote, source, category } = row
  const faction = codexFactions.find(name => name === row.faction)
  if (id !== 'KODEX-' + String(index + 1).padStart(2, '0') || !faction || faction === 'Alle'
    || paragraphs.length !== 2 || ![title, subtitle, ...paragraphs, quote, source].every(s => s.trim())) {
    throw new Error('Unvollständiger oder falsch nummerierter Kodexeintrag ' + id)
  }
  const army = faction === 'Subsektor' ? null : armyIds.find(key => packs[key].identity.short === faction)
  if (army === undefined) throw new Error('Unbekannte Fraktion in ' + id)
  const text: RecordText = { id, title, subtitle, paragraphs: [paragraphs[0]!, paragraphs[1]!], quote, source, faction }
  const planet = planets[id]
  const unit = units[id]
  if (planet && category === 'Planet' && worlds[planet].name === title) return { ...text, category, army, planet }
  if (unit && category === 'Einheit' && army) return { ...text, category, army, unit }
  if (!planet && !unit && (category === 'Chronik' || category === 'Fraktion')) return { ...text, category, army }
  throw new Error('Ungültiger Kodexverweis ' + id)
}

export function readCodex(data: typeof packet): readonly CodexEntry[] {
  if (data.game !== 'Imperium 2D' || data.subsector !== 'Vespera' || data.schemaVersion !== '1.0.0'
    || data.entries.length !== 38) throw new Error('Unbekanntes oder unvollständiges Kodexpaket')
  return data.entries.map(resolveEntry)
}

export const codex = readCodex(packet)

export function filterCodex(faction: FactionFilter, category: CategoryFilter): readonly CodexEntry[] {
  return codex.filter(entry => (faction === 'Alle' || entry.faction === faction)
    && (category === 'Alle' || entry.category === category))
}
