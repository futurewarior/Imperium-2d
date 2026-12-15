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

// Varkos is the objective. Its capture immediately ends the campaign.
export const industries: Readonly<Record<Province, Industry>> = {
  asterion: { name: 'Bauamt', tithe: 3, products: ['shipyard', 'garrison'], reduction: 2 },
  karth: { name: 'Glutdocks', tithe: 3, products: ['ship', 'cruiser', 'battleship'], reduction: 2 },
  helion: { name: 'Ringwache', tithe: 6, products: ['ship'], reduction: 2 },
  nivis: { name: 'Eisrelais', tithe: 4, products: ['cruiser', 'elite'], reduction: 2 },
  lyra: { name: 'Pfadschulen', tithe: 4, products: ['troop', 'elite'], reduction: 2 },
  silex: { name: 'Bergehöfe', tithe: 5, products: ['walker'], reduction: 4 },
  moros: { name: 'Sturmwerft', tithe: 3, products: ['battleship'], reduction: 4 },
}
