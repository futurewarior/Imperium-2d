import { byArmy, rivalOf } from '../data/addons/registry'
import { factions, worlds, type PlanetId } from '../data/sector'
import { regroupMs } from '../sim/retreat'
import { travelSeconds } from '../sim/clock'
import type { Flight } from '../sim/movement'
import type { GameState } from '../sim/state'
import type { Spot } from './chart'
import { emblems } from './marks'
import { flightTarget, insideTarget, type Point, type Area } from './targets'
import { lane } from './navigation'
import { drawShip } from './ship'

type Context = CanvasRenderingContext2D
const seals = byArmy(id => new Path2D(emblems[id]))

function drawTime(ctx: Context, flight: Flight, speed: GameState['speed'], point: Point, spots: Spot[], ships: Point[], labels: Point[]) {
  // Choose a clear space near the ship, away from planet names and other countdowns.
  const offsets = [[0, -25], [32, -15], [-32, -15], [0, 25], [36, 12], [-36, 12]] as const
  const scale = ctx.getTransform().a
  const width = ctx.canvas.width / scale
  const height = ctx.canvas.height / scale
  const options = offsets.map(([x, y]) => ({ x: point.x + x, y: point.y + y }))
  const clear = options.filter(p => p.x > 22 && p.y > 11 && p.x < width - 22 && p.y < height - 11
    && labels.every(l => Math.abs(l.x - p.x) > 46 || Math.abs(l.y - p.y) > 23)
    && ships.every(s => s === point || Math.abs(s.x - p.x) > 35 || Math.abs(s.y - p.y) > 25))
  const pos = clear.find(p => spots.every(s => Math.hypot(s.x - p.x, s.y - p.y) > s.radius + 21
      && (Math.abs(s.x - p.x) > 62 || Math.abs(s.y + s.radius + 37 - p.y) > 30)))
    ?? clear[0] ?? options[0]!
  labels.push(pos)
  ctx.save()
  ctx.translate(pos.x, pos.y)
  ctx.fillStyle = '#071521f7'
  ctx.strokeStyle = factions[flight.faction].color
  ctx.beginPath()
  ctx.roundRect(-22, -10, 44, 20, 4)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#fffaed'
  ctx.font = 'bold 12px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(travelSeconds(flight.remainingMs, speed) + ' s', 7, .5)
  ctx.translate(-19, -7)
  ctx.scale(14 / 24, 14 / 24)
  ctx.fillStyle = factions[flight.faction].color
  ctx.fill(seals[flight.faction], 'evenodd')
  ctx.restore()
}

// This transparent canvas interpolates visuals only. The dispatcher alone decides arrivals.
export function flightLayer(canvas: HTMLCanvasElement, initial: GameState, select: (id: PlanetId) => void) {
  const context = canvas.getContext('2d')
  if (!context || !canvas.parentElement) throw new Error('Flottenanzeige benötigt Canvas 2D')
  const ctx = context
  const parent = canvas.parentElement
  const targets = new Map<number, { button: HTMLButtonElement, point: Point | undefined, to: PlanetId }>()
  let model = initial
  let sampledAt = 0
  let positions: Spot[] = [], occupied: Point[] = []
  let area: Area = { right: 0, bottom: 0 }
  let frame = 0

  function track(flight: Flight) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'fleet-target'
    button.onclick = () => select(flight.to)
    parent.append(button)
    const target = { button, point: { x: 0, y: 0 }, to: flight.to }
    targets.set(flight.id, target)
    return target
  }

  function paint() {
    cancelAnimationFrame(frame)
    if (!positions.length) return
    const elapsed = model.paused ? 0 : Math.max(0, performance.now() - sampledAt) * model.speed
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const ships: Point[] = [], visible: Flight[] = [], taken = [...occupied]
    const transform = ctx.getTransform(), width = canvas.width / transform.a, height = canvas.height / transform.d
    for (const flight of model.flights) {
      const a = positions.find(s => s.id === flight.from)!
      const b = positions.find(s => s.id === flight.to)!
      const { angle, start, end } = lane(a, b, 22)
      const hold = regroupMs(flight)
      const fraction = 1 - Math.max(0, flight.remainingMs - elapsed - hold) / (flight.durationMs - hold)
      const d = start + (end - start) * fraction
      const route = { x: a.x + Math.cos(angle) * d, y: a.y + Math.sin(angle) * d }
      const point = route.x < 0 || route.y < 0 || route.x > width || route.y > height ? undefined : flightTarget(route, taken, area)
      const target = targets.get(flight.id)!
      target.point = point
      target.button.style.display = point ? '' : 'none'
      if (!point) continue
      taken.push(point)
      ships.push(point)
      visible.push(flight)
      target.button.style.transform = 'translate(' + (point.x - 22) + 'px,' + (point.y - 22) + 'px)'
      if (Math.hypot(point.x - route.x, point.y - route.y) > 12) {
        ctx.save()
        ctx.strokeStyle = factions[flight.faction].color
        ctx.setLineDash([3, 3])
        ctx.beginPath()
        ctx.moveTo(route.x, route.y)
        ctx.lineTo(point.x, point.y)
        ctx.stroke()
        ctx.restore()
      }
      drawShip(ctx, point.x, point.y, angle, flight.faction, !model.paused)
    }
    const labels: Point[] = []
    for (const [i, flight] of visible.entries()) {
      drawTime(ctx, flight, model.speed, ships[i]!, positions, ships, labels)
    }
    if (!model.paused && model.flights.length) frame = requestAnimationFrame(paint)
  }

  return {
    sync(state: GameState, now: number) {
      model = state
      sampledAt = now
      for (const [id, target] of targets) {
        // A different save may reuse an ID for another destination.
        if (!state.flights.some(f => f.id === id && f.to === target.to)) {
          target.button.remove()
          targets.delete(id)
        }
      }
      for (const flight of state.flights) {
        const { button } = targets.get(flight.id) ?? track(flight)
        button.disabled = !!state.plan
        button.setAttribute('aria-label', (flight.faction === rivalOf(state) ? factions[flight.faction].short + '-Flotte nach ' : 'Flotte nach ') + worlds[flight.to].name
          + ' · ' + travelSeconds(flight.remainingMs, state.speed) + ' s')
      }
      paint()
    },
    position(spots: Spot[], taken: Point[], bounds: Area, map: Context) {
      if (canvas.width !== map.canvas.width) canvas.width = map.canvas.width
      if (canvas.height !== map.canvas.height) canvas.height = map.canvas.height
      ctx.setTransform(map.getTransform())
      occupied = taken
      area = bounds
      positions = spots
      if (model.flights.length) paint()
    },
    hit(x: number, y: number) {
      for (const { point, to } of targets.values()) {
        if (point && insideTarget(point, x, y)) return to
      }
      return undefined
    },
    dispose() {
      cancelAnimationFrame(frame)
      targets.forEach(target => target.button.remove())
    },
  }
}
