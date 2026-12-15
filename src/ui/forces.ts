import { playerOf, rivalOf } from '../data/addons/registry'
import { factions, type Faction, type PlanetId } from '../data/sector'
import { shipsAt, type Side } from '../sim/orbit'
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

// Portrait and status text must agree, even when ground and orbit differ.
export function orbitStatus(state: GameState, id: PlanetId): Side | 'contested' | 'empty' {
  const own = shipsAt(state, id)
  const enemy = shipsAt(state, id, rivalOf(state))
  if (own && enemy) return 'contested'
  if (own || enemy) return own ? playerOf(state) : rivalOf(state)
  return 'empty'
}

export function orbitTag(state: GameState, id: PlanetId) {
  const status = orbitStatus(state, id)
  if (status === 'contested') return 'Umkämpft'
  if (status === 'empty') return 'Frei'
  return factionTag(status)
}
