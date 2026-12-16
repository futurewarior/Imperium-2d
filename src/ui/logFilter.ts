import type { CampaignEvent } from '../sim/campaign'

export const logFilters = ['Alle', 'Gefechte', 'Flotten', 'Ausbau'] as const
export type LogFilter = typeof logFilters[number]

const group: Record<CampaignEvent['kind'], Exclude<LogFilter, 'Alle'>> = {
  battery: 'Ausbau', bunker: 'Ausbau', tithe: 'Ausbau', industry: 'Ausbau',
  shipyard: 'Ausbau', garrison: 'Ausbau', ship: 'Ausbau', troop: 'Ausbau',
  cruiser: 'Ausbau', battleship: 'Ausbau', elite: 'Ausbau', walker: 'Ausbau',
  departure: 'Flotten', arrival: 'Flotten',
  contact: 'Gefechte', orbit: 'Gefechte', landing: 'Gefechte', capture: 'Gefechte',
  repelled: 'Gefechte', victory: 'Gefechte', defeat: 'Gefechte',
}

export function filterLog(entries: readonly CampaignEvent[], filter: LogFilter) {
  return filter === 'Alle' ? entries : entries.filter(entry => group[entry.kind] === filter)
}
