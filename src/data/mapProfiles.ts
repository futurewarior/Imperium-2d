import { classicRoutes, frontierRoutes, type WarpRoute } from './warpRoutes'

export type Seat = 'imperium' | 'chaos'
export type PlanetKind = 'ocean' | 'gas' | 'ice' | 'volcanic' | 'forge' | 'jungle' | 'dune' | 'storm'

export interface PlanetDefinition {
  readonly name: string
  readonly faction: Seat | 'neutral'
  readonly kind: PlanetKind
  readonly neutralRole?: 'outpost' | 'industry'
  readonly terrain: string
  readonly description: string
  readonly capital: boolean
  /** Positions in the wide and tall sector projections, respectively. */
  readonly wide: readonly [number, number]
  readonly tall: readonly [number, number]
  readonly size: number
}

const classicWorlds = {
  asterion: {
    name: 'Asterion', faction: 'imperium', kind: 'ocean', terrain: 'Ozeanwelt',
    description: 'Aus den tiefen Meeren von Asterion ragen die Fluttürme der Hauptstadt. Von hier aus sichert die Flotte den Zugang zum Vespera-Subsektor.',
    capital: true, wide: [0.09, 0.52], tall: [0.47, 0.97], size: 1.1,
  },
  helion: {
    neutralRole: 'outpost',
    name: 'Helion', faction: 'neutral', kind: 'gas', terrain: 'Gasriese',
    description: 'Zwischen den Ringen von Helion liegen die alten Lotsenstationen. Vier Warp-Routen treffen hier inmitten des Trümmerfelds aufeinander.',
    capital: false, wide: [0.45, 0.32], tall: [0.32, 0.47], size: 0.82,
  },
  varkos: {
    name: 'Varkos', faction: 'chaos', kind: 'volcanic', terrain: 'Vulkanwelt',
    description: 'Lavaströme zeichnen glühende Linien über die Nachtseite. Aus den schwarzen Festungen von Varkos werden die äußeren Routen kontrolliert.',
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
    neutralRole: 'industry',
    name: 'Silex', faction: 'neutral', kind: 'dune', terrain: 'Wüstenwelt',
    description: 'Auf Silex versinken die Wracks alter Transportschiffe im Sand. Jenseits der Dünen beginnt die Route zur Festung Moros.',
    capital: false, wide: [0.285, 0.905], tall: [0.84, 0.79], size: 0.73,
  },
  moros: {
    name: 'Moros', faction: 'chaos', kind: 'storm', terrain: 'Sturmwelt',
    description: 'Violette Stürme verhüllen die Bastionen von Moros. Von hier lassen sich die Zugänge nach Nivis und Varkos kontrollieren.',
    capital: false, wide: [0.745, 0.91], tall: [0.84, 0.265], size: 0.85,
  },
} as const satisfies Record<string, PlanetDefinition>

const frontierWorlds = {
  ...classicWorlds,
  thalass: {
    name: 'Thalass', faction: 'neutral', kind: 'storm', terrain: 'Kristallnebel',
    description: 'In den Kristallnebeln um Thalass wachen die Resonanz-Hüter über alte Schwingungen. Wo die Nebel singen, verstummt der Funk.',
    capital: false, wide: [0.045, 0.18], tall: [0.065, 0.91], size: 0.78,
  },
  'kor-vael': {
    name: 'Kor-Vael', faction: 'neutral', kind: 'ice', terrain: 'Vereiste Trümmer',
    description: 'Aus den kalten Trümmern von Kor-Vael stoßen die Schalenläufer in den Grenzraum vor. Ihre Beute nutzen sie für die Brut und den Bau neuer Panzer.',
    capital: false, wide: [0.96, 0.81], tall: [0.94, 0.075], size: 0.8,
  },
  'ferrum-ix': {
    name: 'Ferrum-IX', faction: 'neutral', kind: 'forge', terrain: 'Ausgebrannte Schmiedewelt',
    description: 'In den stillgelegten Gießereien von Ferrum-IX sucht der Graue Konvent nach alten Kernen. Über den Ruinen lauern die Kaperer der Freien Schrottflotte.',
    capital: false, wide: [0.96, 0.12], tall: [0.08, 0.04], size: 0.76,
  },
} as const satisfies typeof classicWorlds & Record<string, PlanetDefinition>

// The definition keys are the active IDs, in simulation order. Map rules are
// versioned independently of the save format and the public game version.
function defineMap<
  Id extends string, Version extends number, W extends Record<string, PlanetDefinition>,
  R extends readonly WarpRoute<keyof W & string>[],
>(id: Id, rulesVersion: Version, worlds: W, routes: R) {
  type Planet = keyof W & string
  const planetIds = Object.keys(worlds) as Planet[]

  function routeBetween(from: Planet, to: Planet): R[number] | undefined {
    return routes.find(route =>
      (route.from === from && route.to === to) || (route.from === to && route.to === from))
  }

  function neighbours(id: Planet): Planet[] {
    return routes.flatMap(({ from, to }) => from === id ? [to] : to === id ? [from] : [])
  }

  return Object.freeze({
    id, rulesVersion, worlds: Object.freeze(worlds), planetIds: Object.freeze(planetIds),
    routes: Object.freeze(routes), routeBetween, neighbours,
  })
}

const classic = defineMap('classic', 1, classicWorlds, classicRoutes)
const frontier = defineMap('frontier', 1, frontierWorlds, frontierRoutes)
export const mapProfiles = Object.freeze({ [classic.id]: classic, [frontier.id]: frontier })
export const defaultMap = classic

export type MapId = keyof typeof mapProfiles
export type MapProfile<Id extends MapId = MapId> = typeof mapProfiles[Id]
export type MapPlanetId<Id extends MapId = MapId> = MapProfile<Id>['planetIds'][number]

export function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && Object.hasOwn(mapProfiles, value)
}

export function isActivePlanet<Id extends MapId>(mapId: Id, value: unknown): value is MapPlanetId<Id> {
  return typeof value === 'string' && Object.hasOwn(mapProfiles[mapId].worlds, value)
}
