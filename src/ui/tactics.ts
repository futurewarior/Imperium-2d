import { finalBlocker } from '../sim/objectives'
import { shadow } from '../sim/intel'
import { objectiveOf, playerOf, rivalOf } from '../data/addons/registry'
import { planetIds, worlds, type PlanetId } from '../data/sector'
import { hostileFort } from '../sim/defenses'
import { outcome } from '../sim/campaign'
import { assessment, battleOutcome, forces, type Battle } from '../sim/combat'
import { aboardAt, fleetAt, groundAt } from '../sim/orbit'
import { compare, group, join, specialists, standardNeeded } from '../sim/formations'
import { embarked, planFleet } from '../sim/movement'
import type { GameState } from '../sim/state'
import { holdsOrbit, landingBalance, supportRoutes } from '../sim/support'
import { flightsByArrival, flightStatus, travelTime } from './travel'

export function incomingTroops(state: GameState, to: PlanetId) {
  const inbound = state.flights.filter(f => f.to === to && f.faction === playerOf(state) && f.troops > 0)
  return flightsByArrival(inbound)[0]
}

// Use exact arrival groups, not the rounded seconds shown in the HUD. A simultaneous
// enemy arrival interrupts the landing opportunity before the player can act.
export function landingForecast(state: GameState, to: PlanetId) {
  const flights = flightsByArrival(state.flights.filter(f => f.to === to))
  let balance = landingBalance(state, to)
  let incoming = group(0)
  let remainingMs = 0
  for (const [index, flight] of flights.entries()) {
    if (!balance.missing) break
    remainingMs = flight.remainingMs
    if (flight.faction === rivalOf(state)) return { flights, kind: 'contact', remainingMs } as const
    incoming = join(incoming, group(flight.troops, flight.manifest?.troops))
    if (flights[index + 1]?.remainingMs === remainingMs) continue
    balance = landingBalance(state, to, incoming)
  }
  const kind = !incoming.total ? 'unchanged' : balance.missing ? 'short' : 'advantage'
  return { flights, kind, remainingMs, balance } as const
}

export function shortage(count: number) {
  return count + (count === 1 ? ' Trupp fehlt' : ' Trupps fehlen')
}

// Only the force already in orbit can participate in a landing now.
export function landingPreview(state: GameState, id: PlanetId) {
  const aboard = aboardAt(state, id)
  if (!aboard.total || !holdsOrbit(state, id)) return null
  const fort = hostileFort(state, id, 'ground', playerOf(state))
  return battleOutcome({
    ...(fort ? { siege: { fort, moves: [] } } : {}),
    kind: 'ground', attacker: playerOf(state), defender: state.owners[id], ...forces(aboard, groundAt(state, id)),
  })
}

export function reportSupport(state: GameState) {
  const { battle } = state
  if (!battle?.report || state.pendingBattles.length || outcome(state)) return null
  const to = battle.planet
  if (!holdsOrbit(state, to)) return null
  if (to === objectiveOf(state) && finalBlocker(state)) return null
  const preview = landingPreview(state, to)
  if (preview?.winner === playerOf(state)) {
    return 'Nach Landung · ' + preview.survivors + (preview.survivors === 1 ? ' Trupp' : ' Trupps') + ' am Boden'
  }
  const flight = incomingTroops(state, to)
  if (flight) {
    const cargo = flight.troops === 1 ? '1 Trupp' : flight.troops + ' Trupps'
    return cargo + ' im Anflug aus ' + worlds[flight.from].name + ' · ' + flightStatus(state, flight).seconds + ' s'
  }
  const option = supportRoutes(state, to)[0]
  if (!option) {
    const balance = landingBalance(state, to)
    return balance.points ? 'Benötigt · +' + balance.missing + ' Infanterie' : shortage(balance.missing) + ' zum Vorteil'
  }
  return 'Verstärkung ab ' + worlds[option.from].name + ' möglich · ' + travelTime(option.from, to, state.speed, state).time
}

export function landingAdvice(balance: ReturnType<typeof landingBalance>) {
  const { aboard, defenders, missing, points } = balance
  if (!aboard) return 'Ohne Bodentrupps keine Landung'
  if (balance.bunker) return 'Bunker ' + balance.bunker + ' LP · ' + (missing ? '+' + missing + ' Infanterie nötig' : 'Vorteil')
  if (!defenders) return 'Boden unverteidigt'
  const ratio = points ? points + ' Pkt. · ' : aboard + ':' + defenders + ' · '
  if (!missing) return ratio + 'Vorteil'
  if (points) return ratio + '+' + missing + ' Infanterie nötig'
  return ratio + shortage(missing)
}

export function landingSites(state: GameState) {
  if (state.battle || state.plan || outcome(state)) return []
  return planetIds.filter(id => holdsOrbit(state, id))
}

export function favoredSide(battle: Battle, player = battle.attacker) {
  return assessment(battle, player).won ? battle.attacker : battle.defender
}

// A snapshot of the chosen fleet and the current orbit. Other flights may still change the odds.
export function routeAdvice(state: GameState) {
  const plan = state.plan
  if (!plan?.to) return null
  const { to } = plan
  if (shadow(state, to)) return { orbit: '', risk: true, text: 'Funkschatten · Prognose erst vor Ort möglich' }
  const opponent = fleetAt(state, to, rivalOf(state))
  const enemy = opponent.total
  const fleet = join(planFleet(plan), fleetAt(state, to))
  const { left, right } = compare('orbit', fleet, opponent)
  const mixed = specialists(fleet) || specialists(opponent)
  let orbit = !enemy ? '' : mixed ? 'Orbit ' + left.score + ':' + right.score + ' Pkt.' : 'Orbit ' + fleet.total + ':' + enemy
  const fort = hostileFort(state, to, 'orbit', playerOf(state))
  if (fort) {
    const result = assessment({ kind: 'orbit', attacker: playerOf(state), defender: state.owners[to],
      ...forces(fleet, opponent), siege: { fort, moves: [] } })
    orbit = 'Orbitalverteidigung · ' + fort.hp + ' LP'
    if (!result.won) return { orbit: '', risk: true, text: 'Orbit nicht gesichert · Anlage ' + fort.hp + ' LP · Flotte verstärken' }
  }
  const missing = fort ? 0 : standardNeeded('orbit', fleet, opponent)
  if (missing > 0) {
    if (mixed) return { orbit: '', risk: true, text: orbit + ' · +' + missing + (missing === 1 ? ' Fregatte nötig' : ' Fregatten nötig') }
    return { orbit: '', risk: true, text: orbit + ' · ' + missing + (missing === 1 ? ' Schiff fehlt' : ' Schiffe fehlen') }
  }
  if (state.owners[to] === playerOf(state)) {
    return { orbit, risk: false, text: enemy ? 'Orbit zurückerobern' : 'Nachschub landet automatisch' }
  }
  const landing = landingBalance(state, to, embarked(state, plan))
  if (!landing.aboard) {
    return { orbit, risk: true, text: enemy ? 'Keine Landung möglich' : landingAdvice(landing) }
  }
  const barrier = to === objectiveOf(state) && finalBlocker(state)
  if (barrier) return { orbit, risk: true, text: 'Landung gesperrt · ' + barrier }
  if (landing.defenders) {
    return { orbit, risk: landing.missing > 0, text: 'Boden ' + landingAdvice(landing) }
  }
  return { orbit, risk: false, text: enemy ? 'Danach Landung starten' : 'Nach Ankunft Landung starten' }
}
