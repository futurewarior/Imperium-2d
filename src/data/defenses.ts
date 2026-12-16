import type { PlanetId } from './atlas'
import type { Theatre } from './archetypes'

export const layers = ['orbit', 'ground'] as const
export const tiers = [1, 2, 3] as const
export type Tier = typeof tiers[number]
export const numerals = ['', 'I', 'II', 'III'] as const

export interface Installation {
  readonly tier: Tier
  readonly hp: number
}

export type Defenses = Readonly<Record<Theatre, Installation | null>>
export interface DefenseState {
  readonly sites: Readonly<Record<PlanetId, Defenses>>
  // Orders paid before an old campaign adopted defenses keep their old prices.
  readonly since: number
  readonly prior: number
  readonly spent: number
}

export const fortStats = {
  orbit: {
    1: { cost: 40, ticks: 8, hp: 14, damage: 5, protection: 0 },
    2: { cost: 50, ticks: 10, hp: 20, damage: 6, protection: 0 },
    3: { cost: 60, ticks: 12, hp: 26, damage: 7, protection: 0 },
  },
  ground: {
    1: { cost: 30, ticks: 6, hp: 8, damage: 3, protection: 15 },
    2: { cost: 40, ticks: 8, hp: 16, damage: 4, protection: 20 },
    3: { cost: 50, ticks: 10, hp: 24, damage: 5, protection: 25 },
  },
} as const
export const repairs = {
  1: { cost: 10, ticks: 4 }, 2: { cost: 15, ticks: 5 }, 3: { cost: 20, ticks: 6 },
} as const

// Start positions belong to worlds. Faction names and colors follow the actual campaign.
export const startingTiers = {
  asterion: [2, 2], karth: [1, 1], moros: [1, 1], varkos: [3, 2], nivis: [1, 1],
  helion: [0, 0], lyra: [0, 0], silex: [0, 0],
} as const satisfies Record<PlanetId, readonly [Tier | 0, Tier | 0]>

function offer(layer: Theatre, tier: Tier, repair = false) {
  const title = layer === 'orbit' ? 'Orbitalanlage' : 'Bunker'
  const { cost, ticks } = repair ? repairs[tier] : fortStats[layer][tier]
  return { kind: 'fort', requires: null, cost, ticks, layer, tier, repair,
    name: title + ' ' + numerals[tier] + (repair ? ' reparieren' : '') } as const
}
export const fortProducts = {
  orbit1: offer('orbit', 1), orbit2: offer('orbit', 2), orbit3: offer('orbit', 3),
  ground1: offer('ground', 1), ground2: offer('ground', 2), ground3: offer('ground', 3),
  fixOrbit1: offer('orbit', 1, true), fixOrbit2: offer('orbit', 2, true), fixOrbit3: offer('orbit', 3, true),
  fixGround1: offer('ground', 1, true), fixGround2: offer('ground', 2, true), fixGround3: offer('ground', 3, true),
}
export type FortProduct = keyof typeof fortProducts
export const isFort = (key: string): key is FortProduct => Object.hasOwn(fortProducts, key)
export function nextFort(layer: Theatre, current: Installation | null): FortProduct | undefined {
  const damaged = !!current && current.hp < fortStats[layer][current.tier].hp
  const tier = damaged ? current.tier : (current?.tier ?? 0) + 1
  return (Object.keys(fortProducts) as FortProduct[]).find(k => {
    const job = fortProducts[k]
    return job.layer === layer && job.tier === tier && job.repair === damaged
  })
}
