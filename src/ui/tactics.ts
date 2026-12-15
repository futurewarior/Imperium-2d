import { planetIds, worlds, type PlanetId } from '../data/sector'
import { outcome } from '../sim/campaign'
import { battleOutcome, requiredAttack, type Battle } from '../sim/combat'
import { knownEnemies, plannedTroops, shipsAt } from '../sim/movement'
import type { GameState } from '../sim/state'
import { holdsOrbit, landingBalance, supportRoutes } from '../sim/support'
import { flightsByArrival, flightStatus, travelTime } from './travel'

export function incomingTroops(state: GameState, to: PlanetId) {
  const inbound = state.flights.filter(f => f.to === to && f.faction === 'imperium' && f.troops > 0)
  return flightsByArrival(inbound)[0]
}

// Use exact arrival groups, not the rounded seconds shown in the HUD. A simultaneous
// enemy arrival interrupts the landing opportunity before the player can act.
export function landingForecast(state: GameState, to: PlanetId) {
  const flights = flightsByArrival(state.flights.filter(f => f.to === to))
  let balance = landingBalance(state, to)
  let incoming = 0
  let remainingMs = 0
  for (const [index, flight] of flights.entries()) {
    if (!balance.missing) break
    remainingMs = flight.remainingMs
    if (flight.faction === 'chaos') return { flights, kind: 'contact', remainingMs } as const
    incoming += flight.troops
    if (flights[index + 1]?.remainingMs === remainingMs) continue
    balance = landingBalance(state, to, incoming)
  }
  const kind = !incoming ? 'unchanged' : balance.missing ? 'short' : 'advantage'
  return { flights, kind, remainingMs, balance } as const
}

export function shortage(count: number) {
  return count + (count === 1 ? ' Trupp fehlt' : ' Trupps fehlen')
}

// Only the force already in orbit can participate in a landing now.
export function landingPreview(state: GameState, id: PlanetId) {
  const { aboard, defenders } = landingBalance(state, id)
  if (!aboard || !holdsOrbit(state, id)) return null
  return battleOutcome({
    kind: 'ground', attacker: 'imperium', defender: state.owners[id], attack: aboard, defense: defenders,
  })
}

export function reportSupport(state: GameState) {
  const { battle } = state
  if (!battle?.report || state.pendingBattles.length || outcome(state)) return null
  const to = battle.planet
  if (!holdsOrbit(state, to)) return null
  const preview = landingPreview(state, to)
  if (preview?.winner === 'imperium') {
    return 'Nach Landung · ' + preview.survivors + (preview.survivors === 1 ? ' Trupp' : ' Trupps') + ' am Boden'
  }
  const flight = incomingTroops(state, to)
  if (flight) {
    const cargo = flight.troops === 1 ? '1 Trupp' : flight.troops + ' Trupps'
    return cargo + ' im Anflug aus ' + worlds[flight.from].name + ' · ' + flightStatus(state, flight).seconds + ' s'
  }
  const option = supportRoutes(state, to)[0]
  if (!option) return shortage(landingBalance(state, to).missing) + ' zum Vorteil'
  return 'Verstärkung ab ' + worlds[option.from].name + ' möglich · ' + travelTime(option.from, to, state.speed).time
}

export function landingAdvice({ aboard, defenders, missing }: ReturnType<typeof landingBalance>) {
  if (!aboard) return 'Ohne Bodentrupps keine Landung'
  if (!defenders) return 'Boden unverteidigt'
  const ratio = aboard + ':' + defenders + ' · '
  if (!missing) return ratio + 'Vorteil'
  return ratio + shortage(missing)
}

export function landingSites(state: GameState) {
  if (state.battle || state.plan || outcome(state)) return []
  return planetIds.filter(id => holdsOrbit(state, id))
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
