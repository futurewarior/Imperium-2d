import { byArmy, packs, type Army } from './addons/registry'
export * from './atlas'
export type Faction = Army | 'neutral'

export const factions = {
  ...byArmy(id => packs[id].identity),
  neutral: { name: 'Neutral', short: 'Neutral', color: '#adccde' },
}
