import { fleets } from '../assets/sprites/fleets'
import { ground } from '../assets/sprites/ground'
import { capitalArt, type CapitalId } from '../assets/sprites/planets'
import type { Side } from '../sim/orbit'

async function decode(label: string, url: string) {
  const image = new Image()
  image.setAttribute('src', url)
  try {
    await image.decode()
  } catch (cause) {
    throw new Error('Spielgrafik nicht lesbar: ' + label, { cause })
  }
  return image
}

async function loadSide(side: Side) {
  const [map, orbit, troop, garrison] = await Promise.all([
    decode(side + ' / map', fleets[side].map),
    decode(side + ' / orbit', fleets[side].orbit),
    decode(side + ' / troop', ground[side].troop),
    decode(side + ' / garrison', ground[side].garrison),
  ])
  return { map, orbit, troop, garrison }
}

// Resolve once, in parallel, before the first frame or a restored encounter.
const [imperium, chaos, asterion, varkos] = await Promise.all([
  loadSide('imperium'), loadSide('chaos'),
  decode('asterion', capitalArt.asterion), decode('varkos', capitalArt.varkos),
])
export const sprites = { imperium, chaos }
export const capitals = { asterion, varkos } satisfies Record<CapitalId, HTMLImageElement>
