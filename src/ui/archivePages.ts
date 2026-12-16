import { phenomena } from '../data/anomalies'
import { scenarios } from '../data/scenarios'
import { activeArmies, campaignFor, capitalOf, objectiveOf, playerOf } from '../data/addons/registry'
import { classNames, theatreOf, unitStats, type Army, type ClassId } from '../data/classes'
import { codex, type CodexEntry } from '../data/codex'
import { classLore, factionLore, sectorLore } from '../data/lore'
import { productFor, products, productIds } from '../data/production'
import { factions, planetIds, routes, worlds, type Faction } from '../data/sector'
import { buildTicks } from '../sim/charters'
import { dayOf } from '../sim/clock'
import type { GameState } from '../sim/state'
import { hitPoints } from '../sim/volley'
import { unitArt } from './arsenal'
import { readingLink } from './codexReader'
import { worldRole, type Browse } from './economy'
import { el, globe, link } from './folio'
import { factionTag } from './forces'
import { icon } from './icons'

export function sectorPage(state: GameState, browse: Browse, read: (entry: CodexEntry) => void) {
  const page = el('article', 'folio-sector')
  const player = playerOf(state)
  const home = capitalOf(state), target = objectiveOf(state)
  const header = el('div', 'folio-hero ' + player)
  const summary = el('div')
  const count = planetIds.filter(id => state.owners[id] === player).length
  summary.append(el('span', 'kicker', 'Subsektor · Tag ' + dayOf(state.ticks)), el('h3', 'folio-title', 'Vespera'),
    el('p', '', count + ' von ' + planetIds.length + ' Welten gehalten · ' + routes.length + ' Routen'))
  header.append(summary, globe(home))
  page.append(header, el('blockquote', '', sectorLore))
  const faster = productIds.filter(id => buildTicks(state, player, id) < productFor(player, id).ticks)
  const benefits = el('div', 'folio-brief')
  for (const id of faster) {
    benefits.append(el('span', '', products[id].name + ' ' + productFor(player, id).ticks + ' → ' + buildTicks(state, player, id) + ' T.'))
  }
  const mode = state.expedition?.mode ?? 'free'
  page.append(el('h3', 'kicker', 'Wirtschaft der Welten'),
    el('p', 'folio-note', (mode === 'free' ? 'Halte ' + worlds[home].name + ' und lande auf ' + worlds[target].name + '.' : scenarios[mode].objective)
      + ' Öffne eine Welt, um ihren Zehnt oder ihre Spezialisierung zu wählen.'))
  if (faster.length) page.append(benefits)
  const mission = codex.find(e => e.subject?.kind === 'Szenario' && e.subject.scenario === mode)
  if (mission) page.append(readingLink(mission, read, mission.title))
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
  const guide = el('details', 'signals')
  guide.append(el('summary', '', 'Ätherstürme und Bergung'),
    el('p', '', 'Vor dem Start wählbar. Zehn Ticks Vorwarnzeit, dann 20 Ticks Wirkung. Bestätige Sturmwarnungen und setze das Spiel selbst fort. Laufende Flüge und Aufträge behalten ihre Dauer.'))
  for (const data of Object.values(phenomena)) {
    guide.append(el('p', '', data.symbol + ' ' + data.name + ' · ' + data.effect))
    const story = codex.find(e => e.subject?.kind === 'Anomalie' && phenomena[e.subject.phenomenon] === data)
    if (story) guide.append(readingLink(story, read, story.title))
  }
  guide.append(el('p', '', 'Fünf Ticks nach einem Orbitgefecht mit Schiffsverlusten öffnet sich ein Wrackfeld für 20 Ticks. Tippe auf das Missionsziel und dann auf „Wracks bergen“.'),
    el('p', '', 'Halte den Orbit drei Ticks mit einem Schiff. Die erste erfolgreiche Bergung bringt 6 Requisition, den Nietklans 9. Danach gilt je Fraktion eine Sperre von 40 Ticks. Der Erlös erhöht das Tageseinkommen nicht.'))
  page.append(guide)
  return page
}

export function factionPage(state: GameState, side: Faction, browse: Browse) {
  const page = el('article', 'folio-faction ' + side)
  const text = factionLore[side]
  const rules = side === 'neutral' ? null : campaignFor(side, state).codex
  const mode = state.expedition?.mode ?? 'free'
  const note = mode !== 'free' && side === playerOf(state) ? scenarios[mode].objective : !rules ? text.rule : side === playerOf(state) ? rules.rule : rules.rivalRule
  const header = el('div', 'folio-hero ' + side)
  const title = el('div')
  title.append(factionTag(side), el('h3', 'folio-title', text.title))
  header.append(title, icon(side))
  page.append(header, el('blockquote', '', text.story), el('h3', 'kicker', 'In der Kampagne'),
    el('p', 'folio-note', note))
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

function regiment(state: GameState, id: ClassId, side: Army, read: (entry: CodexEntry) => void) {
  const info = unitStats(side, id)
  const ticks = buildTicks(state, side, id)
  const card = el('section', 'regiment ' + side)
  const data = el('div')
  data.append(factionTag(side), el('h4', '', info.name),
    el('p', '', info.cost + ' Req. · ' + (ticks < info.ticks ? info.ticks + ' → ' : '') + ticks + ' Ticks'),
    el('p', '', info.weapon))
  card.append(unitArt(side, id), data, el('p', 'regiment-tale', classLore[side][id]))
  const entry = codex.find(e => e.category === 'Einheit' && e.army === side && e.unit === id)
  if (entry) card.append(readingLink(entry, read))
  return card
}

export function classPage(state: GameState, id: ClassId, read: (entry: CodexEntry) => void) {
  const page = el('article', 'folio-class')
  const [player, rival] = activeArmies(state)
  const stats = unitStats(player, id)
  const theater = theatreOf(id) === 'orbit' ? 'Orbit · Werft' : 'Boden · Garnison'
  const facts = el('div', 'folio-brief')
  facts.append(el('span', '', 'Stärke ' + stats.power), el('span', '', hitPoints(player, id) + ' LP'),
    el('span', '', 'Kontert ' + classNames[stats.strong]), el('span', '', 'Schwach gegen ' + classNames[stats.weak]))
  const cards = el('div', 'regiments')
  cards.append(regiment(state, id, player, read), regiment(state, id, rival, read))
  page.append(el('span', 'kicker', theater), el('h3', 'folio-title', classNames[id]), facts, cards)
  return page
}
