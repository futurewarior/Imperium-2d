import { modes, modeName, scenarios, type Mode } from '../data/scenarios'
import { activeArmies, armyIds, campaignFor, canPair, frontOf, packs, type Army } from '../data/addons/registry'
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
  const home = worlds[frontOf(player, state).capital].name
  const objective = worlds[frontOf(rival, state).capital].name
  document.body.dataset.player = player
  document.body.dataset.opponent = rival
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
  const mode = state.expedition?.mode ?? 'free'
  const orders = mode === 'free' ? 'Halte ' + home + ' und erobere ' + objective + ' durch eine Landung.' : scenarios[mode].objective
  byId('campaign-help').textContent = orders + ' Fällt ' + home + ', ist die Kampagne verloren. Beide Hauptwelten tragen eine Krone.'
  byId('focus-help').textContent = state.expedition
    ? 'Tippe auf das Missionsziel für die Einsatzakte. Dort prüfst du Ziele, Ereignisse und Bergungsaufträge. Die Uhr stoppt.'
    : 'Tippe auf das Missionsziel, um die feindliche Hauptwelt hervorzuheben. Erneutes Tippen zeigt wieder den ganzen Sektor. Das Listensymbol öffnet die letzten Meldungen.'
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
export function factionPicker(select: (id: Army, rival: Army, mode: Mode, storms: boolean) => void) {
  const list = byId('faction-choices')
  const opponents = byId('rival-choices')
  const sheet = byId('briefing')
  const toggle = byId('storms')
  let mode: Mode = 'free'
  let storms = false, explicit = false
  let current: Army
  let enemy: Army

  function pick(side: Army, rival: Army) {
    show(side, rival)
    select(side, rival, mode, storms)
  }

  const cards = modes.map(id => {
    const button = link('', () => {
      if (mode === id) return
      mode = id
      if (!explicit) storms = id !== 'free'
      if (id === 'free') pick(current, enemy)
      else pick(scenarios[id].player, scenarios[id].rival)
    })
    button.dataset.mode = id
    const army = id === 'free' ? null : scenarios[id].player
    if (army) button.className = army
    button.append(icon(army ?? 'target'), el('span', '', modeName(id)))
    return button
  })
  byId('modes').replaceChildren(...cards)
  toggle.onclick = () => { explicit = true; storms = !storms; pick(current, enemy) }
  const choices = armyIds.map(id => {
    const button = link('', () => pick(id, id === current ? enemy : packs[id].rival), id)
    button.dataset.faction = id
    button.append(icon(id), el('strong', '', packs[id].identity.short), icon('check'))
    return { id, button }
  })
  const rivals = armyIds.map(id => {
    const button = link('', () => pick(current, id), id)
    button.dataset.rival = id
    button.append(icon(id), packs[id].identity.short, icon('check'))
    return { id, button }
  })
  list.replaceChildren(...choices.map(c => c.button))
  opponents.replaceChildren(...rivals.map(c => c.button))

  function show(side: Army, rival: Army) {
    current = side
    enemy = rival
    const mission = mode === 'free' ? undefined : scenarios[mode]
    byId('free-pair').hidden = !!mission
    for (const card of cards) card.ariaPressed = String(card.dataset.mode === mode)
    toggle.setAttribute('aria-checked', String(storms))
    toggle.replaceChildren(el('span', '', 'Ätherstürme und Ereignisse'), el('strong', '', storms ? 'Ein' : 'Aus'))
    const session = { player: side, rival }
    const campaign = campaignFor(side, session)
    const { capital, base } = frontOf(side, session)
    const objective = frontOf(rival, session).capital
    for (const { id, button } of choices) button.ariaPressed = String(side === id)
    for (const { id, button } of rivals) {
      button.hidden = button.disabled = !canPair(side, id)
      button.ariaPressed = String(rival === id)
    }
    const header = el('div', 'briefing-art')
    const label = el('div')
    label.append(el('span', 'kicker', 'Vespera · ' + packs[side].identity.short),
      el('h4', '', mission?.name ?? campaign.banner), el('span', '', worlds[capital].name + ' und ' + worlds[base].name))
    header.append(globe(capital), unitArt(side, 'cruiser'), label)
    const goal = el('div', 'briefing-goal')
    const hold = el('span', '', 'Halte ' + worlds[capital].name)
    const take = el('span', rival, mission ? 'Gegen ' + packs[rival].identity.short : 'Erobere ' + worlds[objective].name)
    hold.prepend(icon(side))
    take.prepend(icon(rival))
    goal.append(hold, take)
    sheet.className = side
    sheet.replaceChildren(header, goal, el('p', 'briefing-text', mission?.orders ?? campaign.briefing))
    if (mission) {
      const tasks = el('div', 'briefing-text')
      tasks.append(el('strong', 'kicker', 'Schwierigkeit · ' + mission.difficulty + '/5'), el('p', '', mission.objective),
        el('strong', 'kicker', 'Nebenziele'), ...mission.medals.map(t => el('p', '', t)))
      sheet.append(tasks)
    }
  }
  return (side: Army, rival: Army) => { mode = 'free'; storms = false; explicit = false; show(side, rival) }
}
