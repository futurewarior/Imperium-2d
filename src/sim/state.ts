import type { JournalEntry } from './commands'
import { type Field, type Receipt } from './salvage'
import type { Signal } from './events'
import { emptyHolds, type Holds } from './objectives'
import { scenarios, type Mode } from '../data/scenarios'
import type { DefenseState } from '../data/defenses'
import { defensesForStart } from './defenses'
import { START_REQUISITION } from '../data/economy'
import { canPair, defaultPlayer, frontOf, isArmy, packs, seatOf, type Army, type Session } from '../data/addons/registry'
import { perPlanet, worlds, type Faction, type PlanetId, type Seat } from '../data/sector'
import type { Charter } from './charters'
import type { CampaignEvent } from './campaign'
import type { Battle } from './combat'
import { basic, type Manifest, type Ranks } from './formations'
import type { Flight, MovePlan } from './movement'
import { initialProduction, type Production } from './production'

export interface BuildInfo {
  readonly version: string
  readonly commit: string
}

export type Speed = 1 | 2
export interface Roster {
  readonly ground: Ranks
  readonly imperium: Manifest
  readonly chaos: Manifest
}

export function emptyRosters() {
  return perPlanet((): Roster => ({
    ground: basic, imperium: { fleet: basic, troops: basic }, chaos: { fleet: basic, troops: basic },
  }))
}

// Missing campaign keys describe the original v4 start.
export interface GameState extends Session {
  readonly aiRules?: 2
  readonly neutralRules?: 1
  readonly expedition?: Expedition
  readonly selected: PlanetId
  readonly paused: boolean
  readonly build: BuildInfo
  readonly speed: Speed
  readonly ticks: number
  readonly remainderMs: number
  readonly requisition: number
  readonly lastDebitId: number
  readonly charters?: readonly Charter[]
  readonly defenses?: DefenseState
  readonly production: Production
  readonly rosters: Readonly<Record<PlanetId, Roster>>
  // Legacy v4 key for the computer-controlled side’s independent order counter.
  readonly chaosOrders: number
  readonly plan: MovePlan | null
  readonly flights: readonly Flight[]
  readonly lastFlightId: number
  readonly owners: Readonly<Record<PlanetId, Faction>>
  readonly visitingShips: Readonly<Record<PlanetId, number>>
  readonly chaosVisitors: Readonly<Record<PlanetId, number>>
  readonly cargo: Readonly<Record<Seat, Readonly<Record<PlanetId, number>>>>
  readonly battle: Battle | null
  readonly pendingBattles: readonly Battle[]
  readonly lastBattleId: number
  readonly log: readonly CampaignEvent[]
}

const emptyOrbit = () => perPlanet(() => 0)

export function initialState(build: BuildInfo, player: Army = defaultPlayer, opponent?: Army,
  aiRules?: 2, neutralRules?: 1): GameState {
  if (aiRules !== undefined && aiRules !== 2) throw new Error('Unbekannte KI-Regeln.')
  if (neutralRules !== undefined && neutralRules !== 1) throw new Error('Unbekannte Regeln für neutrale Welten.')
  return { ...classicState(build, player, opponent), defenses: defensesForStart(undefined, neutralRules),
    ...(aiRules !== undefined && { aiRules }), ...(neutralRules !== undefined && { neutralRules }) }
}

// Also used by migration tests to replay the original, unfortified starts.
export function classicState(build: BuildInfo, player: Army = defaultPlayer, opponent?: Army): GameState {
  if (!isArmy(player)) throw new Error('Unbekannte Fraktion.')
  const rival = opponent ?? packs[player].rival
  if (!isArmy(rival) || !canPair(player, rival)) throw new Error('Unzulässige Gegnerwahl.')
  const session = { player, rival }
  const alternate = rival !== packs[player].rival
  return {
    ...(alternate ? session : player === defaultPlayer ? {} : { player }),
    selected: frontOf(player, session).capital, paused: true, build, speed: 1,
    production: initialProduction(), rosters: emptyRosters(), chaosOrders: 0,
    plan: null, flights: [], lastFlightId: 0,
    owners: perPlanet(id => {
      const seat = worlds[id].faction
      return seat === 'neutral' ? seat : seat === seatOf(player, session) ? player : rival
    }),
    log: [],
    visitingShips: emptyOrbit(), chaosVisitors: emptyOrbit(),
    cargo: { imperium: emptyOrbit(), chaos: emptyOrbit() },
    battle: null, pendingBattles: [], lastBattleId: 0,
    ticks: 0, remainderMs: 0, requisition: START_REQUISITION, lastDebitId: 0,
  }
}

// Missing identifiers always reconstruct the historic rules, including in expedition journals.
export function startGame(build: BuildInfo, mode: Mode, storms = mode !== 'free', side?: Army, opponent?: Army,
  aiRules?: 2, neutralRules?: 1): GameState {
  const match = mode === 'free' ? initialState(build, side, opponent, aiRules, neutralRules)
    : initialState(build, scenarios[mode].player, scenarios[mode].rival, aiRules, neutralRules)
  return mode === 'free' && !storms ? match : { ...match, expedition: { mode, storms, holds: emptyHolds, signals: [], warning: null, fields: [], receipts: [], journal: [] } }
}

// The only entry point for newly created games.
export function freshGame(build: BuildInfo, mode: Mode = 'free', storms?: boolean, side?: Army, opponent?: Army) {
  return startGame(build, mode, storms, side, opponent, 2, 1)
}

// Only an imported campaign can carry a historical, already verified prefix.
// The live clock never advances under this schedule.
export interface PriorAiTiming {
  readonly untilMs: number
  readonly cadence: 'batch' | 'interval'
}

export interface Expedition {
  readonly priorAiTiming?: PriorAiTiming
  readonly journal: readonly JournalEntry[]
  readonly holds: Holds
  readonly signals: readonly Signal[]
  readonly fields: readonly Field[]
  readonly receipts: readonly Receipt[]
  readonly warning: number | null
  readonly mode: Mode
  readonly storms: boolean
}
