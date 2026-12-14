import { factions, neighbours, routeBetween, worlds, type Faction, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import { drawOrbitShip } from '../render/ship'
import { outcome } from '../sim/campaign'
import { TICK_MS, travelSeconds } from '../sim/clock'
import { knownEnemies, moveBlocker, shipsAt, type Flight, type MovementCommand } from '../sim/movement'
import type { GameState } from '../sim/state'
import { showCargo } from './cargo'
import { byId } from './dom'
import { ships, troops } from './forces'
import { icon } from './icons'

type Issue = (command: MovementCommand) => void

function course(from: PlanetId, to: PlanetId) {
  return worlds[from].name + ' → ' + worlds[to].name
}

function destination(from: PlanetId, to: PlanetId, owner: Faction, issue: Issue) {
  const route = routeBetween(from, to)
  if (!route) throw new Error('Warp-Route fehlt für ' + course(from, to))
  const world = worlds[to]
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'destination ' + owner
  button.dataset.planet = to
  button.setAttribute('aria-label', world.name + ' als Ziel wählen')
  const art = document.createElement('canvas')
  art.width = 120
  art.height = 80
  art.setAttribute('aria-hidden', 'true')
  portrait(art, to, true)
  const name = document.createElement('span')
  name.append(icon(owner), world.name)
  const duration = document.createElement('small')
  duration.textContent = route.ticks + ' Ticks'
  button.append(art, name, duration, icon('right'))
  button.onclick = () => issue({ type: 'previewMove', to })
  return button
}

function showPlan(state: GameState, issue: Issue) {
  const plan = state.plan
  byId('inspector').classList.toggle('planning', !!plan)
  const transfer = byId('transfer')
  transfer.hidden = !plan
  if (!plan) return
  const { from, to } = plan
  transfer.scrollTop = 0
  byId('choices').hidden = !!to
  byId('preview').hidden = !to
  byId('embarking').textContent = ships(plan.ships)
  byId('itinerary').textContent = to ? course(from, to) : 'Ab ' + worlds[from].name
  byId('target-art').hidden = !to
  portrait(byId('origin-art'), from, true)
  if (!to) {
    byId('destinations').replaceChildren(...neighbours(from).map(id => destination(from, id, state.owners[id], issue)))
    return
  }
  portrait(byId('target-art'), to, true)
}

function showForces(state: GameState, to: PlanetId) {
  const { ship, troop } = knownEnemies(state, to)
  const forces = byId('opposition')
  forces.classList.toggle('hostile', !!(ship || troop))
  if (ship || troop) {
    forces.replaceChildren(icon('chaos'), ships(ship) + ' · ' + troops(troop))
  } else {
    forces.textContent = 'Keine bekannt'
  }
}

function journey(flight: Flight, inspect: (id: PlanetId) => void) {
  const row = document.createElement('button')
  row.type = 'button'
  row.className = 'journey ' + flight.faction
  row.dataset.flight = String(flight.id)
  row.onclick = () => inspect(flight.to)
  const route = document.createElement('strong')
  route.textContent = course(flight.from, flight.to)
  const info = document.createElement('span')
  info.className = 'journey-state'
  const eta = document.createElement('span')
  eta.className = 'eta'
  const bar = document.createElement('progress')
  bar.max = flight.durationMs
  bar.setAttribute('aria-label', 'Reisefortschritt')
  row.append(icon(flight.faction), route, info, eta, bar)
  return row
}

export function fleetPanel(issue: Issue, inspect: (id: PlanetId) => void, notice: (message: string) => void) {
  const vessel = byId<HTMLCanvasElement>('transfer-ship')
  const ctx = vessel.getContext('2d')
  if (!ctx) throw new Error('Die Flottenvorschau benötigt Canvas 2D.')
  drawOrbitShip(ctx, 'imperium', vessel.width / 2, vessel.height / 2, vessel.width)
  const move = byId<HTMLButtonElement>('move')
  const list = byId('journeys')
  move.onclick = () => issue({ type: 'beginMove' })
  byId('cancel-move').onclick = () => issue({ type: 'cancelMove' })
  byId('change-destination').onclick = () => issue({ type: 'changeDestination' })
  byId('send-fleet').onclick = () => issue({ type: 'sendFleet' })

  function refresh(state: GameState, previous?: GameState) {
    const { selected, plan, flights, speed, paused } = state
    // Keep focus and the sheet's scroll position when only the load changes.
    const routeChanged = !previous || plan?.from !== previous.plan?.from || plan?.to !== previous.plan?.to
      || plan?.ships !== previous.plan?.ships
    if (routeChanged) showPlan(state, issue)
    if (plan?.to && (routeChanged || state.production !== previous.production || state.cargo !== previous.cargo)) {
      showForces(state, plan.to)
    }
    if (plan?.to && (plan !== previous?.plan || state.production[plan.from].units.troop !== previous.production[plan.from].units.troop
      || state.cargo.imperium[plan.from] !== previous.cargo.imperium[plan.from])) {
      showCargo(state, issue)
    }
    if (plan?.to && (routeChanged || speed !== previous.speed)) {
      const route = routeBetween(plan.from, plan.to)
      if (!route) throw new Error('Ungültige Routenvorschau')
      const seconds = travelSeconds(route.ticks * TICK_MS, speed)
      byId('travel-time').textContent = route.ticks + ' Ticks · ' + seconds + ' s bei ' + speed + '×'
    }
    const ready = shipsAt(state, selected)
    if (!previous || previous.selected !== selected || state.owners !== previous.owners || ready !== shipsAt(previous, selected)) {
      const reason = moveBlocker(state, selected)
      move.disabled = reason !== null
      byId('fleet-count').textContent = ready ? ships(ready) + ' im Orbit' : 'Keine eigenen Schiffe'
      move.title = reason ?? 'Eigene Flotte verlegen'
      byId('dock').dataset.ready = String(ready)
    }

    if (previous?.flights === flights && paused === previous.paused && speed === previous.speed && state.owners === previous.owners) return
    if (flights.length !== previous?.flights.length || flights.some((f, i) => f.id !== previous.flights[i]?.id)) {
      list.replaceChildren(...flights.map(flight => journey(flight, inspect)))
      const arrivals = previous?.flights.filter(old => !flights.some(current => current.id === old.id))
      if (arrivals?.length && !state.battle) {
        notice(arrivals.map(f => (f.faction === 'chaos' ? 'Chaos · ' : '') + ships(f.ships)
          + ' im Orbit von ' + worlds[f.to].name).join(' · '))
      }
    }
    flights.forEach((flight, index) => {
      const row = list.children[index]!
      const progress = row.querySelector('progress')!
      progress.value = flight.durationMs - flight.remainingMs
      const seconds = travelSeconds(flight.remainingMs, speed)
      const phase = outcome(state) ? 'Kampagne beendet' : !paused ? 'Unterwegs' : progress.value ? 'Pausiert' : 'Wartet auf Fortsetzen'
      const load = flight.troops ? ' · ' + troops(flight.troops) : ''
      const units = ships(flight.ships) + load
      row.querySelector('.journey-state')!.textContent = units + ' · ' + phase
      row.querySelector('.eta')!.textContent = seconds + ' s'
      row.setAttribute('aria-label', factions[flight.faction].short + ', ' + course(flight.from, flight.to) + ', ' + units
        + ', ' + phase + ', noch ' + seconds + ' Sekunden. Ziel inspizieren')
    })
  }
  return { refresh }
}
