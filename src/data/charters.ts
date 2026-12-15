import type { ProductId } from './production'

export const charterCost = 10
export const minBuildTicks = 2
export const invasionTick = 80
export const choices = ['tithe', 'industry'] as const
export type Choice = typeof choices[number]

export interface Industry {
  readonly name: string
  readonly tithe: number
  readonly products: readonly ProductId[]
  readonly reduction: number
}
