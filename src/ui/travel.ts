import { regroupMs } from '../sim/retreat'
import { travelTicks } from '../sim/intel'
import { routeBetween, worlds, type PlanetId } from '../data/sector'
import { outcome } from '../sim/campaign'
import { TICK_MS, travelSeconds } from '../sim/clock'
import type { Flight } from '../sim/movement'
import type { GameState, Speed } from '../sim/state'

export function course(from: PlanetId, to: PlanetId) {
  return worlds[from].name + ' → ' + worlds[to].name
}

export function travelTime(from: PlanetId, to: PlanetId, speed: Speed, state?: GameState) {
  const route = routeBetween(from, to)
  if (!route) throw new Error('Warp-Route fehlt für ' + course(from, to))
  const ticks = state ? travelTicks(state, route) : route.ticks
  const seconds = ticks * TICK_MS / (1000 * speed)
  const time = String(seconds).replace('.', ',') + ' s'
  return { time, ticks, summary: ticks + ' Ticks · ' + time, atSpeed: time + ' bei ' + speed + '×' }
}

export function flightsByArrival(flights: readonly Flight[]) {
  // Use exact simulation time even when the displayed countdowns round to the same second.
  return [...flights].sort((a, b) => a.remainingMs - b.remainingMs || a.id - b.id)
}

export function flightStatus(state: GameState, flight: Flight) {
  const progress = flight.durationMs - flight.remainingMs
  const seconds = travelSeconds(flight.remainingMs, state.speed)
  const phase = outcome(state) ? 'Kampagne beendet'
    : flight.retreat ? flight.remainingMs <= regroupMs(flight) ? 'Sammeln · gesperrt' : 'Rückzug'
    : !state.paused ? 'Unterwegs'
    : progress ? 'Pausiert' : 'Wartet auf Fortsetzen'
  return { progress, seconds, phase }
}
