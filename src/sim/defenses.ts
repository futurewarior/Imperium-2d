import type { Theatre } from '../data/archetypes'
import { fortStats, startingTiers, type DefenseState, type Installation, type Tier } from '../data/defenses'
import { worlds, type PlanetDefinition, perPlanet, type PlanetId } from '../data/atlas'
import { packs, type Army } from '../data/addons/registry'
import type { Faction } from '../data/sector'
import type { GameState } from './state'

export function fortName(side: Faction, layer: Theatre, planet?: PlanetId) {
  if (side !== 'neutral') return packs[side].forts[layer]
  if (layer === 'ground' && planet && planet !== 'nivis') return 'Neutraler Bunker'
  return layer === 'orbit' ? 'Verlassene Ringwacht' : 'Eisgewölbe'
}

export function intact(layer: Theatre, tier: Tier | 0): Installation | null {
  return tier ? { tier, hp: fortStats[layer][tier].hp } : null
}

export function neutralTier(world: PlanetDefinition) {
  if (world.capital || world.kind === 'forge' || world.neutralRole === 'industry') return 2
  return world.neutralRole === 'outpost' || world.kind === 'dune' ? 0 : 1
}

export function startTier(id: PlanetId, layer: Theatre, rules?: 1) {
  const world = worlds[id]
  if (rules === 1 && world.faction === 'neutral' && layer === 'ground') return neutralTier(world)
  return startingTiers[id][layer === 'orbit' ? 0 : 1]
}

export function neutralFort(id: PlanetId, layer: Theatre, tier: Tier, rules?: 1) {
  return worlds[id].faction === 'neutral' && tier === startTier(id, layer, rules)
}

export function defensesForStart(old?: Pick<GameState, 'ticks' | 'chaosOrders'>, rules?: 1): DefenseState {
  return {
    since: old?.ticks ?? 0, prior: old?.chaosOrders ?? 0, spent: 0,
    sites: perPlanet(id => {
      const orbital = startTier(id, 'orbit', rules), bunker = startTier(id, 'ground', rules)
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
