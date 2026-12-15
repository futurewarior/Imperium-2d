import { neighbours, worlds, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import { outcome } from '../sim/campaign'
import type { GameState } from '../sim/state'
import { holdsOrbit, landingBalance, supportRoutes, type SupportPreview } from '../sim/support'
import { byId } from './dom'
import { factionTag, ships, troops } from './forces'
import { icon } from './icons'
import { incomingTroops } from './tactics'
import { flightsByArrival, flightStatus, travelTime } from './travel'

function showBalance(state: GameState, id: PlanetId) {
  const { aboard, defenders, missing } = landingBalance(state, id)
  const orbit = byId('support-orbit')
  const ground = byId('support-ground')
  const own = document.createElement('strong')
  const enemy = document.createElement('strong')
  own.textContent = String(aboard)
  enemy.textContent = String(defenders)
  orbit.replaceChildren(factionTag('imperium'), own, 'an Bord')
  ground.replaceChildren(factionTag(state.owners[id]), enemy, 'am Boden')
  const line = byId('support-balance')
  const text = missing ? missing + (missing === 1 ? ' Trupp fehlt' : ' Trupps fehlen') + ' für die Landung'
    : defenders ? 'Vorteil bei der Landung' : 'Boden unverteidigt'
  line.classList.toggle('risk', missing > 0)
  if (line.textContent !== text) line.replaceChildren(icon(missing ? 'warning' : 'check'), text)
}

function showIncoming(state: GameState, id: PlanetId) {
  const flights = flightsByArrival(state.flights.filter(f => f.to === id))
  byId('support-incoming').hidden = !flights.length
  const incoming = flights.reduce((count, f) => count + (f.faction === 'imperium' ? f.troops : 0), 0)
  const forecast = byId('support-forecast')
  if (flights.some(f => f.faction === 'chaos')) forecast.textContent = 'Feindkontakt kann die Lage im Orbit ändern.'
  else if (incoming) {
    const total = landingBalance(state, id, incoming).aboard
    forecast.textContent = 'Nach Ankunft ' + (total === 1 ? 'wäre 1 Trupp' : 'wären ' + total + ' Trupps') + ' an Bord.'
  } else forecast.textContent = ''
  byId('support-flights').replaceChildren(...flights.map(flight => {
    const row = document.createElement('div')
    const from = document.createElement('strong')
    from.append(icon(flight.faction), worlds[flight.from].name)
    const eta = document.createElement('b')
    eta.textContent = flightStatus(state, flight).seconds + ' s'
    const cargo = document.createElement('span')
    cargo.textContent = ships(flight.ships) + ' · ' + troops(flight.troops)
    row.className = flight.faction
    row.setAttribute('aria-label', flight.faction === 'chaos' ? 'Chaos' : 'Imperium')
    row.append(from, eta, cargo)
    return row
  }))
}

function sourceButton(from: PlanetId, to: PlanetId, issue: (command: SupportPreview) => void) {
  const button = document.createElement('button')
  button.type = 'button'
  button.dataset.source = from
  const planet = document.createElement('canvas')
  planet.width = 120
  planet.height = 80
  planet.setAttribute('aria-hidden', 'true')
  portrait(planet, from, true)
  const title = document.createElement('strong')
  title.append(icon('imperium'), worlds[from].name)
  const eta = document.createElement('b')
  const force = document.createElement('small')
  const action = document.createElement('span')
  action.append('Route prüfen', icon('right'))
  button.append(planet, title, eta, force, action)
  button.onclick = () => issue({ type: 'previewSupport', from, to })
  return { button, eta, force }
}

export function supportPanel(issue: (command: SupportPreview) => void, pause: () => void) {
  const dialog = byId<HTMLDialogElement>('support')
  const clock = byId('support-pause')
  const options = byId('support-options')
  const back = byId('support-return')
  const rows = new Map<PlanetId, ReturnType<typeof sourceButton>>()
  clock.onclick = pause
  back.onclick = () => dialog.close()
  byId('support-close').onclick = () => dialog.close()

  // Update existing controls in place so travel ticks cannot steal a tap or keyboard focus.
  function showRoutes(state: GameState, to: PlanetId) {
    const routes = supportRoutes(state, to)
    for (const [from, row] of rows) {
      if (!routes.some(route => route.from === from)) {
        row.button.remove()
        rows.delete(from)
      }
    }
    for (const [index, route] of routes.entries()) {
      const { from, aboard, load } = route
      const row = rows.get(from) ?? sourceButton(from, to, issue)
      if (!rows.has(from)) {
        rows.set(from, row)
        options.insertBefore(row.button, options.children[index] ?? null)
      }
      row.eta.textContent = travelTime(from, to, state.speed).time
      const amount = aboard + load
      row.force.textContent = route.ships + (route.ships === 1 ? ' Schiff' : ' Schiffe') + ' · '
        + amount + (amount === 1 ? ' Trupp' : ' Trupps') + (aboard ? ' an Bord' : ' einladen')
    }
    byId('support-hint').textContent = routes.length
      ? 'Erst „Flotte senden“ erteilt den Auftrag.'
      : 'Keine eigene Flotte mit Trupps auf den Nachbarwelten ' + neighbours(to).map(id => worlds[id].name).join(', ') + '.'
  }

  function display(state: GameState, before?: GameState) {
    const { selected, speed, paused } = state
    if (paused !== before?.paused || speed !== before.speed) {
      clock.replaceChildren(icon(paused ? 'play' : 'pause'), (paused ? 'Pausiert' : 'Läuft') + ' · ' + speed + '×')
      clock.setAttribute('aria-label', paused ? 'Partie fortsetzen' : 'Partie pausieren')
    }
    const forcesChanged = !before || state.production !== before.production || state.owners !== before.owners
      || state.cargo !== before.cargo || state.visitingShips !== before.visitingShips
    if (forcesChanged) {
      showBalance(state, selected)
      back.hidden = landingBalance(state, selected).missing > 0
      back.textContent = 'Zurück zu ' + worlds[selected].name
    }
    if (forcesChanged || speed !== before.speed) showRoutes(state, selected)
    if (state.flights !== before?.flights || speed !== before.speed) showIncoming(state, selected)
    byId('support-available').hidden = !rows.size && (!back.hidden || !!incomingTroops(state, selected))
  }

  function refresh(state: GameState, previous?: GameState) {
    const { selected } = state
    const available = !state.battle && !state.plan && !outcome(state) && holdsOrbit(state, selected)
    if (dialog.open) {
      if (!available || selected !== previous?.selected) dialog.close()
      else display(state, previous)
    }
    byId('review-support').onclick = available ? () => {
      byId('support-world').textContent = worlds[selected].name
      portrait(byId('support-art'), selected, true)
      rows.clear()
      options.replaceChildren()
      display(state)
      dialog.showModal()
      byId('support-body').scrollTop = 0
    } : null
  }
  return { refresh }
}
