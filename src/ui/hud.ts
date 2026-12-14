import { factions, neighbours, planetIds, worlds, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import { DAILY_INCOME, DEBIT_COST } from '../data/economy'
import type { ProductId } from '../data/production'
import { dayOf, tickOfDay, TICK_MS, TICKS_PER_DAY } from '../sim/clock'
import { debitBlocker } from '../sim/commands'
import type { MovementCommand } from '../sim/movement'
import type { GameState, Speed } from '../sim/state'
import { byId } from './dom'
import { fleetPanel } from './fleet'
import { icon, mountIcons } from './icons'
import { productionPanel } from './production'

interface Controls {
  select: (id: PlanetId) => void
  pause: () => void
  debit: () => void
  order: (product: ProductId) => void
  move: (command: MovementCommand) => void
  speed: (speed: Speed) => void
  reset: () => void
  zoomBy: (factor: number) => void
}

export function hud(initial: GameState, controls: Controls) {
  mountIcons()
  const production = productionPanel(controls.order)
  const fleet = fleetPanel(controls.move, controls.select, production.notice)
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
  byId('menu').onclick = () => dialog.showModal()
  byId('close').onclick = () => dialog.close()
  byId('fit').onclick = () => {
    expand(false)
    dialog.close()
    controls.reset()
  }

  function routeButton(id: PlanetId): HTMLButtonElement {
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
    owner.className = 'route-owner ' + world.faction
    owner.append(icon(world.faction), factions[world.faction].short)
    button.append(thumb, name, owner, icon('right'))
    button.onclick = () => controls.select(id)
    return button
  }

  function showPlanet(id: PlanetId): void {
    selected = id
    const planet = worlds[id]
    const faction = factions[planet.faction]
    panel.dataset.owner = planet.faction
    const adjacent = neighbours(id)
    byId('name').textContent = byId('summary-name').textContent = planet.name
    byId('summary-owner').replaceChildren(icon(planet.faction), faction.short)
    byId('owner').replaceChildren(icon(planet.faction), faction.name)
    byId('class').textContent = planet.terrain
    byId('role').textContent = planet.capital ? 'Hauptwelt' : 'Ungebunden'
    byId('description').textContent = planet.description
    byId('count').textContent = String(adjacent.length)
    byId('routes').replaceChildren(...adjacent.map(routeButton))
    portrait(byId('portrait'), id)
    portrait(byId('mini'), id, true)
    production.select(id)
    details.scrollTop = 0
    expand(panel.classList.contains('open'))
  }

  const progress = byId('progress')
  const segments = Array.from({ length: TICKS_PER_DAY }, () => document.createElement('i'))
  progress.replaceChildren(...segments)
  progress.setAttribute('aria-valuemax', String(TICKS_PER_DAY))
  byId('income').textContent = '+' + DAILY_INCOME + ' / Tag'
  const daySeconds = TICKS_PER_DAY * TICK_MS / 1000
  byId('economy-help').textContent = 'Alle ' + TICKS_PER_DAY + ' Ticks bringt Asterion ' + DAILY_INCOME
    + ' Requisition ein. Ein Spieltag dauert bei 1× ' + daySeconds + ' Sekunden, bei 2× ' + daySeconds / 2
    + ' Sekunden. Während der Pause stehen Zeit und Einkommen still. Du kannst weiterhin Befehle geben.'

  function showEconomy(state: GameState, previous?: GameState): void {
    const { paused, speed, ticks, requisition } = state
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

  function refresh(state: GameState, previous?: GameState) {
    showEconomy(state, previous)
    production.refresh(state, previous)
    if (previous?.plan && state.flights.length > previous.flights.length) expand(false)
    fleet.refresh(state, previous)
  }

  showPlanet(initial.selected)
  refresh(initial)
  return {
    refresh, showPlanet, receipt, notice: production.notice,
    collapse: () => expand(false),
    scale(zoom: number) {
      byId('scale').textContent = Math.round(100 * zoom) + ' %'
      zoomIn.disabled = zoom >= 2.4
      zoomOut.disabled = zoom <= 0.8
    },
  }
}
