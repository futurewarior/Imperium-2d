import asterion from './asterion.webp?inline'
import helion from './helion.webp?inline'
import varkos from './varkos.webp?inline'
import nivis from './nivis.webp?inline'
import karth from './karth.webp?inline'
import lyra from './lyra.webp?inline'
import silex from './silex.webp?inline'
import moros from './moros.webp?inline'
import type { PlanetId } from '../../data/sector'

// Terrain follows the world, even if its owner or orbit changes.
export const planetArt = {
  asterion, helion, varkos, nivis, karth, lyra, silex, moros,
} as const satisfies Record<PlanetId, string>

// All orthographic exports keep the same disc scale, including Helion with its rings.
export const discRadius = 224
