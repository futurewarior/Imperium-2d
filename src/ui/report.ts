import { playerOf } from '../data/addons/registry'
import type { Faction } from '../data/sector'
import type { Battle } from '../sim/combat'
import { cargoAt } from '../sim/orbit'
import type { GameState } from '../sim/state'

// Ship losses and the troops lost with those ships are separate in a v3 report.
export function transportLoss(battle: Battle) {
  const { kind, report, attacker } = battle
  if (kind !== 'orbit' || !report?.cargoLost) return null
  return { side: report.winner === attacker ? battle.defender : attacker, troops: report.cargoLost }
}

// A saved report already contains the result. Never replay combat to display it.
export function reportDetails(state: GameState) {
  const battle = state.battle
  if (!battle?.report) return null
  const { planet, kind, attacker, defender, report, retreat, attack, defense } = battle
  const site = state.production[planet]
  const owner = state.owners[planet]
  // Landing battles leave the attacking fleet in orbit even on defeat.
  const orbit = kind === 'ground' || report.winner === 'neutral' ? attacker : report.winner
  function balance(side: Faction, losses: number) {
    const won = report.winner === side
    if (retreat && side === playerOf(state)) {
      return { won, losses, survivors: (side === attacker ? attack : defense) - losses, withdrawing: true }
    }
    return { won, losses, survivors: won ? report.survivors : 0 }
  }
  return {
    attack: balance(attacker, report.attackerLosses),
    defense: balance(defender, report.defenderLosses),
    aboard: cargoAt(state, planet, orbit),
    stationed: site.units.troop,
    // Only the ground defender represents the previous owner of a completed garrison.
    garrison: site.buildings.includes('garrison')
      ? { from: kind === 'ground' ? defender : owner, to: owner }
      : null,
  }
}

export type ReportDetails = NonNullable<ReturnType<typeof reportDetails>>
