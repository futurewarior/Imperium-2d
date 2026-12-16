import { scenarios } from '../data/scenarios'
import { travelTicks } from '../sim/intel'
import { campaignFor, capitalOf, frontOf, objectiveOf, packs, playerOf, rivalOf } from '../data/addons/registry'
import { charterCost, invasionTick, minBuildTicks, type Choice } from '../data/charters'
import { DAILY_INCOME } from '../data/economy'
import { planetLore } from '../data/lore'
import { products, starting } from '../data/production'
import { neighbours, routeBetween, worlds, type PlanetId } from '../data/sector'
import { buildTicks, charterBlocker, currentCharter, dailyIncome, siteRule } from '../sim/charters'
import { TICKS_PER_DAY, tickOfDay } from '../sim/clock'
import type { GameState } from '../sim/state'
import { factionTag, orbitTag } from './forces'
import { el, globe, link } from './folio'
import { icon } from './icons'

export type Enact = (planet: PlanetId, choice: Choice) => void
export type Browse = (id: PlanetId) => void

export function worldRole(state: GameState, id: PlanetId) {
  const site = siteRule(state, id)
  if (!site) return campaignFor(playerOf(state), state).citadel
  const choice = currentCharter(state, id)?.choice
  if (choice === 'tithe') return 'Zehnt +' + site.tithe + ' / Tag'
  return (choice === 'industry' ? 'Aktiv · ' : '') + site.name
}

function option(state: GameState, id: PlanetId, choice: Choice, enact: Enact) {
  const rule = siteRule(state, id)
  if (!rule) throw new Error('Das Kampagnenziel hat keine Wirtschaftswahl.')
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
    if (state.owners[id] === playerOf(state)) card.append(el('span', '', 'Gesamt ' + dailyIncome(proposal) + ' / Tag'))
  } else {
    card.append(el('strong', '', '−' + rule.reduction + ' Ticks'))
    if (rule.forts) card.append(el('span', '', rule.forts.map(k => k === 'orbit' ? 'Orbitalanlage' : 'Bunker').join(' und ')))
    for (const product of rule.products) {
      const row = el('span', '', products[product].name)
      if (state.owners[id] === playerOf(state)) {
        const before = buildTicks(state, playerOf(state), product)
        const after = buildTicks(proposal, playerOf(state), product)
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

function economy(state: GameState, id: PlanetId, enact: Enact) {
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
  if (id === capitalOf(state)) brief.append(el('span', '', 'Hauptwelt · +' + DAILY_INCOME + ' / Tag'))
  if (id === frontOf(rivalOf(state), state).base) brief.append(el('span', '', 'Festung · Orbit und Boden getrennt'))
  if (id !== objectiveOf(state)) {
    if (state.owners[id] === playerOf(state)) {
      brief.append(el('span', '', 'Zahltag in ' + (TICKS_PER_DAY - tickOfDay(state.ticks)) + ' T.'))
    }
    page.append(brief, economy(state, id, enact))
  } else {
    brief.append(el('span', '', 'Hauptwelt · ' + packs[rivalOf(state)].identity.short))
    const mode = state.expedition?.mode ?? 'free'
    page.append(brief, el('h3', 'kicker', campaignFor(playerOf(state), state).citadel + ' · Kampagnenziel'),
      el('p', 'folio-note', mode !== 'free' ? scenarios[mode].objective : 'Ab Tick ' + invasionTick + ' kann die Flotte über ' + (state.defenses ? 'Helion' : 'Nivis') + ' vorstoßen. '
        + 'Eine erfolgreiche Landung auf ' + data.name + ' beendet die Kampagne. Hier gibt es keine Wirtschaftswahl.'))
  }
  page.append(el('blockquote', '', planetLore[id]))
  const routes = el('div', 'folio-routes')
  for (const other of neighbours(id)) {
    const button = link(worlds[other].name, () => browse(other), state.owners[other])
    button.prepend(icon(state.owners[other]))
    button.append(el('small', '', travelTicks(state, routeBetween(id, other)!) + ' T.'))
    routes.append(button)
  }
  page.append(el('h3', 'kicker', 'Verbundene Welten'), routes)
  return page
}
