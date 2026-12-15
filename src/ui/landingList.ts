import { playerOf } from '../data/addons/registry'
import { worlds, type PlanetId } from '../data/sector'
import type { GameState } from '../sim/state'
import { landingBalance } from '../sim/support'
import { byId } from './dom'
import { factionTag, troops } from './forces'
import { icon } from './icons'
import { incomingTroops, landingAdvice, landingSites, shortage } from './tactics'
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

// A repelled landing can leave ships in orbit without any troops.
export function landingList(locate: (id: PlanetId) => void, review: (id: PlanetId) => void) {
  const section = byId('landing-choices')
  const list = byId('landing-sites')
  const rows = new Map<PlanetId, ReturnType<typeof createRow>>()

  function createRow(id: PlanetId) {
    const row = document.createElement('div')
    row.className = 'orbit-row'
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.site = id
    button.setAttribute('aria-description', worlds[id].name + ' auf der Karte anzeigen')
    button.onclick = () => locate(id)
    const check = document.createElement('button')
    check.type = 'button'
    check.dataset.review = id
    check.setAttribute('aria-label', 'Landung und Verstärkung bei ' + worlds[id].name + ' prüfen')
    check.setAttribute('aria-haspopup', 'dialog')
    check.setAttribute('aria-controls', 'support')
    check.append(icon('inspect'), 'Prüfen')
    check.onclick = () => review(id)
    row.append(button, check)
    return { row, button }
  }

  return (state: GameState, previous?: GameState) => {
    if (previous && state.cargo === previous.cargo && state.owners === previous.owners
      && state.production === previous.production && state.visitingShips === previous.visitingShips
      && state.chaosVisitors === previous.chaosVisitors && state.battle === previous.battle
      && !!state.plan === !!previous.plan) {
      if (state.flights !== previous.flights || state.speed !== previous.speed) {
        for (const [id, { button }] of rows) showArrival(button, state, id)
      }
      return rows.size
    }
    const sites = landingSites(state)
    section.hidden = !sites.length
    for (const [id, { row }] of rows) {
      if (!sites.includes(id)) {
        row.remove()
        rows.delete(id)
      }
    }
    for (const [index, id] of sites.entries()) {
      const { row, button } = rows.get(id) ?? createRow(id)
      const balance = landingBalance(state, id)
      const title = document.createElement('strong')
      title.append(icon('target'), worlds[id].name)
      const cargo = document.createElement('span')
      const inbound = document.createElement('b')
      inbound.className = 'inbound'
      cargo.append(icon(playerOf(state)), balance.aboard ? troops(balance.aboard) + ' an Bord' : 'Ohne Bodentrupps', inbound)
      const detail = document.createElement('span')
      detail.className = 'assessment'
      detail.append(icon(balance.missing ? 'warning' : 'check'),
        balance.aboard ? landingAdvice(balance) : balance.points ? '+' + balance.missing + ' Infanterie nötig' : shortage(balance.missing))
      button.classList.toggle('risk', balance.missing > 0)
      button.replaceChildren(title, factionTag(state.owners[id]), cargo, detail)
      showArrival(button, state, id)
      if (!rows.has(id)) {
        rows.set(id, { row, button })
        list.insertBefore(row, list.children[index] ?? null)
      }
    }
    return rows.size
  }
}
