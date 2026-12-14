export type Faction = 'imperium' | 'neutral' | 'chaos'
export type PlanetKind = 'ocean' | 'gas' | 'ice' | 'volcanic'

export const factions = {
  imperium: { name: 'Imperium der Menschheit', short: 'Imperium', color: '#f2cb82' },
  neutral: { name: 'Neutral', short: 'Neutral', color: '#adccde' },
  chaos: { name: 'Chaos', short: 'Chaos', color: '#ff8770' },
} as const satisfies Record<Faction, { name: string; short: string; color: string }>

interface Definition {
  readonly name: string
  readonly faction: Faction
  readonly kind: PlanetKind
  readonly terrain: string
  readonly description: string
  readonly capital: boolean
  /** Positions in the wide and tall sector projections, respectively. */
  readonly wide: readonly [number, number]
  readonly tall: readonly [number, number]
  readonly size: number
}

export const worlds = {
  asterion: {
    name: 'Asterion', faction: 'imperium', kind: 'ocean', terrain: 'Ozeanwelt',
    description: 'Aus den tiefen Meeren von Asterion ragen die Türme der imperialen Hauptstadt. Von hier aus sichert die Flotte den Zugang zum Vespera-Subsektor.',
    capital: true, wide: [0.17, 0.53], tall: [0.34, 0.83], size: 1.06,
  },
  helion: {
    name: 'Helion', faction: 'neutral', kind: 'gas', terrain: 'Gasriese',
    description: 'Zwischen den Ringen von Helion liegen die alten Lotsenstationen. Drei Warp-Routen treffen hier inmitten des Trümmerfelds aufeinander.',
    capital: false, wide: [0.423, 0.205], tall: [0.195, 0.35], size: 0.85,
  },
  varkos: {
    name: 'Varkos', faction: 'chaos', kind: 'volcanic', terrain: 'Vulkanwelt',
    description: 'Lavaströme zeichnen glühende Linien über die Nachtseite. In den schwarzen Festungen von Varkos liegt das Machtzentrum des Chaos.',
    capital: true, wide: [0.83, 0.365], tall: [0.635, 0.095], size: 1,
  },
  nivis: {
    name: 'Nivis', faction: 'neutral', kind: 'ice', terrain: 'Eiswelt',
    description: 'Unter dem Eispanzer von Nivis senden verlassene Relais noch immer ihre Signale. Sie weisen den Weg zu beiden Hauptwelten.',
    capital: false, wide: [0.59, 0.80], tall: [0.79, 0.55], size: 0.76,
  },
} as const satisfies Record<string, Definition>

export type PlanetId = keyof typeof worlds
export const planetIds = Object.keys(worlds) as PlanetId[]
export const home = 'asterion'
export const target = 'varkos'

export const routes = [
  { id: 'a-h', ticks: 8, from: 'asterion', to: 'helion' },
  { id: 'a-n', ticks: 10, from: 'asterion', to: 'nivis' },
  { id: 'h-n', ticks: 6, from: 'helion', to: 'nivis' },
  { id: 'h-v', ticks: 12, from: 'helion', to: 'varkos' },
  { id: 'n-v', ticks: 8, from: 'nivis', to: 'varkos' },
] as const satisfies readonly { id: string; from: PlanetId; to: PlanetId; ticks: number }[]

export function routeBetween(from: PlanetId, to: PlanetId): typeof routes[number] | undefined {
  return routes.find(route =>
    (route.from === from && route.to === to) || (route.from === to && route.to === from))
}

export function neighbours(id: PlanetId): PlanetId[] {
  return routes.flatMap(({ from, to }) => from === id ? [to] : to === id ? [from] : [])
}
