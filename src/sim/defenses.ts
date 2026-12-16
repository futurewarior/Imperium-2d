import type { Theatre } from '../data/archetypes'
import { fortStats, startingTiers, type DefenseState, type Installation, type Tier } from '../data/defenses'
import { perPlanet, type PlanetId } from '../data/atlas'
import { packs, type Army } from '../data/addons/registry'
import type { Faction } from '../data/sector'
import type { GameState } from './state'

export function fortName(side: Faction, layer: Theatre) {
  if (side !== 'neutral') return packs[side].forts[layer]
  return layer === 'orbit' ? 'Verlassene Ringwacht' : 'Eisgewölbe'
}

export function intact(layer: Theatre, tier: Tier | 0): Installation | null {
  return tier ? { tier, hp: fortStats[layer][tier].hp } : null
}

export function defensesForStart(old?: Pick<GameState, 'ticks' | 'chaosOrders'>): DefenseState {
  return {
    since: old?.ticks ?? 0, prior: old?.chaosOrders ?? 0, spent: 0,
    sites: perPlanet(id => {
      const [orbital, bunker] = startingTiers[id]
      return { orbit: intact('orbit', old ? 0 : orbital), ground: intact('ground', old ? 0 : bunker) }
    }),
  }
}

export function fortAt(state: GameState, planet: PlanetId, layer: Theatre) {
  return state.defenses?.sites[planet][layer] ?? null
}

export function hostileFort(state: GameState, planet: PlanetId, layer: Theatre, side: Army) {
  return state.owners[planet] === side ? null : fortAt(state, planet, layer)
}

export function setFort(defenses: DefenseState, planet: PlanetId, layer: Theatre, fort: Installation | null): DefenseState {
  const sites = defenses.sites
  return { ...defenses, sites: { ...sites, [planet]: { ...sites[planet], [layer]: fort } } }
}
