import { imperium } from './addons/imperium'
import type { ProductId } from './production'
import type { PlanetId } from './sector'

export const charterCost = 10
export const minBuildTicks = 2
export const invasionTick = 80
export const choices = ['tithe', 'industry'] as const
export type Choice = typeof choices[number]
export type Province = Exclude<PlanetId, 'varkos'>

export interface Industry {
  readonly name: string
  readonly tithe: number
  readonly products: readonly ProductId[]
  readonly reduction: number
}

// Default campaign data for the original v4 sector.
export const industries: Readonly<Record<Province, Industry>> = imperium.sites
