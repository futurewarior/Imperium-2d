import type { ClassId, Design } from '../archetypes'
import type { PlanetId, Seat } from '../atlas'
import type { Industry } from '../charters'

// Art sets can be shared across campaigns, regardless of starting position.
export const artIds = ['imperium', 'chaos', 'klans'] as const
export type ArtId = typeof artIds[number]

// Trusted build-time data. No executable hooks, remote URLs or save-defined rules.
export interface FactionPack {
  readonly id: string
  readonly rival: string
  readonly seat: Seat
  readonly art: ArtId
  readonly identity: { readonly name: string, readonly short: string, readonly color: string }
  readonly emblem: string
  readonly banner: string
  readonly briefing: string
  readonly control: string
  readonly noFleet: string
  readonly article: string
  readonly citadel: string
  readonly units: Readonly<Record<ClassId, Design>>
  readonly sites: Readonly<Record<PlanetId, Industry | null>>
  readonly codex: { readonly title: string, readonly story: string, readonly rule: string, readonly rivalRule: string }
  readonly stories: Readonly<Record<ClassId, string>>
}
