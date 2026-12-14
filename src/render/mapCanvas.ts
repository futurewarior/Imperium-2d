import { planetIds, routeBetween, routes, worlds, type PlanetId } from '../data/sector'
import { shipsAt } from '../sim/movement'
import type { GameState } from '../sim/state'
import { Camera } from './camera'
import { drawSpace } from './celestial'
import { paintRoute, paintWorld, type Spot } from './chart'
import { flightLayer } from './flightLayer'
import { orbitBadge, paintDestination, paintLane, paintStation } from './navigation'

interface MapEvents {
  select: (id: PlanetId) => void
  scale: (zoom: number) => void
}

export function mapCanvas(canvas: HTMLCanvasElement, layer: HTMLCanvasElement, initial: GameState, events: MapEvents) {
  const context = canvas.getContext('2d', { alpha: false })
  const container = canvas.parentElement
  if (!context || !container) throw new Error('Sternenkarte benötigt Canvas 2D')
  const ctx = context
  let model = initial
  const flights = flightLayer(layer, initial, events.select)
  let frame = 0
  let spots: Spot[] = []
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
    const world = spots.find(s => Math.hypot(x - s.x, y - s.y) <= Math.max(24, s.radius + 9))
    if (world) return world.id
    if (!model.plan) {
      const target = flights.hit(x, y)
      if (target) return target
    }
    return spots.find(s => {
      const badge = orbitBadge(s)
      return ((shipsAt(model, s.id) > 0 || shipsAt(model, s.id, 'chaos') > 0)
        && Math.abs(x - badge.x) <= 22 && Math.abs(y - badge.y) <= 22)
        || (Math.abs(x - s.x) <= 46 && y > s.y + s.radius && y <= s.y + s.radius + 54)
    })?.id
  }

  const camera = new Camera(canvas, invalidate, (x, y) => {
    if (frame) paintNow()
    const id = hit(x, y)
    if (id) events.select(id)
  })

  function location(id: PlanetId) {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const tall = height > width * 1.03
    const tiny = height < 345
    const [u, v] = tall ? worlds[id].tall : worlds[id].wide
    const top = tiny ? 12 : tall ? 38 : 28
    const bottom = tiny ? 65 : tall ? 78 : 85
    return { x: u * width, y: top + v * (height - top - bottom) }
  }

  function paintNow(): void {
    cancelAnimationFrame(frame)
    frame = 0
    const { selected, plan } = model
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    const dpr = Math.min(2.5, window.devicePixelRatio)
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    const compact = width < 750 || height < 555
    const tiny = height < 345 || (width < 560 && height < 462)
    const tall = height > width * 1.03
    const radius = Math.max(14, Math.min(72, width * (tall ? 0.086 : 0.064), (height - 75) * (tall ? 0.071 : 0.096)))
    const anchor = camera.project(width / 2, height / 2)
    const margin = 0.08
    ctx.save()
    ctx.translate(-width * margin + (anchor.x - width / 2) * 0.05, -height * margin + (anchor.y - height / 2) * 0.05)
    drawSpace(ctx, width * (1 + margin * 2), height * (1 + margin * 2))
    ctx.restore()

    spots = planetIds.map((id, i) => {
      const { x, y } = location(id)
      const point = camera.project(x, y)
      const r = radius * worlds[id].size * Math.pow(camera.zoom, 0.78)
      const target = targets[i]!
      const size = Math.max(48, r * 2 + 18)
      target.style.width = target.style.height = size + 'px'
      target.style.transform = 'translate(' + (point.x - size / 2) + 'px,' + (point.y - size / 2) + 'px)'
      target.setAttribute('aria-pressed', String(selected === id))
      const reachable = !!plan && !!routeBetween(plan.from, id)
      target.dataset.reachable = String(reachable)
      target.dataset.owner = model.owners[id]
      target.setAttribute('aria-disabled', String(!!plan && !reachable))
      target.setAttribute('aria-label', worlds[id].name + (reachable ? ' als Reiseziel auswählen' : ' auswählen'))
      return { id, ...point, radius: r }
    })
    for (const { from, to } of routes) {
      const a = spots.find(s => s.id === from)!
      const b = spots.find(s => s.id === to)!
      if (plan && (from === plan.from || to === plan.from)) {
        const [origin, dest] = from === plan.from ? [a, b] : [b, a]
        paintLane(ctx, origin, dest, plan.to === dest.id)
      } else {
        paintRoute(ctx, a, b, from === selected || to === selected)
      }
    }
    for (const s of spots) {
      paintWorld(ctx, s, model.owners[s.id], selected === s.id, compact, tiny)
      if (plan && routeBetween(plan.from, s.id)) paintDestination(ctx, s, plan.to === s.id)
      const side = shipsAt(model, s.id) > 0 ? 'imperium' : 'chaos'
      const count = shipsAt(model, s.id, side)
      if (count > 0 && (!plan || plan.from === s.id || side === 'chaos')) paintStation(ctx, s, count, side)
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
  const observer = new ResizeObserver(invalidate)
  observer.observe(canvas)
  window.addEventListener('resize', invalidate, { signal: listeners.signal })
  invalidate()

  return {
    sync(state: GameState, sampledAt: number) {
      const previous = model
      model = state
      if (state.flights.length || previous.flights.length) flights.sync(state, sampledAt)
      if (state.plan && !previous.plan) {
        // The entire set of legal neighbours should be in view at the start of planning.
        camera.reset()
      } else if (state.selected !== previous.selected) {
        const { x, y } = location(state.selected)
        const point = camera.project(x, y)
        const inset = Math.min(88, canvas.clientWidth * 0.15)
        if (point.x < inset || point.x > canvas.clientWidth - inset
          || point.y < 24 || point.y > canvas.clientHeight - 48) camera.focus(x, y)
      }
      if (state.selected !== previous.selected || state.plan !== previous.plan || state.owners !== previous.owners
        || planetIds.some(id => shipsAt(state, id) !== shipsAt(previous, id)
          || shipsAt(state, id, 'chaos') !== shipsAt(previous, id, 'chaos'))) invalidate()
    },
    zoomBy: (factor: number) => camera.zoomBy(factor),
    reset: () => camera.reset(),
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
