import type { Faction } from './sector'

export type Army = Exclude<Faction, 'neutral'>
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

interface Design {
  readonly name: string
  readonly weapon: string
  readonly cost: number
  readonly ticks: number
}

export const designs = {
  imperium: {
    ship: { name: 'Lichtfalke', weapon: 'Sterntorpedo', cost: 30, ticks: 6 },
    cruiser: { name: 'Aurelia', weapon: 'Impulsfächer', cost: 48, ticks: 9 },
    battleship: { name: 'Bastion', weapon: 'Sonnenlanze', cost: 68, ticks: 13 },
    troop: { name: 'Legionäre', weapon: 'Melter', cost: 20, ticks: 4 },
    elite: { name: 'Goldene Wacht', weapon: 'Schnellfeuer', cost: 32, ticks: 7 },
    walker: { name: 'Koloss', weapon: 'Panzerbrecher', cost: 45, ticks: 10 },
  },
  chaos: {
    ship: { name: 'Dorn', weapon: 'Schattentorpedo', cost: 30, ticks: 6 },
    cruiser: { name: 'Nachtwind', weapon: 'Splitterfächer', cost: 44, ticks: 10 },
    battleship: { name: 'Abgrund', weapon: 'Risslanze', cost: 72, ticks: 12 },
    troop: { name: 'Aschenbund', weapon: 'Glutmelter', cost: 20, ticks: 4 },
    elite: { name: 'Blutgarde', weapon: 'Sturmfeuer', cost: 34, ticks: 6 },
    walker: { name: 'Malmer', weapon: 'Panzerbrecher', cost: 42, ticks: 11 },
  },
} as const satisfies Record<Army, Record<ClassId, Design>>

export const bonus = 3
export function unitStats(side: Army, id: ClassId) {
  const rank = rankOf[id]
  const ids = classes[theatreOf(id)]
  return {
    ...designs[side][id], power: rank + 2,
    strong: ids[rank === 0 ? 2 : rank - 1]!,
    weak: ids[rank === 2 ? 0 : rank + 1]!,
  }
}
