import { classNames, theatreOf, unitStats, type Army, type ClassId } from '../data/classes'
import { classLore, factionLore, sectorLore } from '../data/lore'
import { products, productIds } from '../data/production'
import { factions, planetIds, routes, worlds, type Faction } from '../data/sector'
import { buildTicks } from '../sim/charters'
import { dayOf } from '../sim/clock'
import type { GameState } from '../sim/state'
import { hitPoints } from '../sim/volley'
import { unitArt } from './arsenal'
import { worldRole, type Browse } from './economy'
import { el, globe, link } from './folio'
import { factionTag } from './forces'
import { icon } from './icons'

export function sectorPage(state: GameState, browse: Browse) {
  const page = el('article', 'folio-sector')
  const header = el('div', 'folio-hero imperium')
  const summary = el('div')
  const count = planetIds.filter(id => state.owners[id] === 'imperium').length
  summary.append(el('span', 'kicker', 'Subsektor · Tag ' + dayOf(state.ticks)), el('h3', 'folio-title', 'Vespera'),
    el('p', '', count + ' von ' + planetIds.length + ' Welten gehalten · ' + routes.length + ' Routen'))
  header.append(summary, globe('asterion'))
  page.append(header, el('blockquote', '', sectorLore))
  const faster = productIds.filter(id => buildTicks(state, 'imperium', id) < products[id].ticks)
  const benefits = el('div', 'folio-brief')
  for (const id of faster) {
    benefits.append(el('span', '', products[id].name + ' ' + products[id].ticks + ' → ' + buildTicks(state, 'imperium', id) + ' T.'))
  }
  page.append(el('h3', 'kicker', 'Wirtschaft der Welten'),
    el('p', 'folio-note', 'Halte Asterion und lande auf Varkos. Öffne eine Welt, um ihren Zehnt oder ihre Spezialisierung zu wählen.'))
  if (faster.length) page.append(benefits)
  const grid = el('div', 'sector-index')
  for (const id of planetIds) {
    const owner = state.owners[id]
    const button = link('', () => browse(id), owner)
    button.dataset.site = id
    const name = el('strong', '', worlds[id].name)
    name.prepend(icon(owner))
    const info = el('span')
    info.append(name, el('small', '', worldRole(state, id)))
    button.append(globe(id), info)
    button.setAttribute('aria-label', [worlds[id].name, factions[owner].short, worldRole(state, id)].join(' · '))
    grid.append(button)
  }
  page.append(grid)
  return page
}

export function factionPage(state: GameState, side: Faction, browse: Browse) {
  const page = el('article', 'folio-faction ' + side)
  const text = factionLore[side]
  const header = el('div', 'folio-hero ' + side)
  const title = el('div')
  title.append(factionTag(side), el('h3', 'folio-title', text.title))
  header.append(title, icon(side))
  page.append(header, el('blockquote', '', text.story), el('h3', 'kicker', 'In der Kampagne'),
    el('p', 'folio-note', text.rule))
  const held = planetIds.filter(id => state.owners[id] === side)
  page.append(el('h3', 'kicker', (side === 'neutral' ? 'Freie Welten' : 'Bodenbesitz') + ' · ' + held.length))
  const sites = el('div', 'folio-routes')
  for (const id of held) {
    const button = link(worlds[id].name, () => browse(id), side)
    button.prepend(icon(side), globe(id))
    sites.append(button)
  }
  page.append(sites)
  return page
}

function regiment(state: GameState, id: ClassId, side: Army) {
  const info = unitStats(side, id)
  const ticks = buildTicks(state, side, id)
  const card = el('section', 'regiment ' + side)
  const data = el('div')
  data.append(factionTag(side), el('h4', '', info.name),
    el('p', '', info.cost + ' Req. · ' + (ticks < info.ticks ? info.ticks + ' → ' : '') + ticks + ' Ticks'),
    el('p', '', info.weapon))
  card.append(unitArt(side, id), data, el('p', 'regiment-tale', classLore[side][id]))
  return card
}

export function classPage(state: GameState, id: ClassId) {
  const page = el('article', 'folio-class')
  const stats = unitStats('imperium', id)
  const theater = theatreOf(id) === 'orbit' ? 'Orbit · Werft' : 'Boden · Garnison'
  const facts = el('div', 'folio-brief')
  facts.append(el('span', '', 'Stärke ' + stats.power), el('span', '', hitPoints('imperium', id) + ' LP'),
    el('span', '', 'Kontert ' + classNames[stats.strong]), el('span', '', 'Schwach gegen ' + classNames[stats.weak]))
  const cards = el('div', 'regiments')
  cards.append(regiment(state, id, 'imperium'), regiment(state, id, 'chaos'))
  page.append(el('span', 'kicker', theater), el('h3', 'folio-title', classNames[id]), facts, cards)
  return page
}
