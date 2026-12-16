import { stormLane, anomalyRing } from './anomalies'
import { shadow } from '../sim/intel'
import { objectiveOf, playerOf, rivalOf } from '../data/addons/registry'
import { type Choice } from '../data/charters'
import { currentCharter, siteRule } from '../sim/charters'
import { factions, planetIds, routeBetween, routes, worlds, type PlanetId } from '../data/sector'
import { shipsAt } from '../sim/movement'
import type { GameState } from '../sim/state'
import { Camera } from './camera'
import { mapSky } from './space'
import { paintCharter, paintRoute, paintWorld, type Spot } from './chart'
import { flightLayer } from './flightLayer'
import { orbitBadge, paintDestination, paintLane, paintStation } from './navigation'

interface MapEvents {
  select: (id: PlanetId) => void
  scale: (zoom: number) => void
  highlight: (active: boolean) => void
}

// Keep all eight touch targets separated when a preview leaves only a low strip of map.
const strip: Record<PlanetId, readonly [number, number]> = {
  karth: [.23, 0], lyra: [.72, 0],
  asterion: [.14, .53], helion: [.41, .35], nivis: [.60, .65], varkos: [.87, .47],
  silex: [.28, 1], moros: [.78, 1],
}

// Two rows leave room for both the landing order and the list of incoming fleets.
const rows: Record<PlanetId, readonly [number, number]> = {
  karth: [0, 0], helion: [1, 0], lyra: [2, 0], varkos: [3, 0],
  asterion: [0, 1], silex: [1, 1], nivis: [2, 1], moros: [3, 1],
}

