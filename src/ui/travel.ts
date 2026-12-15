import { routeBetween, worlds, type PlanetId } from '../data/sector'
import { outcome } from '../sim/campaign'
import { TICK_MS, travelSeconds } from '../sim/clock'
import { knownEnemies, plannedTroops, type Flight } from '../sim/movement'
import type { GameState, Speed } from '../sim/state'

export function course(from: PlanetId, to: PlanetId) {
  return worlds[from].name + ' → ' + worlds[to].name
}

export function travelTime(from: PlanetId, to: PlanetId, speed: Speed) {
  const route = routeBetween(from, to)
  if (!route) throw new Error('Warp-Route fehlt für ' + course(from, to))
  const seconds = route.ticks * TICK_MS / (1000 * speed)
  const time = String(seconds).replace('.', ',') + ' s'
  return { time, detail: route.ticks + ' Ticks · ' + time + ' bei ' + speed + '×' }
}

export function routeAdvice(state: GameState, to: PlanetId) {
  const defended = knownEnemies(state, to).ship > 0
  if (state.owners[to] === 'imperium') {
    return defended ? 'Feindlicher Orbit. Zuerst das Raumgefecht gewinnen.' : 'Eigene Welt. Nachschub geht bei freiem Orbit an Land.'
  }
  if (!plannedTroops(state)) return 'Ohne Bodentrupps ist keine Landung möglich.'
  return defended ? 'Zuerst den Orbit sichern, dann die Landung starten.' : 'Zur Eroberung nach Ankunft die Landung starten.'
}

export function flightsByArrival(flights: readonly Flight[]) {
  // Use exact simulation time even when the displayed countdowns round to the same second.
  return [...flights].sort((a, b) => a.remainingMs - b.remainingMs || a.id - b.id)
}

export function flightStatus(state: GameState, flight: Flight) {
  const progress = flight.durationMs - flight.remainingMs
  const seconds = travelSeconds(flight.remainingMs, state.speed)
  const phase = outcome(state) ? 'Kampagne beendet' : !state.paused ? 'Unterwegs'
    : progress ? 'Pausiert' : 'Wartet auf Fortsetzen'
  return { progress, seconds, phase }
}
