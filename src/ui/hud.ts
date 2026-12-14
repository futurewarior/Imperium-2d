import { factions, home, neighbours, planetIds, target, worlds, type Faction, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import { DAILY_INCOME, DEBIT_COST } from '../data/economy'
import type { ProductId } from '../data/production'
import { dayOf, tickOfDay, TICK_MS, TICKS_PER_DAY } from '../sim/clock'
import { dailyIncome, debitBlocker } from '../sim/commands'
import type { BattleCommand } from '../sim/combat'
import type { MovementCommand } from '../sim/movement'
import type { GameState, Speed } from '../sim/state'
import { byId } from './dom'
import { battlePanel } from './battle'
import { fleetPanel } from './fleet'
import { icon, mountIcons } from './icons'
import { productionPanel } from './production'

interface Controls {
  select: (id: PlanetId) => void
  pause: () => void
  debit: () => void
  order: (product: ProductId) => void
  move: (command: MovementCommand) => void
  battle: (command: BattleCommand) => void
  speed: (speed: Speed) => void
  reset: () => void
  zoomBy: (factor: number) => void
}

export function hud(initial: GameState, controls: Controls) {
  mountIcons()
  const production = productionPanel(controls.order)
  const fleet = fleetPanel(controls.move, controls.select, production.notice)
  const battle = battlePanel(controls.battle)
  let selected = initial.selected
  const panel = byId('inspector')
  const details = byId('details')
  const fold = byId<HTMLButtonElement>('fold')
  const dialog = byId<HTMLDialogElement>('dialog')
  const zoomIn = byId<HTMLButtonElement>('in')
  const zoomOut = byId<HTMLButtonElement>('out')
  byId('version').textContent = 'v' + initial.build.version + ' · ' + initial.build.commit

  function expand(open: boolean) {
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
  byId('pause').onclick = controls.pause
  byId('normal').onclick = () => controls.speed(1)
  byId('fast').onclick = () => controls.speed(2)
  const debit = byId<HTMLButtonElement>('debit')
  debit.textContent = DEBIT_COST + ' Requisition abbuchen'
  debit.onclick = controls.debit
  const receipt = (message: string) => { byId('receipt').textContent = message }
  dialog.onclose = () => receipt('')
  byId('reset').onclick = controls.reset
  zoomIn.onclick = () => controls.zoomBy(1.2)
  zoomOut.onclick = () => controls.zoomBy(1 / 1.2)
  fold.onclick = () => expand(!panel.classList.contains('open'))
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
    owner.className = 'route-owner ' + faction
    owner.append(icon(faction), factions[faction].short)
    button.append(thumb, name, owner, icon('right'))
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
    portrait(byId('portrait'), id, false, owner)
    portrait(byId('mini'), id, true)
    production.select(state)
    details.scrollTop = 0
    expand(panel.classList.contains('open'))
  }

  const progress = byId('progress')
  const segments = Array.from({ length: TICKS_PER_DAY }, () => document.createElement('i'))
  progress.replaceChildren(...segments)
  progress.setAttribute('aria-valuemax', String(TICKS_PER_DAY))
  const daySeconds = TICKS_PER_DAY * TICK_MS / 1000
  byId('economy-help').textContent = 'Solange du Asterion hältst, erhältst du alle ' + TICKS_PER_DAY + ' Ticks ' + DAILY_INCOME
    + ' Requisition. Ein Spieltag dauert bei 1× ' + daySeconds + ' Sekunden, bei 2× ' + daySeconds / 2
    + ' Sekunden. Während der Pause stehen Zeit und Einkommen still. Du kannst weiterhin Befehle geben.'

  function showEconomy(state: GameState, previous?: GameState): void {
    const { paused, speed, ticks, requisition } = state
    if (state.owners !== previous?.owners) byId('income').textContent = '+' + dailyIncome(state) + ' / Tag'
    if (paused !== previous?.paused) {
      byId('clock').classList.toggle('running', !paused)
      byId('status').textContent = paused ? 'Pausiert' : 'Läuft'
      byId('pause-title').textContent = paused ? 'Fortsetzen' : 'Pause'
      byId('pause-icon').replaceChildren(icon(paused ? 'play' : 'pause'))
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
    if (requisition !== previous?.requisition || paused !== previous?.paused) {
      byId('requisition').textContent = requisition.toLocaleString('de-AT')
      byId('booking-balance').textContent = (paused ? 'Pausiert' : 'Läuft') + ' · ' + requisition + ' verfügbar'
      const blocker = debitBlocker(state)
      debit.disabled = blocker !== null
      byId('booking-limit').textContent = blocker ?? ''
    }
  }

  function refresh(state: GameState, previous?: GameState, inspect = false) {
    if (state.owners !== previous?.owners) {
      byId('home-goal').textContent = state.owners[home] === 'imperium' ? 'Halte' : 'Erobere'
      byId('target-goal').textContent = state.owners[target] === 'imperium' ? 'Halte' : 'Erobere'
    }
    if (inspect || state.selected !== previous?.selected || state.owners !== previous.owners) showPlanet(state)
    showEconomy(state, previous)
    production.refresh(state, previous)
    if (state.battle || (previous?.plan && !state.plan && state.flights.length > previous.flights.length)) expand(false)
    fleet.refresh(state, previous)
    if (state.battle && !previous?.battle) production.notice('')
    battle.refresh(state, previous)
  }

  refresh(initial)
  return {
    refresh, receipt, notice: production.notice,
    collapse: () => expand(false),
    scale(zoom: number) {
      byId('scale').textContent = Math.round(100 * zoom) + ' %'
      zoomIn.disabled = zoom >= 2.4
      zoomOut.disabled = zoom <= 0.8
    },
  }
}