export function mapCanvas(canvas: HTMLCanvasElement, layer: HTMLCanvasElement, initial: GameState, events: MapEvents) {
  const context = canvas.getContext('2d', { alpha: false })
  const container = canvas.parentElement
  if (!context || !container) throw new Error('Sternenkarte benötigt Canvas 2D')
  const ctx = context
  const sky = mapSky()
  let model = initial
  const flights = flightLayer(layer, initial, events.select)
  let frame = 0
  let highlighted = false
  let centered: PlanetId | undefined
  let spots: (Spot & { charter: Choice | undefined })[] = []
  const listeners = new AbortController()

  // Mirror the same positions for keyboard and assistive technology. All
  // pointer input passes through the gesture recognizer on the canvas.
  const targets = planetIds.map(id => {
    const button = document.createElement('button')
    button.className = 'planet-target'
    button.type = 'button'
    button.setAttribute('aria-label', worlds[id].name + ' auswählen')
    button.addEventListener('click', () => events.select(id))
    container.append(button)
    return button
  })

  function hit(x: number, y: number): PlanetId | undefined {
    const distance = (s: Spot) => Math.hypot(x - s.x, y - s.y)
    const world = spots.filter(s => (Math.abs(x - s.x) <= 22 && Math.abs(y - s.y) <= 22)
      || distance(s) <= Math.max(24, s.radius + 9))
      .sort((a, b) => distance(a) - distance(b))[0]
    if (world) return world.id
    const label = spots.find(s => s.sideLabel && Math.abs(x - s.x - 51) <= 30 && Math.abs(y - s.y - 9) <= 10)
    if (label) return label.id
    if (!model.plan) {
      const target = flights.hit(x, y)
      if (target) return target
    }
    return spots.find(s => {
      const badge = orbitBadge(s)
      return ((shipsAt(model, s.id) > 0 || shipsAt(model, s.id, rivalOf(model)) > 0)
        && Math.abs(x - badge.x) <= 22 && Math.abs(y - badge.y) <= 22)
        || (Math.abs(x - s.x) <= 46 && y > s.y + s.radius && y <= s.y + s.radius + 54)
    })?.id
  }

  const camera = new Camera(canvas, invalidate, (x, y) => {
    if (frame) paintNow()
    const id = hit(x, y)
    if (id) events.select(id)
  }, () => { centered = undefined })

  function reset() {
    centered = undefined
    highlighted = false
    events.highlight(false)
    camera.reset()
  }

  function focus(id: PlanetId) {
    camera.zoomBy(1.5 / camera.zoom)
    centered = id
    resize()
  }

  // Rotation and changes to the bottom sheet can switch the entire map projection.
  function resize() {
    if (centered && canvas.clientWidth && canvas.clientHeight) {
      const { x, y } = projection().location(centered)
      camera.focus(x, y)
    } else invalidate()
  }

  function projection() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    // On very short maps the camera controls occupy a rail along the right edge.
    const rail = height < 260
    const w = rail ? width - (height < 144 ? 102 : 58) : width
    const flat = height < 170 && w >= 440
    const short = rail && !flat && w < 475
    const tall = !rail && (height > w * 1.05 || (w < 475 && height >= w * 0.79))
    const tiny = width < 610 || height < 505
    const compact = width < 820 || height < 660
    const radius = Math.max(10, Math.min(64, w * (tall ? .066 : .053), (height - (rail ? 0 : 68)) * (tall ? .051 : .072)))
    const top = radius + (rail ? 10 : tiny ? 14 : 23)
    const bottom = radius + (rail ? 28 : tiny ? 85 : 130)
    function location(id: PlanetId) {
      if (flat) {
        const [column, row] = rows[id]
        const inset = Math.min(height / 4, 33)
        return { x: 32 + column * (w / 4), y: row === 0 ? inset : height - inset }
      }
      if (short) {
        const [u, v] = strip[id]
        return { x: u * w, y: 24 + v * (height - 60) }
      }
      const [u, v] = tall ? worlds[id].tall : worlds[id].wide
      const inset = tall ? 0 : Math.max(0, 51 - .09 * w)
      return { x: inset + u * (w - inset * 2), y: top + v * (height - top - bottom) }
    }
    return { location, radius: short || flat ? Math.min(12, radius) : radius, compact, tiny, flat }
  }

  function paintNow(): void {
    cancelAnimationFrame(frame)
    frame = 0
    const { selected, plan } = model
    const objective = objectiveOf(model)
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    const dpr = Math.min(2.5, window.devicePixelRatio)
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    const { location, radius, compact, tiny, flat } = projection()
    const anchor = camera.project(width / 2, height / 2)
    sky(ctx, anchor.x / width - .5, anchor.y / height - .5)

    // Finish projection reads before writing any button styles. Interleaving
    // them forces an extra browser layout for every planet while zooming.
    spots = planetIds.map(id => {
      const { x, y } = location(id)
      const point = camera.project(x, y)
      const r = radius * worlds[id].size * Math.pow(camera.zoom, 0.78)
      const charter = id === objective ? undefined : currentCharter(model, id)?.choice
      return { id, charter, ...point, radius: r, small: height < 260 && camera.zoom < 1.25, sideLabel: flat && camera.zoom < 1.25 }
    })
    for (const [i, point] of spots.entries()) {
      const { id, radius: r } = point
      const target = targets[i]!
      const size = Math.max(48, r * 2 + 18)
      target.style.width = target.style.height = size + 'px'
      target.style.transform = 'translate(' + (point.x - size / 2) + 'px,' + (point.y - size / 2) + 'px)'
      const reachable = !!plan && !!routeBetween(plan.from, id)
      const focus = highlighted && id === objective
      const disabled = !!plan && !reachable
      const charter = point.charter ?? ''
      if (target.dataset.charter === charter && target.dataset.owner === model.owners[id] && target.dataset.reachable === String(reachable)
        && target.dataset.highlighted === String(focus) && target.ariaPressed === String(selected === id)
        && target.ariaDisabled === String(disabled)) continue
      target.ariaPressed = String(selected === id)
      target.dataset.reachable = String(reachable)
      target.dataset.owner = model.owners[id]
      target.dataset.charter = charter
      target.dataset.highlighted = String(focus)
      target.ariaDisabled = String(disabled)
      target.ariaDescription = factions[model.owners[id]].name + (worlds[id].capital ? ' · Hauptwelt' : '')
      if (charter && id !== objective) target.ariaDescription += ' · ' + (charter === 'tithe' ? 'Zehnt' : siteRule(model, id)!.name)
      target.setAttribute('aria-label', worlds[id].name + (reachable ? ' als Reiseziel auswählen' : ' auswählen'))
    }
    for (const { from, to } of routes) {
      const a = spots.find(s => s.id === from)!
      const b = spots.find(s => s.id === to)!
      if (plan && (from === plan.from || to === plan.from)) {
        const [origin, dest] = from === plan.from ? [a, b] : [b, a]
        paintLane(ctx, origin, dest, plan.to === dest.id)
      } else {
        paintRoute(ctx, a, b, from === selected || to === selected, !!plan)
      }
      stormLane(ctx, a, b, model)
    }
    for (const s of spots) {
      paintWorld(ctx, s, model.owners[s.id], selected === s.id, compact, tiny, highlighted && s.id === objective, s.id === objective, model.defenses?.sites[s.id])
      anomalyRing(ctx, s, model)
      if (s.charter && !plan && !s.small) paintCharter(ctx, s, s.charter)
      if (plan && routeBetween(plan.from, s.id)) paintDestination(ctx, s, plan.to === s.id)
      const side = shipsAt(model, s.id) > 0 ? playerOf(model) : rivalOf(model)
      const count = shipsAt(model, s.id, side)
      if (count > 0 && (!plan || plan.from === s.id || side === rivalOf(model))) paintStation(ctx, s, shadow(model, s.id) ? '?' : count, side)
    }
    flights.position(spots, dpr, canvas.width, canvas.height)
    events.scale(camera.zoom)
  }

  function invalidate(): void {
    if (!frame) frame = requestAnimationFrame(paintNow)
  }

  canvas.addEventListener('pointermove', e => {
    if (!e.buttons && e.pointerType === 'mouse') {
      canvas.style.cursor = hit(e.offsetX, e.offsetY) ? 'pointer' : 'grab'
    }
  }, { signal: listeners.signal })
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  window.addEventListener('resize', invalidate, { signal: listeners.signal })
  invalidate()

  return {
    sync(state: GameState, sampledAt: number) {
      const previous = model
      model = state
      if (state.selected !== previous.selected || state.battle) centered = undefined
      if (state.flights.length || previous.flights.length) flights.sync(state, sampledAt)
      if ((state.plan && !previous.plan) || (highlighted && (state.plan !== previous.plan || state.selected !== previous.selected || state.battle))) {
        // The entire set of legal neighbours should be in view at the start of planning.
        reset()
      } else if (state.selected !== previous.selected) {
        const { x, y } = projection().location(state.selected)
        const point = camera.project(x, y)
        const inset = 22
        if (point.x < inset || point.x > canvas.clientWidth - inset
          || point.y < inset || point.y > canvas.clientHeight - inset) camera.focus(x, y)
      }
      if ((state.expedition?.storms && (state.ticks !== previous.ticks || state.expedition.fields !== previous.expedition?.fields)) || state.selected !== previous.selected || state.plan?.from !== previous.plan?.from
        || state.plan?.to !== previous.plan?.to || state.owners !== previous.owners || state.charters !== previous.charters || state.defenses !== previous.defenses
        || planetIds.some(id => shipsAt(state, id) !== shipsAt(previous, id)
          || shipsAt(state, id, rivalOf(state)) !== shipsAt(previous, id, rivalOf(previous)))) invalidate()
    },
    zoomBy: (factor: number) => camera.zoomBy(factor),
    reset,
    focusSelection() {
      reset()
      focus(model.selected)
    },
    highlight() {
      const active = !highlighted
      reset()
      if (!active) return
      highlighted = true
      events.highlight(true)
      focus(objectiveOf(model))
    },
    dispose() {
      cancelAnimationFrame(frame)
      flights.dispose()
      camera.dispose()
      listeners.abort()
      observer.disconnect()
      targets.forEach(target => target.remove())
    },
  }
}
