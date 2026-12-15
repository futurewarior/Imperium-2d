import { worlds, type PlanetId } from '../data/sector'
import type { GameState } from '../sim/state'
import { landingBalance } from '../sim/support'
import { byId } from './dom'
import { factionTag, troops } from './forces'
import { icon } from './icons'
import { incomingTroops, landingAdvice, landingSites } from './tactics'
import { flightStatus } from './travel'

function showArrival(button: HTMLButtonElement, state: GameState, id: PlanetId) {
  const badge = button.querySelector<HTMLElement>('.inbound')
  if (!badge) return
  const flight = incomingTroops(state, id)
  badge.hidden = !flight
  if (!flight) return
  const time = flightStatus(state, flight).seconds + ' s'
  badge.textContent = '+' + flight.troops + ' · ' + time
  badge.setAttribute('aria-label', troops(flight.troops) + ' im Anflug aus ' + worlds[flight.from].name + ' · ' + time)
}

// An arrived fleet leaves the flight list. Keep a direct route to its planet until it moves or lands.
export function landingList(locate: (id: PlanetId) => void) {
  const section = byId('landing-choices')
  const list = byId('landing-sites')
  const buttons = new Map<PlanetId, HTMLButtonElement>()

  function buttonFor(id: PlanetId) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.site = id
    button.setAttribute('aria-description', worlds[id].name + ' auf der Karte anzeigen und Landung prüfen')
    button.onclick = () => locate(id)
    buttons.set(id, button)
    return button
  }

  return (state: GameState, previous?: GameState) => {
    if (previous && state.cargo === previous.cargo && state.owners === previous.owners
      && state.production === previous.production && state.visitingShips === previous.visitingShips
      && state.chaosVisitors === previous.chaosVisitors && state.battle === previous.battle
      && !!state.plan === !!previous.plan) {
      if (state.flights !== previous.flights || state.speed !== previous.speed) {
        for (const [id, button] of buttons) showArrival(button, state, id)
      }
      return buttons.size
    }
    const sites = landingSites(state)
    section.hidden = !sites.length
    for (const [id, button] of buttons) {
      if (!sites.includes(id)) {
        button.remove()
        buttons.delete(id)
      }
    }
    for (const [index, id] of sites.entries()) {
      const button = buttons.get(id) ?? buttonFor(id)
      const balance = landingBalance(state, id)
      const title = document.createElement('strong')
      title.textContent = worlds[id].name
      const cargo = document.createElement('span')
      const inbound = document.createElement('b')
      inbound.className = 'inbound'
      cargo.append(icon('imperium'), troops(balance.aboard) + ' an Bord', inbound)
      const detail = document.createElement('span')
      detail.className = 'assessment'
      detail.append(icon(balance.missing ? 'warning' : 'check'), landingAdvice(balance))
      button.classList.toggle('risk', balance.missing > 0)
      button.replaceChildren(title, factionTag(state.owners[id]), cargo, detail, icon('target'))
      showArrival(button, state, id)
      if (!button.isConnected) list.insertBefore(button, list.children[index] ?? null)
    }
    return buttons.size
  }
}
