import { factions, neighbours, planetIds, worlds, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import type { GameState } from '../sim/state'
import { icon, mountIcons } from './icons'

interface Controls {
  select: (id: PlanetId) => void
  pause: () => void
  reset: () => void
  zoomBy: (factor: number) => void
}

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error('Element fehlt: ' + id)
  return element as T
}

export function hud(initial: GameState, controls: Controls) {
  mountIcons()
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
    details.scrollTop = 0
    expand(panel.classList.contains('open'))
  }

  function showPause(paused: boolean): void {
    byId('clock').classList.toggle('running', !paused)
    byId('status').textContent = paused ? 'Pausiert' : 'Läuft'
    byId('pause-title').textContent = paused ? 'Fortsetzen' : 'Pause'
    byId('pause-icon').replaceChildren(icon(paused ? 'play' : 'pause'))
  }

  showPlanet(initial.selected)
  showPause(initial.paused)
  return {
    showPause, showPlanet,
    collapse: () => expand(false),
    scale(zoom: number) {
      byId('scale').textContent = Math.round(100 * zoom) + ' %'
      zoomIn.disabled = zoom >= 2.4
      zoomOut.disabled = zoom <= 0.8
    },
  }
}
