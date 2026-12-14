import { factions, type Faction, type PlanetId } from '../data/sector'
import { shipsAt } from '../sim/movement'
import type { GameState } from '../sim/state'
import { icon } from './icons'

export function ships(count: number) {
  return count + (count === 1 ? ' Raumschiff' : ' Raumschiffe')
}

export function troops(count: number) {
  return count + (count === 1 ? ' Bodentrupp' : ' Bodentrupps')
}

export function factionTag(faction: Faction) {
  const tag = document.createElement('span')
  tag.className = 'faction-tag ' + faction
  tag.append(icon(faction), factions[faction].short)
  return tag
}

export function orbitTag(state: GameState, id: PlanetId) {
  const own = shipsAt(state, id)
  const enemy = shipsAt(state, id, 'chaos')
  if (own && enemy) return 'Umkämpft'
  if (own || enemy) return factionTag(own ? 'imperium' : 'chaos')
  return 'Frei'
}
