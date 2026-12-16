import type { ClassId, Design } from '../archetypes'
import type { PlanetId, Seat } from '../atlas'
import type { Industry } from '../charters'

// Art sets can be shared across campaigns, regardless of starting position.
export const artIds = ['imperium', 'chaos', 'klans'] as const
export type ArtId = typeof artIds[number]

// The same identity can enter a second campaign on the other side of Vespera.
export interface Campaign {
  readonly rival: string
  readonly seat: Seat
  readonly banner: string
  readonly briefing: string
  readonly citadel: string
  readonly sites: Readonly<Record<PlanetId, Industry | null>>
  readonly codex: { readonly rule: string, readonly rivalRule: string }
}

// Trusted build-time data. No executable hooks, remote URLs or save-defined rules.
export interface FactionPack extends Campaign {
  readonly id: string
  readonly alternate?: Campaign
  readonly art: ArtId
  readonly identity: { readonly name: string, readonly short: string, readonly color: string }
  readonly emblem: string
  readonly forts: { readonly orbit: string, readonly ground: string }
  readonly control: string
  readonly noFleet: string
  readonly article: string
  readonly units: Readonly<Record<ClassId, Design>>
  readonly codex: Campaign['codex'] & { readonly title: string, readonly story: string }
  readonly stories: Readonly<Record<ClassId, string>>
}
