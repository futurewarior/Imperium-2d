import { classArt } from '../assets/sprites/classes'
import { frontier } from '../assets/sprites/frontier'
import { fleets } from '../assets/sprites/fleets'
import { forts } from '../assets/sprites/forts'
import { ground } from '../assets/sprites/ground'
import { planetArt } from '../assets/sprites/planets'
import { perPlanet } from '../data/sector'
import type { ArtId } from '../data/addons/contract'
import { byArmy, packs } from '../data/addons/registry'

const ready: Promise<void>[] = []

function load(label: string, url: string) {
  const image = new Image()
  image.setAttribute('src', url)
  ready.push(image.decode().catch((cause: unknown) => {
    throw new Error('Spielgrafik nicht lesbar: ' + label, { cause })
  }))
  return image
}

function loadSide(side: ArtId) {
  return {
    map: load(side + ' / map', fleets[side].map),
    orbit: load(side + ' / orbit', fleets[side].orbit),
    troop: load(side + ' / troop', ground[side].troop),
    garrison: load(side + ' / garrison', ground[side].garrison),
    shipyard: load(side + ' / shipyard', ground[side].shipyard),
    fort: {
      orbit: load(side + ' / fort-orbit', forts[side].orbit),
      ground: load(side + ' / fort-ground', forts[side].ground),
    },
    frigate: load(side + ' / frigate', classArt[side].ship),
    infantry: load(side + ' / infantry', classArt[side].troop),
    cruiser: load(side + ' / cruiser', classArt[side].cruiser),
    battleship: load(side + ' / battleship', classArt[side].battleship),
    elite: load(side + ' / elite', classArt[side].elite),
    walker: load(side + ' / walker', classArt[side].walker),
  }
}

// Resolve once, in parallel, before the first frame or a restored encounter.
const sets = { imperium: loadSide('imperium'), chaos: loadSide('chaos'), klans: loadSide('klans') }
export const sprites = byArmy(id => sets[packs[id].art])
export const planets = perPlanet(id => load(id, planetArt[id]))
for (const [id, url] of Object.entries(frontier)) load(id, url)
await Promise.all(ready)
