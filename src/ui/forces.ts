import { unitStats, type Army } from '../data/classes'
import { strength, type Wing } from '../sim/volley'
import { el } from './folio'
import { playerOf, rivalOf } from '../data/addons/registry'
import { factions, type Faction, type PlanetId } from '../data/sector'
import { fortAt } from '../sim/defenses'
import { shipsAt } from '../sim/orbit'
import type { GameState } from '../sim/state'
import { icon } from './icons'

export function combatStats(attack: number, hp: number, maximum?: number) {
  const stats = el('span', 'combat-stats')
  stats.title = 'ATK = Angriffskraft ohne Boni. LP = verbleibende Lebenspunkte.'
  stats.append(el('span', 'stat-atk', attack + ' ATK'), ' ', el('span', 'stat-hp', hp + (maximum ? '/' + maximum : '') + ' LP'))
  return stats
}

export function wingStats(side: Army, wing: Wing) {
  const attack = wing.squads.reduce((total, s) => total + s.count * unitStats(side, s.id).power, 0)
  const stats = combatStats(attack, strength(wing))
  stats.title += ' Im manuellen Gefecht feuert eine Klasse pro Runde.'
  return stats
}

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
export function orbitStatus(state: GameState, id: PlanetId): Faction | 'contested' | 'empty' {
  const own = shipsAt(state, id)
  const enemy = shipsAt(state, id, rivalOf(state))
  const fort = fortAt(state, id, 'orbit')
  if (fort && ((own && state.owners[id] !== playerOf(state)) || (enemy && state.owners[id] !== rivalOf(state)))) return 'contested'
  if (fort) return state.owners[id]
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
