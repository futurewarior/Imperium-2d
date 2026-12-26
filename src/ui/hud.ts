import { travelTime } from './travel'
import { stormPanel } from './storms'
import { objectivePanel } from './objectives'
import { capitalOf, objectiveOf, playerOf } from '../data/addons/registry'
import { installColors, showAllegiance } from './factions'
import { factions, neighbours, planetIds, worlds, type Faction, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import { DAILY_INCOME } from '../data/economy'
import type { ProductId } from '../data/production'
import { dayOf, tickOfDay, TICK_MS, TICKS_PER_DAY } from '../sim/clock'
import { dailyIncome } from '../sim/commands'
import { outcome } from '../sim/campaign'
import type { BattleCommand } from '../sim/combat'
import { shipsAt } from '../sim/orbit'
import type { ConfirmLoad } from '../sim/loadAdvice'
import type { MovementCommand } from '../sim/movement'
import type { GameState, Speed } from '../sim/state'
import type { SupportPreview } from '../sim/support'
import { archivePanel } from './archive'
import type { Enact } from './economy'
import { byId } from './dom'
import { battlePanel } from './battle'
import { campaignPanel } from './campaign'
import { comparisonPanel } from './comparison'
import { fleetPanel } from './fleet'
import { orbitStatus } from './forces'
import { icon, mountIcons } from './icons'
import { productionPanel } from './production'
import { panelViews } from './panelViews'
import { supportPanel } from './support'

interface Controls {
  select: (id: PlanetId) => void
  locate: (id: PlanetId) => void
  pause: () => void
  charter: Enact
  order: (product: ProductId) => void
  move: (command: MovementCommand | SupportPreview | ConfirmLoad) => void
  battle: (command: BattleCommand) => void
  storm: Parameters<typeof stormPanel>[0]
  speed: (speed: Speed) => void
  reset: () => void
  highlight: () => void
  restart: () => void
  zoomBy: (factor: number) => void
}

export function hud(initial: GameState, controls: Controls) {
  installColors()
  mountIcons()
  const production = productionPanel(controls.order)
  const archive = archivePanel(initial, controls.pause, controls.charter)
  const views = panelViews()
  const support = supportPanel(controls.move, controls.pause, controls.battle, controls.locate)
  const fleet = fleetPanel(controls.move, controls.locate, production.notice, id => {
    controls.locate(id)
    support.open(id)
  })
  const battle = battlePanel(controls.battle, support.open)
  const comparison = comparisonPanel()
  const campaign = campaignPanel(controls.restart, controls.locate)
  const storms = stormPanel(controls.storm, controls.locate)
  const mission = objectivePanel(controls.pause, controls.locate, storms.details)
  byId('signals-open').onclick = () => {
    byId<HTMLDialogElement>('log-dialog').close()
    mission.open()
    byId('event-history').querySelector('details')?.setAttribute('open', '')
    byId('event-history').scrollIntoView({ block: 'nearest' })
  }
  const focus = byId('focus-target')
  const heading = byId('sector-heading')
  let selected = initial.selected
  const panel = byId('inspector')
  const details = byId('details')
  const fold = byId<HTMLButtonElement>('fold')
  const dialog = byId<HTMLDialogElement>('dialog')
  const zoomIn = byId<HTMLButtonElement>('in')
  const zoomOut = byId<HTMLButtonElement>('out')
  byId('version').textContent = 'v' + initial.build.version + ' · ' + initial.build.commit

  function expand(open: boolean) {
    if (!open) views.leaveRoster()
    panel.classList.toggle('open', open)
    fold.setAttribute('aria-expanded', String(open))
    fold.setAttribute('aria-label', worlds[selected].name + (open ? ' – Details schließen' : ' – Details öffnen'))
    if (open) details.scrollTop = 0
  }

  function browse(offset: number) {
    const next = (planetIds.indexOf(selected) + offset + planetIds.length) % planetIds.length
    controls.select(planetIds[next]!)
  }

  byId('previous').onclick = () => browse(-1)
  byId('next').onclick = () => browse(1)
  focus.onclick = () => {
    expand(false)
    if (document.body.classList.contains('expedition')) mission.open()
    else controls.highlight()
  }
  byId('normal').onclick = () => controls.speed(1)
  byId('fast').onclick = () => controls.speed(2)
  byId('reset').onclick = controls.reset
  zoomIn.onclick = () => controls.zoomBy(1.2)
  zoomOut.onclick = () => controls.zoomBy(1 / 1.2)
  fold.onclick = () => expand(!panel.classList.contains('open'))
  byId('faction-open').onclick = controls.restart
  byId('menu').onclick = () => {
    dialog.showModal()
    dialog.scrollTop = 0
  }
  byId('close').onclick = () => dialog.close()
  byId('fit').onclick = () => {
    expand(false)
    dialog.close()
    controls.reset()
  }

  function routeButton(id: PlanetId, faction: Faction): HTMLButtonElement {
    const world = worlds[id]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'connection'
    button.setAttribute('aria-label', world.name + ' inspizieren')
    const thumb = document.createElement('canvas')
    thumb.width = 108
    thumb.height = 72
    thumb.setAttribute('aria-hidden', 'true')
    portrait(thumb, id, true)
    const name = document.createElement('span')
    name.textContent = world.name
    const owner = document.createElement('span')
    owner.id = 'route-owner-' + id
    owner.className = 'route-owner ' + faction
    owner.append(icon(faction), factions[faction].short)
    const time = document.createElement('small')
    time.id = 'route-time-' + id
    time.className = 'route-time'
    button.setAttribute('aria-describedby', owner.id + ' ' + time.id)
    button.append(thumb, name, owner, time, icon('right'))
    button.onclick = () => controls.select(id)
    return button
  }

  function showPlanet(state: GameState): void {
    const id = state.selected
    selected = id
    const planet = worlds[id]
    const owner = state.owners[id]
    const faction = factions[owner]
    panel.dataset.owner = owner
    const adjacent = neighbours(id)
    byId('name').textContent = byId('summary-name').textContent = planet.name
    byId('summary-owner').replaceChildren(icon(owner), faction.short)
    byId('owner').replaceChildren(icon(owner), faction.name)
    byId('class').textContent = planet.terrain
    byId('role').textContent = planet.capital ? 'Hauptwelt' : owner === 'neutral' ? 'Ungebunden' : 'Kolonie'
    byId('description').textContent = planet.description
    byId('count').textContent = String(adjacent.length)
    byId('routes').replaceChildren(...adjacent.map(other => routeButton(other, state.owners[other])))
    views.select(state)
    details.scrollTop = 0
    expand(panel.classList.contains('open'))
  }

  const seconds = (speed: Speed) => (TICK_MS / (1000 * speed)).toLocaleString('de-AT')
  const tickHelp = '1 Tick = 1 Spieltakt (' + seconds(1) + ' s bei 1×, ' + seconds(2) + ' s bei 2×). '
    + TICKS_PER_DAY + ' Ticks = 1 Spieltag. Die Pause stoppt die Uhr.'
  for (const id of ['tick-help', 'retreat-tick-help']) byId(id).textContent = tickHelp
  for (const id of ['day-cycle', 'progress', 'normal', 'fast', 'orders-summary', 'warning-effect', 'travel-time', 'work-ticks']) {
    const node = byId(id)
    node.title = (node.title ? node.title + ' · ' : '') + tickHelp
  }
  const progress = byId('progress')
  const segments = Array.from({ length: TICKS_PER_DAY }, () => document.createElement('i'))
  progress.replaceChildren(...segments)
  progress.setAttribute('aria-valuemax', String(TICKS_PER_DAY))
  const daySeconds = TICKS_PER_DAY * TICK_MS / 1000
  byId('economy-help').textContent = 'Solange du deine Hauptwelt hältst, erhältst du alle ' + TICKS_PER_DAY + ' Ticks ' + DAILY_INCOME
    + ' Requisition zuzüglich Zehnt. Ein Spieltag dauert bei 1× ' + daySeconds + ' Sekunden, bei 2× ' + daySeconds / 2
    + ' Sekunden. Während der Pause stehen Zeit und Einkommen still. Du kannst weiterhin Befehle geben.'

  function showEconomy(state: GameState, previous?: GameState): void {
    const { paused, speed, ticks, requisition } = state
    const finished = outcome(state) !== null
    const changed = !previous || outcome(previous) !== outcome(state)
    if (state.owners !== previous?.owners || state.charters !== previous?.charters) {
      byId('income').textContent = '+' + dailyIncome(state) + ' / Tag'
    }
    if (paused !== previous?.paused || changed) {
      byId('clock').classList.toggle('running', !paused)
      byId('status').textContent = paused ? 'Pausiert' : 'Läuft'
      byId('pause-title').textContent = finished ? 'Ergebnis' : paused ? 'Fortsetzen' : 'Pause'
      byId('pause-icon').replaceChildren(icon(finished ? 'crown' : paused ? 'play' : 'pause'))
      byId('pause').onclick = finished ? campaign.showResult : controls.pause
      byId<HTMLButtonElement>('normal').disabled = byId<HTMLButtonElement>('fast').disabled = finished
    }
    if (speed !== previous?.speed) {
      byId('normal').setAttribute('aria-pressed', String(speed === 1))
      byId('fast').setAttribute('aria-pressed', String(speed === 2))
    }
    if (ticks !== previous?.ticks) {
      const completed = tickOfDay(ticks)
      byId('day').textContent = 'Tag ' + dayOf(ticks)
      byId('ticks').textContent = completed + '/' + TICKS_PER_DAY
      progress.setAttribute('aria-valuenow', String(completed))
      progress.setAttribute('aria-valuetext', completed + ' von ' + TICKS_PER_DAY + ' Ticks')
      segments.forEach((segment, i) => segment.classList.toggle('complete', i < completed))
    }
    if (requisition !== previous?.requisition || paused !== previous?.paused || changed) {
      byId('requisition').textContent = requisition.toLocaleString('de-AT')
    }
  }

  function refresh(state: GameState, previous?: GameState, inspect = false) {
    if (!previous || state.player !== previous.player || state.rival !== previous.rival) showAllegiance(state)
    if (state.owners !== previous?.owners) {
      const home = capitalOf(state), target = objectiveOf(state)
      const end = outcome(state)
      byId('home-goal').textContent = state.owners[home] !== playerOf(state) ? 'Verloren' : end ? 'Gehalten' : 'Halte'
      byId('target-goal').textContent = state.owners[target] === playerOf(state) ? 'Erobert' : end ? 'Feind' : 'Erobere'
    }
    if (inspect || state.selected !== previous?.selected || state.owners !== previous.owners) showPlanet(state)
    if (inspect || state.selected !== previous?.selected || state.owners !== previous.owners
      || state.speed !== previous.speed || state.expedition?.storms && state.ticks !== previous.ticks) {
      for (const id of neighbours(state.selected)) {
        const time = byId('route-time-' + id)
        const { summary } = travelTime(state.selected, id, state.speed, state)
        if (time.textContent !== summary) time.textContent = summary
      }
    }
    const orbit = orbitStatus(state, state.selected)
    if (!previous || state.selected !== previous.selected || state.owners !== previous.owners
      || state.rosters[state.selected] !== previous.rosters[previous.selected] || orbit !== orbitStatus(previous, previous.selected)) {
      const station = orbit === 'neutral' || orbit === 'empty' || orbit === 'contested' || !shipsAt(state, state.selected, orbit) ? undefined : orbit
      portrait(byId('portrait'), state.selected, false, state.owners[state.selected], station)
      portrait(byId('mini'), state.selected, true, undefined, station)
    }
    showEconomy(state, previous)
    archive(state, previous)
    production.refresh(state, previous)
    if (state.battle || (previous?.plan && !state.plan && state.flights.length > previous.flights.length)) expand(false)
    fleet.refresh(state, previous)
    if (state.battle && !previous?.battle) production.notice('')
    comparison.refresh(state, previous)
    support.refresh(state, previous)
    battle.refresh(state, previous)
    mission.refresh(state)
    storms.refresh(state)
    campaign.refresh(state, previous)
  }

  refresh(initial)
  return {
    refresh, notice: production.notice, reviewSupport: support.open,
    collapse: () => expand(false),
    highlight: (active: boolean) => focus.setAttribute('aria-pressed', String(active)),
    scale(zoom: number, minimum: number) {
      // The overview heading would cover planet names on the zoomed map.
      heading.hidden = zoom > 1
      byId('scale').textContent = Math.round(100 * zoom) + ' %'
      zoomIn.disabled = zoom >= 2.4
      zoomOut.disabled = zoom <= minimum
    },
  }
}
