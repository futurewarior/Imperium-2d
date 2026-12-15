import { planetIds, worlds, type PlanetId } from '../data/sector'
import { landingBlocker, requiredAttack, type Battle } from '../sim/combat'
import { knownEnemies, plannedTroops, shipsAt } from '../sim/movement'
import type { GameState } from '../sim/state'
import { holdsOrbit, landingBalance, supportRoutes } from '../sim/support'
import { flightsByArrival, flightStatus, travelTime } from './travel'

export function incomingTroops(state: GameState, to: PlanetId) {
  const inbound = state.flights.filter(f => f.to === to && f.faction === 'imperium' && f.troops > 0)
  return flightsByArrival(inbound)[0]
}

export function reportSupport(state: GameState) {
  const { battle } = state
  if (!battle?.report || state.pendingBattles.length) return null
  const to = battle.planet
  if (!holdsOrbit(state, to) || !landingBalance(state, to).missing) return null
  const flight = incomingTroops(state, to)
  if (flight) {
    const cargo = flight.troops === 1 ? '1 Trupp' : flight.troops + ' Trupps'
    return cargo + ' im Anflug aus ' + worlds[flight.from].name + ' · ' + flightStatus(state, flight).seconds + ' s'
  }
  const option = supportRoutes(state, to)[0]
  if (!option) return null
  return 'Verstärkung ab ' + worlds[option.from].name + ' möglich · ' + travelTime(option.from, to, state.speed).time
}

export function landingAdvice({ aboard, defenders, missing }: ReturnType<typeof landingBalance>) {
  if (!aboard) return 'Ohne Bodentrupps keine Landung'
  if (!defenders) return 'Boden unverteidigt'
  const ratio = aboard + ':' + defenders + ' · '
  if (!missing) return ratio + 'Vorteil'
  return ratio + missing + (missing === 1 ? ' Trupp fehlt' : ' Trupps fehlen')
}

export function landingSites(state: GameState) {
  return planetIds.filter(id => landingBlocker(state, id) === null)
}

export function favoredSide(battle: Battle) {
  return battle.attack >= requiredAttack(battle.kind, battle.defense) ? battle.attacker : battle.defender
}

// A snapshot of the chosen fleet and the current orbit. Other flights may still change the odds.
export function routeAdvice(state: GameState) {
  const plan = state.plan
  if (!plan?.to) return null
  const { to } = plan
  const enemy = knownEnemies(state, to).ship
  const ships = plan.ships + shipsAt(state, to)
  const orbit = enemy ? 'Orbit ' + ships + ':' + enemy : ''
  const missing = requiredAttack('orbit', enemy) - ships
  if (missing > 0) {
    return { orbit: '', risk: true, text: orbit + ' · ' + missing + (missing === 1 ? ' Schiff fehlt' : ' Schiffe fehlen') }
  }
  if (state.owners[to] === 'imperium') {
    return { orbit, risk: false, text: enemy ? 'Orbit zurückerobern' : 'Nachschub landet automatisch' }
  }
  const landing = landingBalance(state, to, plannedTroops(state))
  if (!landing.aboard) {
    return { orbit, risk: true, text: enemy ? 'Keine Landung möglich' : landingAdvice(landing) }
  }
  if (landing.defenders) {
    return { orbit, risk: landing.missing > 0, text: 'Boden ' + landingAdvice(landing) }
  }
  return { orbit, risk: false, text: enemy ? 'Danach Landung starten' : 'Nach Ankunft Landung starten' }
}
