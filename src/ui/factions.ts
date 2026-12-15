import { activeArmies, armyIds, frontOf, packs, type Army } from '../data/addons/registry'
import { worlds } from '../data/sector'
import type { GameState } from '../sim/state'
import { mountArsenal, unitArt } from './arsenal'
import { byId } from './dom'
import { el, globe, link } from './folio'
import { factionTag } from './forces'
import { icon } from './icons'

// Only build-time package IDs and hex colors validated by register() reach CSS.
export function installColors() {
  const palette = el('style')
  palette.textContent = armyIds.map(id => '.' + id + ',#inspector[data-owner="' + id + '"]{--ink:'
    + packs[id].identity.color + '}').join('\n')
  document.head.append(palette)
}

export function showAllegiance(state: GameState) {
  const [player, rival] = activeArmies(state)
  const { identity } = packs[player]
  const home = worlds[frontOf(player).capital].name
  const objective = worlds[frontOf(rival).capital].name
  document.body.dataset.player = player
  document.body.style.setProperty('--command-color', identity.color)
  const emblem = icon(player)
  emblem.classList.add('crest')
  byId('commander-mark').replaceChildren(emblem)
  byId('menu-faction').replaceChildren(factionTag(player))
  byId('support-crest').replaceChildren(icon(player))
  byId('faction-open').setAttribute('aria-label', identity.short + ' · Fraktion für neue Partie wählen')
  byId('mission-side').textContent = identity.short + ' · Missionsziel'
  byId('home-name').textContent = home
  byId('target-name').textContent = objective
  byId('focus-target').title = objective + ' auf der Karte hervorheben'
  byId('campaign-help').textContent = 'Halte ' + home + ' und erobere ' + objective + ' durch eine Landung. Fällt '
    + home + ', ist die Kampagne verloren. Beide Hauptwelten tragen eine Krone.'
  for (const [position, side] of [['own', player], ['enemy', rival]] as const) {
    const label = packs[side].identity.short
    const legend = byId('legend-' + position)
    legend.className = side
    legend.replaceChildren(icon(side), label)
    const standard = byId(position + '-standard')
    standard.className = side
    standard.querySelector('strong')!.replaceChildren(icon(side), label)
  }
  mountArsenal(state)
}

// The player can browse all registered factions without modifying the running campaign.
export function factionPicker(select: (id: Army) => void) {
  const list = byId('faction-choices')
  const sheet = byId('briefing')
  const choices = armyIds.map(id => {
    const button = link('', () => { show(id); select(id) }, id)
    button.dataset.faction = id
    button.append(icon(id), el('strong', '', packs[id].identity.short), icon('check'))
    return { id, button }
  })
  list.replaceChildren(...choices.map(c => c.button))
  function show(side: Army) {
    const pack = packs[side]
    const { capital, base } = frontOf(side)
    const objective = frontOf(pack.rival).capital
    for (const { id, button } of choices) button.ariaPressed = String(side === id)
    const header = el('div', 'briefing-art')
    const label = el('div')
    label.append(el('span', 'kicker', 'Vespera · ' + pack.identity.short),
      el('h4', '', pack.banner), el('span', '', worlds[capital].name + ' und ' + worlds[base].name))
    header.append(globe(capital), unitArt(side, 'cruiser'), label)
    const goal = el('div', 'briefing-goal')
    const hold = el('span', '', 'Halte ' + worlds[capital].name)
    const take = el('span', pack.rival, 'Erobere ' + worlds[objective].name)
    hold.prepend(icon(side))
    take.prepend(icon(pack.rival))
    goal.append(hold, take)
    sheet.className = side
    sheet.replaceChildren(header, goal, el('p', 'briefing-text', pack.briefing))
  }
  return show
}
