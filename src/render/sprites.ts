import { fleets } from '../assets/sprites/fleets'
import { ground, type GroundSprite } from '../assets/sprites/ground'
import type { Side } from '../sim/orbit'

async function decode(side: Side, view: 'map' | 'orbit' | GroundSprite) {
  const image = new Image()
  const url = view === 'map' || view === 'orbit' ? fleets[side][view] : ground[side][view]
  image.setAttribute('src', url)
  try {
    await image.decode()
  } catch (cause) {
    throw new Error('Spielgrafik nicht lesbar: ' + side + ' / ' + view, { cause })
  }
  return image
}

async function loadSide(side: Side) {
  const [map, orbit, troop, garrison] = await Promise.all([
    decode(side, 'map'), decode(side, 'orbit'), decode(side, 'troop'), decode(side, 'garrison'),
  ])
  return { map, orbit, troop, garrison }
}

// Resolve once, in parallel, before the first frame or a restored encounter.
const [imperium, chaos] = await Promise.all([loadSide('imperium'), loadSide('chaos')])
export const sprites = { imperium, chaos }
