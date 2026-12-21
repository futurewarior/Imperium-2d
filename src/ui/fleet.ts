import { weather } from '../sim/events'
import { shadow } from '../sim/intel'
import { playerOf, rivalOf } from '../data/addons/registry'
import { neighbours, worlds, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import { drawOrbitShip } from '../render/ship'
import { hostileFort } from '../sim/defenses'
import { knownEnemies, moveBlocker, shipsAt, type MovementCommand } from '../sim/movement'
import type { GameState } from '../sim/state'
import type { ConfirmLoad } from '../sim/loadAdvice'
import { loadPanel } from './loadAdvice'
import { showCargo } from './cargo'
import { byId } from './dom'
import { factionTag, orbitTag, ships, troops } from './forces'
import { journeyList } from './journeys'
import { course, travelTime } from './travel'
import { routeAdvice } from './tactics'
import { landingList } from './landingList'
import { icon } from './icons'

type Issue = (command: MovementCommand | ConfirmLoad) => void

function destination(from: PlanetId, to: PlanetId, state: GameState, issue: Issue) {
  const owner = state.owners[to]
  const duration = travelTime(from, to, state.speed, state)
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
  const time = document.createElement('small')
  time.textContent = duration.time
  button.append(art, name, time, icon('right'))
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
    byId('destinations').replaceChildren(...neighbours(from).map(id => destination(from, id, state, issue)))
    return
  }
  portrait(byId('target-art'), to, true)
}

function showForces(state: GameState, to: PlanetId) {
  byId('target-orbit').replaceChildren(orbitTag(state, to))
  byId('target-ground').replaceChildren(factionTag(state.owners[to]))
  const advice = routeAdvice(state)
  if (advice) {
    const feedback = byId('route-advice')
    feedback.classList.toggle('risk', advice.risk)
    feedback.replaceChildren(icon(advice.risk ? 'warning' : 'check'), advice.text)
    if (advice.orbit) {
      const orbit = document.createElement('span')
      orbit.append(icon('check'), advice.orbit)
      feedback.prepend(orbit)
    }
  }
  const hidden = shadow(state, to)
  byId<HTMLButtonElement>('route-tactics').disabled = hidden
  if (hidden) {
    byId('opposition').textContent = 'Funkschatten · Stärke unbekannt'
    return
  }
  const { ship, troop } = knownEnemies(state, to)
  const forces = byId('opposition')
  const fortified = hostileFort(state, to, 'orbit', playerOf(state)) || hostileFort(state, to, 'ground', playerOf(state))
  forces.classList.toggle('hostile', !!(ship || troop || fortified))
  if (ship || troop) {
    forces.replaceChildren(icon(rivalOf(state)), ships(ship) + ' · ' + troops(troop))
  } else {
    forces.textContent = fortified ? 'Feste Verteidigung' : 'Keine bekannt'
  }
}

export function fleetPanel(issue: Issue, inspect: (id: PlanetId) => void, notice: (message: string) => void,
  review: (id: PlanetId) => void) {
  const vessel = byId<HTMLCanvasElement>('transfer-ship')
  const move = byId<HTMLButtonElement>('move')
  const updateAdvice = loadPanel(issue)
  const updateFlights = journeyList(inspect, notice)
  const updateLandings = landingList(inspect, review)
  move.onclick = () => issue({ type: 'beginMove' })
  byId('cancel-move').onclick = () => issue({ type: 'cancelMove' })
  byId('change-destination').onclick = () => issue({ type: 'changeDestination' })
  byId('send-fleet').onclick = () => issue({ type: 'sendFleet' })

  function refresh(state: GameState, previous?: GameState) {
    const { selected, plan, speed } = state
    // Keep focus and the sheet's scroll position when only the load changes.
    const newWeather = previous && weather(state)?.start !== weather(previous)?.start
    const routeChanged = newWeather || !previous || plan?.from !== previous.plan?.from || plan?.to !== previous.plan?.to
      || plan?.ships !== previous.plan?.ships
    if (routeChanged || (plan && !plan.to && (speed !== previous?.speed || state.owners !== previous?.owners))) {
      showPlan(state, issue)
      if (plan) {
        const ctx = vessel.getContext('2d')
        if (!ctx) throw new Error('Die Flottenvorschau benötigt Canvas 2D.')
        ctx.clearRect(0, 0, vessel.width, vessel.height)
        const fleet = plan.manifest?.fleet
        drawOrbitShip(ctx, playerOf(state), vessel.width / 2, vessel.height / 2, fleet?.heavy || fleet?.medium ? 186 : vessel.width, false, fleet)
      }
    }
    if (plan?.to && (newWeather || (state.expedition && state.ticks !== previous?.ticks) || plan !== previous?.plan || state.production !== previous.production || state.cargo !== previous.cargo
      || state.rosters !== previous.rosters || state.defenses !== previous.defenses
      || state.owners !== previous.owners || state.visitingShips !== previous.visitingShips
      || state.chaosVisitors !== previous.chaosVisitors)) {
      showForces(state, plan.to)
    }
    if (plan?.to && (plan !== previous?.plan || state.production[plan.from].units.troop !== previous.production[plan.from].units.troop
      || state.rosters[plan.from] !== previous.rosters[plan.from] || state.owners !== previous.owners
      || state.cargo !== previous.cargo)) {
      showCargo(state, issue)
    }
    if (plan?.to && (routeChanged || speed !== previous.speed)) {
      const duration = travelTime(plan.from, plan.to, speed, state)
      const ticks = document.createElement('span')
      ticks.textContent = duration.ticks + ' Ticks · '
      byId('travel-time').replaceChildren(ticks, duration.atSpeed)
    }
    const ready = shipsAt(state, selected)
    if (!previous || previous.selected !== selected || state.owners !== previous.owners || ready !== shipsAt(previous, selected)) {
      const reason = moveBlocker(state, selected)
      move.disabled = reason !== null
      byId('fleet-count').textContent = ready ? ships(ready) + ' im Orbit' : 'Keine eigenen Schiffe'
      move.title = reason ?? 'Eigene Flotte verlegen'
      byId('dock').dataset.ready = String(ready)
    }

    updateAdvice(state, previous)
    updateFlights(state, previous)
    const sites = updateLandings(state, previous)
    for (const [type, count] of [['flight', state.flights.length], ['landing', sites]] as const) {
      for (const suffix of ['count', 'badge']) {
        const label = byId(type + '-' + suffix)
        if (label.textContent !== String(count)) label.textContent = String(count)
      }
    }
  }
  return { refresh }
}
