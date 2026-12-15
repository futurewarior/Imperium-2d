export const naval = ['ship', 'cruiser', 'battleship'] as const
export const land = ['troop', 'elite', 'walker'] as const
export const classIds = [...naval, ...land] as const
export type ClassId = typeof classIds[number]
export type LandId = typeof land[number]
export type Theatre = 'orbit' | 'ground'

export const classNames = {
  ship: 'Fregatte', cruiser: 'Kreuzer', battleship: 'Schlachtschiff',
  troop: 'Infanterie', elite: 'Elite', walker: 'Läufer',
} as const

export const classes = {
  orbit: naval,
  ground: land,
} as const

export const rankOf = { ship: 0, cruiser: 1, battleship: 2, troop: 0, elite: 1, walker: 2 } as const
export function theatreOf(id: ClassId): Theatre {
  return naval.some(key => key === id) ? 'orbit' : 'ground'
}

export interface Design {
  readonly name: string
  readonly weapon: string
  readonly cost: number
  readonly ticks: number
}
