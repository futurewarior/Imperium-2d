import type { ArtId } from '../../data/addons/contract'
import imperium_ship from './imperium-frigate.webp?inline'
import imperium_cruiser from './imperium-cruiser.webp?inline'
import imperium_battleship from './imperium-battleship.webp?inline'
import imperium_troop from './imperium-infantry.webp?inline'
import imperium_elite from './imperium-elite.webp?inline'
import imperium_walker from './imperium-walker.webp?inline'
import chaos_ship from './chaos-frigate.webp?inline'
import chaos_cruiser from './chaos-cruiser.webp?inline'
import chaos_battleship from './chaos-battleship.webp?inline'
import chaos_troop from './chaos-infantry.webp?inline'
import chaos_elite from './chaos-elite.webp?inline'
import chaos_walker from './chaos-walker.webp?inline'
import klans_ship from './klans-frigate.webp?inline'
import klans_cruiser from './klans-cruiser.webp?inline'
import klans_battleship from './klans-battleship.webp?inline'
import klans_troop from './klans-infantry.webp?inline'
import klans_elite from './klans-elite.webp?inline'
import klans_walker from './klans-walker.webp?inline'
import type { ClassId } from '../../data/classes'

export const classArt = {
  imperium: {
    ship: imperium_ship,
    cruiser: imperium_cruiser,
    battleship: imperium_battleship,
    troop: imperium_troop,
    elite: imperium_elite,
    walker: imperium_walker,
  },
  chaos: {
    ship: chaos_ship,
    cruiser: chaos_cruiser,
    battleship: chaos_battleship,
    troop: chaos_troop,
    elite: chaos_elite,
    walker: chaos_walker,
  },
  klans: {
    ship: klans_ship,
    cruiser: klans_cruiser,
    battleship: klans_battleship,
    troop: klans_troop,
    elite: klans_elite,
    walker: klans_walker,
  },
} as const satisfies Record<ArtId, Record<ClassId, string>>
