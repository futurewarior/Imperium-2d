import { factions, worlds, type PlanetId } from '../data/sector'
import type { Flight } from '../sim/movement'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { ships, troops } from './forces'
import { icon } from './icons'
import { course, flightsByArrival, flightStatus } from './travel'

function label(name: string, value: string) {
  const span = document.createElement('span')
  span.className = name
  span.textContent = value
  return span
}

function journey(flight: Flight, inspect: (id: PlanetId) => void) {
  const row = document.createElement('button')
  row.type = 'button'
  row.className = 'journey ' + flight.faction
  row.dataset.flight = String(flight.id)
  row.onclick = () => inspect(flight.to)
  const faction = factions[flight.faction].short
  const name = course(flight.from, flight.to)
  const route = document.createElement('strong')
  route.textContent = name
  const info = label('journey-state', '')
  const phase = label('flight-phase', '')
  const crew = ships(flight.ships)
  const cargo = troops(flight.troops)
  info.append(crew, ' · ', label('flight-troops', cargo), label('phase-dot', ' · '), phase)
  const eta = label('eta', '')
  const bar = document.createElement('progress')
  bar.max = flight.durationMs
  bar.setAttribute('aria-label', 'Reisefortschritt')
  row.append(icon(flight.faction), label('flight-id', faction + ' · Flug ' + flight.id), route, info, eta, bar, icon('target'))

  function update(state: GameState, current: Flight) {
    const status = flightStatus(state, current)
    bar.value = status.progress
    phase.textContent = status.phase
    eta.textContent = status.seconds + ' s'
    row.setAttribute('aria-label', faction + ', Flug ' + flight.id + ', ' + name + ', ' + crew
      + ', ' + cargo + ' an Bord, ' + status.phase + ', noch ' + status.seconds + ' Sekunden. Ziel auf der Karte zeigen')
  }
  return { id: flight.id, row, update }
}

export function journeyList(inspect: (id: PlanetId) => void, notice: (message: string) => void) {
  const list = byId('journeys')
  let rows: ReturnType<typeof journey>[] = []
  return (state: GameState, previous?: GameState) => {
    const { paused, speed } = state
    if (previous?.flights === state.flights && paused === previous.paused && speed === previous.speed
      && state.owners === previous.owners) return
    const flights = flightsByArrival(state.flights)
    if (!previous || flights.length !== rows.length || flights.some((f, i) => f.id !== rows[i]?.id)) {
      rows = flights.map(flight => journey(flight, inspect))
      list.replaceChildren(...rows.map(entry => entry.row))
      const arrivals = previous?.flights.filter(old => !flights.some(current => current.id === old.id))
      if (arrivals?.length && !state.battle) {
        notice(arrivals.map(f => (f.faction === 'chaos' ? 'Chaos · ' : '') + ships(f.ships)
          + ' im Orbit von ' + worlds[f.to].name).join(' · '))
      }
    }
    byId('flight-count').textContent = String(flights.length)
    byId('flight-status').textContent = flights.length
      ? 'Restzeit bei ' + speed + '×'
      : 'Keine Flotten unterwegs. Wähle eine Welt mit eigenen Schiffen und tippe auf „Verlegen“.'
    flights.forEach((flight, index) => rows[index]!.update(state, flight))
  }
}
