export type Faction = 'imperium' | 'neutral' | 'chaos'
export type PlanetKind = 'ocean' | 'gas' | 'ice' | 'volcanic' | 'forge' | 'jungle' | 'dune' | 'storm'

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
    capital: true, wide: [0.09, 0.52], tall: [0.47, 0.97], size: 1.1,
  },
  helion: {
    name: 'Helion', faction: 'neutral', kind: 'gas', terrain: 'Gasriese',
    description: 'Zwischen den Ringen von Helion liegen die alten Lotsenstationen. Vier Warp-Routen treffen hier inmitten des Trümmerfelds aufeinander.',
    capital: false, wide: [0.45, 0.32], tall: [0.32, 0.47], size: 0.82,
  },
  varkos: {
    name: 'Varkos', faction: 'chaos', kind: 'volcanic', terrain: 'Vulkanwelt',
    description: 'Lavaströme zeichnen glühende Linien über die Nachtseite. In den schwarzen Festungen von Varkos liegt das Machtzentrum des Chaos.',
    capital: true, wide: [0.905, 0.45], tall: [0.53, 0.035], size: 1.04,
  },
  nivis: {
    name: 'Nivis', faction: 'neutral', kind: 'ice', terrain: 'Eiswelt',
    description: 'Unter dem Eispanzer von Nivis senden verlassene Relais noch immer ihre Signale. Sie weisen den Weg zu beiden Hauptwelten.',
    capital: false, wide: [0.56, 0.67], tall: [0.68, 0.53], size: 0.8,
  },
  karth: {
    name: 'Karth', faction: 'imperium', kind: 'forge', terrain: 'Schmiedewelt',
    description: 'Über den Kupferwüsten von Karth liegen die Docks der zweiten Flotte. Über Helion kann sie sich mit Verstärkungen aus Asterion vereinen.',
    capital: false, wide: [0.255, 0.09], tall: [0.16, 0.735], size: 0.79,
  },
  lyra: {
    name: 'Lyra', faction: 'neutral', kind: 'jungle', terrain: 'Dschungelwelt',
    description: 'Unter dem dichten Blätterdach verbergen sich verlassene Landeplätze. Die äußere Route von Karth führt hier direkt nach Varkos.',
    capital: false, wide: [0.695, 0.075], tall: [0.17, 0.205], size: 0.72,
  },
  silex: {
    name: 'Silex', faction: 'neutral', kind: 'dune', terrain: 'Wüstenwelt',
    description: 'Auf Silex versinken die Wracks alter Transportschiffe im Sand. Jenseits der Dünen beginnt die Route zur Festung Moros.',
    capital: false, wide: [0.285, 0.905], tall: [0.84, 0.79], size: 0.73,
  },
  moros: {
    name: 'Moros', faction: 'chaos', kind: 'storm', terrain: 'Sturmwelt',
    description: 'Violette Stürme verhüllen die Bastionen von Moros. Von hier lassen sich die Zugänge nach Nivis und Varkos kontrollieren.',
    capital: false, wide: [0.745, 0.91], tall: [0.84, 0.265], size: 0.85,
  },
} as const satisfies Record<string, Definition>

export type PlanetId = keyof typeof worlds
export const planetIds = Object.keys(worlds) as PlanetId[]
export const home = 'asterion'
export const target = 'varkos'

export function perPlanet<T>(create: (id: PlanetId) => T): Record<PlanetId, T> {
  return Object.fromEntries(planetIds.map(id => [id, create(id)])) as Record<PlanetId, T>
}

export const routes = [
  { id: 'a-h', ticks: 8, from: 'asterion', to: 'helion' },
  { id: 'a-n', ticks: 10, from: 'asterion', to: 'nivis' },
  { id: 'h-n', ticks: 6, from: 'helion', to: 'nivis' },
  { id: 'h-v', ticks: 12, from: 'helion', to: 'varkos' },
  { id: 'n-v', ticks: 8, from: 'nivis', to: 'varkos' },
  { id: 'a-k', ticks: 6, from: 'asterion', to: 'karth' },
  { id: 'k-h', ticks: 7, from: 'karth', to: 'helion' },
  { id: 'k-l', ticks: 10, from: 'karth', to: 'lyra' },
  { id: 'l-v', ticks: 7, from: 'lyra', to: 'varkos' },
  { id: 'a-s', ticks: 7, from: 'asterion', to: 'silex' },
  { id: 's-m', ticks: 10, from: 'silex', to: 'moros' },
  { id: 'm-n', ticks: 6, from: 'moros', to: 'nivis' },
  { id: 'm-v', ticks: 6, from: 'moros', to: 'varkos' },
] as const satisfies readonly { id: string; from: PlanetId; to: PlanetId; ticks: number }[]

export function routeBetween(from: PlanetId, to: PlanetId): typeof routes[number] | undefined {
  return routes.find(route =>
    (route.from === from && route.to === to) || (route.from === to && route.to === from))
}

export function neighbours(id: PlanetId): PlanetId[] {
  return routes.flatMap(({ from, to }) => from === id ? [to] : to === id ? [from] : [])
}
