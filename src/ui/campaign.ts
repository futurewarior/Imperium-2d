import { economicVictory } from '../sim/objectives'
import { distinctions } from './objectives'
import { capitalOf, objectiveOf, packs, playerOf, rivalOf, type Army } from '../data/addons/registry'
import { planetIds, worlds, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import { logLimit, outcome, type CampaignEvent } from '../sim/campaign'
import { dayOf, tickOfDay } from '../sim/clock'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { factionTag } from './forces'
import { icon } from './icons'
import { filterLog, logFilters, type LogFilter } from './logFilter'

type Locate = (id: PlanetId) => void

const descriptions: Record<CampaignEvent['kind'], string> = {
  battery: 'Orbitalanlage einsatzbereit', bunker: 'Bodenanlage einsatzbereit',
  tithe: 'Zehnt beschlossen', industry: 'Spezialisierung aktiviert',
  shipyard: 'Werft fertiggestellt', garrison: 'Garnison fertiggestellt',
  ship: 'Fregatte fertiggestellt', troop: 'Infanterie rekrutiert',
  cruiser: 'Kreuzer fertiggestellt', battleship: 'Schlachtschiff fertiggestellt',
  elite: 'Elite rekrutiert', walker: 'Läufer fertiggestellt',
  departure: 'Flotte nach', arrival: 'Flotte eingetroffen', contact: 'Feindkontakt im Orbit',
  orbit: 'Orbit gesichert', landing: 'Landung gestartet', capture: 'Planet erobert',
  repelled: 'Landung abgewehrt', victory: 'Sieg im Vespera-Subsektor', defeat: 'Niederlage im Vespera-Subsektor',
}

function logItem({ tick, side, planet, kind }: CampaignEvent, player: Army, locate: Locate | null) {
  const item = document.createElement('li')
  const row = document.createElement('button')
  row.type = 'button'
  row.dataset.location = planet
  const time = document.createElement('span')
  time.className = 'log-time'
  time.textContent = 'Tag ' + dayOf(tick) + ' · Tick ' + tickOfDay(tick)
  const text = document.createElement('strong')
  const name = worlds[planet].name
  const label = kind === 'arrival' && side !== player ? 'Feindflotte eingetroffen' : descriptions[kind]
  text.textContent = kind === 'departure' ? label + ' ' + name : name + ' · ' + label
  row.append(factionTag(side), time, text)
  if (locate) {
    row.append(icon('target'))
    row.setAttribute('aria-description', name + ' auf der Karte auswählen')
    row.onclick = () => locate(planet)
  } else {
    row.disabled = true
    row.setAttribute('aria-describedby', 'log-hint')
  }
  item.append(row)
  return item
}

function logPanel(locate: Locate) {
  const log = byId<HTMLDialogElement>('log-dialog')
  const list = byId('log-list')
  const hint = byId('log-hint')
  const empty = byId('log-empty')
  const rows = new Map<CampaignEvent, HTMLLIElement>()
  let filter: LogFilter = 'Alle'
  let entries: readonly CampaignEvent[] = []
  let planning = false
  let player: Army
  const buttons = logFilters.map(name => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = name
    button.onclick = () => {
      filter = name
      renderLog(true)
    }
    return button
  })
  byId('log-filters').replaceChildren(...buttons)

  function focusEvent(planet: PlanetId) {
    log.close()
    locate(planet)
  }

  function renderLog(reset: boolean) {
    const visible = filterLog(entries, filter)
    buttons.forEach((button, index) => { button.ariaPressed = String(filter === logFilters[index]) })
    byId('log-info').textContent = filter === 'Alle' ? entries.length + ' / ' + logLimit : visible.length + ' von ' + entries.length
    empty.hidden = visible.length > 0
    empty.textContent = entries.length ? 'Keine Meldungen für „' + filter + '“.' : 'Noch keine Meldungen im Sektor.'
    hint.hidden = !visible.length
    hint.textContent = planning
      ? 'Zuerst die Verlegung bestätigen oder abbrechen.'
      : 'Meldung antippen, um den Ort zu zeigen.'

    // Events are immutable. Retain the reader's row even when an old event expires at the log limit.
    if (reset) {
      rows.clear()
      list.replaceChildren()
      list.scrollTop = 0
    }
    const scroll = list.scrollTop
    const head = list.firstElementChild
    const retained = new Set(visible)
    for (const [event, item] of rows) {
      if (retained.has(event)) continue
      item.remove()
      rows.delete(event)
    }
    for (const event of visible) {
      if (rows.has(event)) continue
      const item = logItem(event, player, planning ? null : focusEvent)
      rows.set(event, item)
      list.prepend(item)
    }
    if (scroll > 0 && head instanceof HTMLElement && head.isConnected) list.scrollTop = scroll + head.offsetTop
  }
  byId('log-open').onclick = () => {
    filter = 'Alle'
    renderLog(true)
    log.showModal()
  }
  byId('log-close').onclick = () => log.close()
  return (state: GameState) => {
    if (state.battle && log.open) log.close()
    const changedPlan = planning !== !!state.plan
    if (entries === state.log && !changedPlan) return
    player = playerOf(state)
    entries = state.log
    planning = !!state.plan
    byId('log-count').textContent = String(entries.length)
    if (log.open) renderLog(changedPlan)
  }
}

export function campaignPanel(restart: () => void, locate: Locate) {
  const updateLog = logPanel(locate)
  const result = byId<HTMLDialogElement>('campaign-result')
  byId('result-map').onclick = () => result.close()
  byId('result-new').onclick = () => {
    result.close()
    restart()
  }

  function refresh(state: GameState, previous?: GameState) {
    updateLog(state)
    const end = outcome(state)
    if (!end || state.battle) {
      if (result.open) result.close()
      return
    }
    // A report always takes precedence. Inspecting the final map must not reopen this dialog.
    if (previous && !previous.battle && outcome(previous) === end) return
    const won = end === 'victory'
    const home = capitalOf(state), target = objectiveOf(state)
    const economic = economicVictory(state) && state.owners[target] !== playerOf(state)
    const planet = economic ? 'nivis' : won ? target : home
    portrait(byId('result-art'), planet, false, state.owners[planet])
    result.dataset.outcome = end
    byId('result-title').textContent = won ? 'Sieg' : 'Niederlage'
    byId('result-text').textContent = won
      ? 'Deine Truppen haben ' + worlds[target].name + ' erobert. ' + worlds[home].name + ' bleibt in deiner Hand.'
      : packs[rivalOf(state)].article + ' hat ' + worlds[home].name + ' erobert. Deine Hauptwelt ist gefallen.'
    const held = planetIds.filter(id => state.owners[id] === playerOf(state)).length
    if (economic) byId('result-text').textContent = 'Wirtschaftssieg · Die Nietklans haben die drei Bergungszonen 20 Ticks lang gesichert.'
    byId('result-medals').replaceChildren(...(won ? distinctions(state) : []))
    byId('result-stats').textContent = 'Tag ' + dayOf(state.ticks) + ' · ' + held + ' von ' + planetIds.length + ' Welten gehalten'
    result.showModal()
    result.scrollTop = 0
  }

  return { refresh, showResult: () => result.showModal() }
}
