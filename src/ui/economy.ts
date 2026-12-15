import { charterCost, industries, invasionTick, minBuildTicks, type Choice, type Province } from '../data/charters'
import { DAILY_INCOME } from '../data/economy'
import { planetLore } from '../data/lore'
import { products, starting } from '../data/production'
import { neighbours, routeBetween, target, worlds, type PlanetId } from '../data/sector'
import { buildTicks, charterBlocker, currentCharter, dailyIncome } from '../sim/charters'
import { TICKS_PER_DAY, tickOfDay } from '../sim/clock'
import type { GameState } from '../sim/state'
import { factionTag, orbitTag } from './forces'
import { el, globe, link } from './folio'
import { icon } from './icons'

export type Enact = (planet: Province, choice: Choice) => void
export type Browse = (id: PlanetId) => void

export function worldRole(state: GameState, id: PlanetId) {
  if (id === target) return 'Zitadelle'
  const choice = currentCharter(state, id)?.choice
  const site = industries[id]
  if (choice === 'tithe') return 'Zehnt +' + site.tithe + ' / Tag'
  return (choice === 'industry' ? 'Aktiv · ' : '') + site.name
}

function option(state: GameState, id: Province, choice: Choice, enact: Enact) {
  const rule = industries[id]
  const active = currentCharter(state, id)?.choice === choice
  const title = choice === 'industry' ? rule.name : 'Zehnt'
  const card = el('section', 'decree' + (active ? ' chosen' : ''))
  const name = el('h4', '', title)
  name.prepend(icon(choice))
  card.append(name)
  // Preview an alternative without sending a command or changing the running game.
  const proposal = { ...state, charters: [...(state.charters ?? []),
    { choice, planet: id, tick: state.ticks, id: state.lastDebitId + 1 }] }
  if (choice === 'tithe') {
    card.append(el('strong', '', '+' + rule.tithe + ' Req. pro Tag'))
    if (state.owners[id] === 'imperium') card.append(el('span', '', 'Gesamt ' + dailyIncome(proposal) + ' / Tag'))
  } else {
    card.append(el('strong', '', '−' + rule.reduction + ' Ticks'))
    for (const product of rule.products) {
      const row = el('span', '', products[product].name)
      if (state.owners[id] === 'imperium') {
        const before = buildTicks(state, 'imperium', product)
        const after = buildTicks(proposal, 'imperium', product)
        row.append(el('b', '', before === after ? after + ' T.' : before + ' → ' + after))
      }
      card.append(row)
    }
  }
  const action = link(active ? 'Aktiv' : 'Wählen · ' + charterCost, () => enact(id, choice))
  action.id = 'choose-' + choice
  action.disabled = !!charterBlocker(state, id, choice)
  action.setAttribute('aria-label', title + (active ? ' aktiv' : ' für ' + charterCost + ' Requisition wählen'))
  action.setAttribute('aria-describedby', 'charter-hint')
  if (active) action.prepend(icon('check'))
  else action.append(icon('requisition'))
  card.append(action)
  return card
}

function economy(state: GameState, id: Province, enact: Enact) {
  const section = el('section', 'charter-panel')
  const active = currentCharter(state, id)?.choice
  const blocker = charterBlocker(state, id, active === 'tithe' ? 'industry' : 'tithe')
  const hint = el('p', 'charter-hint', blocker ?? 'Wahl und Wechsel kosten je ' + charterCost + ' Req. und gelten sofort.')
  hint.id = 'charter-hint'
  if (blocker) hint.classList.add('limit')
  const cards = el('div', 'decrees')
  cards.append(option(state, id, 'tithe', enact), option(state, id, 'industry', enact))
  section.append(el('h3', 'kicker', 'Wirtschaft · Eine Doktrin je Welt'), hint, cards,
    el('p', 'folio-note', 'Bindung für ' + TICKS_PER_DAY + ' Ticks. Boni gelten für neue Aufträge auf allen eigenen Welten, '
      + 'mindestens ' + minBuildTicks + ' Ticks je Auftrag. Ein Wechsel ersetzt den bisherigen Bonus.'))
  return section
}

export function worldPage(state: GameState, id: PlanetId, enact: Enact, browse: Browse) {
  const data = worlds[id]
  const page = el('article', 'folio-world')
  const heading = el('div', 'folio-hero ' + state.owners[id])
  const text = el('div')
  const control = el('div', 'folio-control')
  const ground = el('span', '', 'Boden ')
  const orbit = el('span', '', 'Orbit ')
  ground.append(factionTag(state.owners[id]))
  orbit.append(orbitTag(state, id))
  control.append(ground, orbit)
  text.append(el('span', 'kicker', data.terrain), el('h3', 'folio-title', data.name), control)
  heading.append(text, globe(id))
  page.append(heading)
  const brief = el('div', 'folio-brief')
  brief.append(el('span', '', starting[id].slots === 1 ? '1 Bauplatz' : starting[id].slots + ' Bauplätze'))
  if (id === 'asterion') brief.append(el('span', '', 'Hauptwelt · +' + DAILY_INCOME + ' / Tag'))
  if (id === 'moros') brief.append(el('span', '', 'Festung · Orbit und Boden getrennt'))
  if (id !== target) {
    if (state.owners[id] === 'imperium') {
      brief.append(el('span', '', 'Zahltag in ' + (TICKS_PER_DAY - tickOfDay(state.ticks)) + ' T.'))
    }
    page.append(brief, economy(state, id, enact))
  } else {
    brief.append(el('span', '', 'Hauptwelt des Chaos'))
    page.append(brief, el('h3', 'kicker', 'Zitadelle · Kampagnenziel'),
      el('p', 'folio-note', 'Ab Tick ' + invasionTick + ' kann die Flotte über Nivis vorstoßen. '
        + 'Eine erfolgreiche Landung auf Varkos beendet die Kampagne. Es gibt hier keine imperiale Wirtschaftswahl.'))
  }
  page.append(el('blockquote', '', planetLore[id]))
  const routes = el('div', 'folio-routes')
  for (const other of neighbours(id)) {
    const button = link(worlds[other].name, () => browse(other), state.owners[other])
    button.prepend(icon(state.owners[other]))
    button.append(el('small', '', routeBetween(id, other)!.ticks + ' T.'))
    routes.append(button)
  }
  page.append(el('h3', 'kicker', 'Verbundene Welten'), routes)
  return page
}
