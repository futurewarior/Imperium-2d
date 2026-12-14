import { home, planetIds, target, worlds, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import { logLimit, outcome, type CampaignEvent } from '../sim/campaign'
import { dayOf, tickOfDay } from '../sim/clock'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { factionTag } from './forces'
import { icon } from './icons'

type Locate = (id: PlanetId) => void

const descriptions: Record<CampaignEvent['kind'], string> = {
  shipyard: 'Werft fertiggestellt', garrison: 'Garnison fertiggestellt',
  ship: 'Raumschiff fertiggestellt', troop: 'Bodentrupp rekrutiert',
  departure: 'Flotte nach', arrival: 'Flotte eingetroffen', contact: 'Feindkontakt im Orbit',
  orbit: 'Orbit gesichert', landing: 'Landung gestartet', capture: 'Planet erobert',
  repelled: 'Landung abgewehrt', victory: 'Sieg im Vespera-Subsektor', defeat: 'Niederlage im Vespera-Subsektor',
}

function logItem({ tick, side, planet, kind }: CampaignEvent, locate: Locate | null) {
  const item = document.createElement('li')
  const row = document.createElement('button')
  row.type = 'button'
  row.dataset.location = planet
  const time = document.createElement('span')
  time.className = 'log-time'
  time.textContent = 'Tag ' + dayOf(tick) + ' · Tick ' + tickOfDay(tick)
  const text = document.createElement('strong')
  const name = worlds[planet].name
  const label = kind === 'arrival' && side === 'chaos' ? 'Feindflotte eingetroffen' : descriptions[kind]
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

export function campaignPanel(restart: () => void, locate: Locate) {
  const log = byId<HTMLDialogElement>('log-dialog')
  const result = byId<HTMLDialogElement>('campaign-result')
  const list = byId('log-list')
  const hint = byId('log-hint')
  let entries: readonly CampaignEvent[] = []
  let planning = false

  function focusEvent(planet: PlanetId) {
    log.close()
    locate(planet)
  }

  function renderLog() {
    byId('log-info').textContent = 'Sektorlog · ' + entries.length + ' / ' + logLimit
    byId('log-empty').hidden = entries.length > 0
    hint.hidden = entries.length === 0
    hint.textContent = planning
      ? 'Für die Kartenauswahl zuerst die Verlegung bestätigen oder abbrechen.'
      : 'Tippe auf eine Meldung, um den Planeten auf der Karte zu sehen.'
    list.replaceChildren(...entries.slice().reverse().map(entry => logItem(entry, planning ? null : focusEvent)))
  }
  byId('log-open').onclick = () => {
    renderLog()
    log.showModal()
    log.scrollTop = 0
  }
  byId('log-close').onclick = () => log.close()
  byId('result-map').onclick = () => result.close()
  byId('result-new').onclick = () => {
    result.close()
    restart()
  }

  function refresh(state: GameState, previous?: GameState) {
    if (state.battle && log.open) log.close()
    if (entries !== state.log || planning !== !!state.plan) {
      entries = state.log
      planning = !!state.plan
      byId('log-count').textContent = String(entries.length)
      if (log.open) renderLog()
    }
    const end = outcome(state)
    if (!end || state.battle) {
      if (result.open) result.close()
      return
    }
    // A report always takes precedence. Inspecting the final map must not reopen this dialog.
    if (previous && !previous.battle && outcome(previous) === end) return
    const won = end === 'victory'
    const planet = won ? target : home
    portrait(byId('result-art'), planet, false, state.owners[planet])
    result.dataset.outcome = end
    byId('result-title').textContent = won ? 'Sieg' : 'Niederlage'
    byId('result-text').textContent = won
      ? 'Deine Truppen haben Varkos erobert. Asterion bleibt in deiner Hand.'
      : 'Das Chaos hat Asterion erobert. Deine Hauptwelt ist gefallen.'
    const held = planetIds.filter(id => state.owners[id] === 'imperium').length
    byId('result-stats').textContent = 'Tag ' + dayOf(state.ticks) + ' · ' + held + ' von ' + planetIds.length + ' Welten gehalten'
    result.showModal()
    result.scrollTop = 0
  }

  return { refresh, showResult: () => result.showModal() }
}
