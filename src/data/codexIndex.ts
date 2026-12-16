import type { Phenomenon } from './anomalies'
import type { ScenarioId } from './scenarios'

// Reading order belongs to the archive. It has no connection to campaign progress.
export const chapters = [
  { number: 1, start: 1, title: 'Vespera' },
  { number: 2, start: 5, title: 'Die acht Welten' },
  { number: 3, start: 13, title: 'Streitkräfte' },
  { number: 4, start: 31, title: 'Bünde und Chroniken' },
  { number: 5, start: 43, title: 'Feldzüge' },
  { number: 6, start: 46, title: 'Grenzraum' },
  { number: 7, start: 51, title: 'Schlachten und Lehren' },
] as const

export type Chapter = typeof chapters[number]
export function chapterFor(number: number): Chapter {
  const chapter = chapters.findLast(c => c.start <= number)
  if (!chapter) throw new Error('Unbekannte Archivnummer ' + number)
  return chapter
}

export type Subject =
  | { kind: 'Szenario', scenario: ScenarioId }
  | { kind: 'Anomalie', phenomenon: Phenomenon }
  | { kind: 'Grenzraum', motif: 'shell' | 'crystal' | 'flotilla' | 'relic' | 'ferrum', xenos?: true }
  | { kind: 'Schlacht' | 'Kriegstechnik' }

// The original faction and category always remain searchable alongside these subjects.
export const subjects: Readonly<Partial<Record<string, Subject>>> = {
  'KODEX-15': { kind: 'Kriegstechnik' },
  'KODEX-21': { kind: 'Kriegstechnik' },
  'KODEX-27': { kind: 'Kriegstechnik' },
  'KODEX-32': { kind: 'Kriegstechnik' },
  'KODEX-35': { kind: 'Kriegstechnik' },
  'KODEX-36': { kind: 'Kriegstechnik' },
  'KODEX-38': { kind: 'Schlacht' },
  'KODEX-39': { kind: 'Anomalie', phenomenon: 'gale' },
  'KODEX-40': { kind: 'Anomalie', phenomenon: 'drift' },
  'KODEX-41': { kind: 'Anomalie', phenomenon: 'pressure' },
  'KODEX-43': { kind: 'Szenario', scenario: 'heart' },
  'KODEX-44': { kind: 'Szenario', scenario: 'fire' },
  'KODEX-45': { kind: 'Szenario', scenario: 'salvage' },
  'KODEX-46': { kind: 'Grenzraum', motif: 'shell', xenos: true },
  'KODEX-47': { kind: 'Grenzraum', motif: 'crystal', xenos: true },
  'KODEX-48': { kind: 'Grenzraum', motif: 'flotilla' },
  'KODEX-49': { kind: 'Grenzraum', motif: 'relic' },
  'KODEX-50': { kind: 'Grenzraum', motif: 'ferrum' },
  'KODEX-51': { kind: 'Schlacht' },
  'KODEX-52': { kind: 'Grenzraum', motif: 'ferrum' },
  'KODEX-53': { kind: 'Kriegstechnik' },
}
