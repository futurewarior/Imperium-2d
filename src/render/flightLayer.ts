import { factions, worlds, type PlanetId } from '../data/sector'
import { travelSeconds } from '../sim/clock'
import type { Flight } from '../sim/movement'
import type { GameState } from '../sim/state'
import type { Spot } from './chart'
import { lane } from './navigation'

type Context = CanvasRenderingContext2D
interface Point { x: number; y: number }

const hull = new Path2D('M16 0L3 -5L-6 -5L-10 -10L-12 -10L-10 -2L-8 0L-10 2L-12 10L-10 10L-6 5L3 5Z')
const deck = new Path2D('M12 0L-1 -3L-9 0L-1 3Z')
const raider = new Path2D('M15 0L-2 -4L7 -13L-12 -7L-8 0L-12 7L7 13L-2 4Z')

function drawShip(ctx: Context, point: Point, angle: number, moving: boolean, flight: Flight) {
  const enemy = flight.faction === 'chaos'
  const shape = enemy ? raider : hull
  ctx.save()
  ctx.translate(point.x, point.y)
  ctx.rotate(angle)
  ctx.fillStyle = enemy ? '#ff866e' : '#ffe0a3'
  ctx.lineWidth = 1.6
  ctx.strokeStyle = '#121821'
  ctx.shadowColor = factions[flight.faction].color
  ctx.shadowBlur = 8
  ctx.fill(shape)
  ctx.stroke(shape)
  ctx.shadowBlur = 0
  ctx.fillStyle = enemy ? '#971a1a' : '#845d39'
  ctx.fill(deck)
  ctx.fillStyle = '#fffbea'
  ctx.fillRect(-6, -1, 10, 2)
  if (moving) {
    const jet = ctx.createLinearGradient(-34, 0, -8, 0)
    jet.addColorStop(0, '#69deff00')
    jet.addColorStop(.8, enemy ? '#ff694b' : '#81eaff')
    jet.addColorStop(1, '#ffffff')
    ctx.fillStyle = jet
    for (const y of [-3, 3]) ctx.fillRect(-34, y - 1.2, 25, 2.4)
  }
  ctx.restore()
}

function drawTime(ctx: Context, text: string, point: Point, spots: Spot[], ships: Point[], labels: Point[]) {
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
  ctx.strokeStyle = '#80d4ea'
  ctx.beginPath()
  ctx.roundRect(-19, -10, 38, 20, 4)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#d7f6ff'
  ctx.font = 'bold 12px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 0, .5)
  ctx.restore()
}

// This transparent canvas interpolates visuals only. The dispatcher alone decides arrivals.
export function flightLayer(canvas: HTMLCanvasElement, initial: GameState, select: (id: PlanetId) => void) {
  const context = canvas.getContext('2d')
  if (!context || !canvas.parentElement) throw new Error('Flottenanzeige benötigt Canvas 2D')
  const ctx = context
  const parent = canvas.parentElement
  const targets = new Map<number, { button: HTMLButtonElement, point: Point, to: PlanetId }>()
  let model = initial
  let sampledAt = 0
  let positions: Spot[] = []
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
    const ships: Point[] = []
    for (const flight of model.flights) {
      const a = positions.find(s => s.id === flight.from)!
      const b = positions.find(s => s.id === flight.to)!
      const { angle, start, end } = lane(a, b, 22)
      const fraction = 1 - Math.max(0, flight.remainingMs - elapsed) / flight.durationMs
      const d = start + (end - start) * fraction
      const point = { x: a.x + Math.cos(angle) * d, y: a.y + Math.sin(angle) * d }
      // Separate overlapping touch targets across the route, without changing travel time.
      const axis = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? 'y' : 'x'
      const center = (a[axis] + b[axis]) / 2
      const extent = axis === 'x' ? canvas.clientWidth : canvas.clientHeight
      const side = center > extent / 2 ? -1 : 1
      let collision: Point | undefined
      while ((collision = ships.find(s => Math.abs(s.x - point.x) < 44 && Math.abs(s.y - point.y) < 44))) {
        point[axis] = collision[axis] + side * 46
      }
      ships.push(point)
      const target = targets.get(flight.id)!
      target.point = point
      // Keep the 44 px hit box on whole CSS pixels. The sprite retains sub-pixel motion.
      target.button.style.transform = 'translate(' + Math.round(point.x - 22) + 'px,' + Math.round(point.y - 22) + 'px)'
      drawShip(ctx, point, angle, !model.paused, flight)
    }
    const labels: Point[] = []
    for (const [i, flight] of model.flights.entries()) {
      const prefix = flight.faction === 'chaos' ? 'C ' : ''
      drawTime(ctx, prefix + travelSeconds(flight.remainingMs, model.speed) + ' s', ships[i]!, positions, ships, labels)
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
        button.setAttribute('aria-label', (flight.faction === 'chaos' ? 'Chaos-Flotte nach ' : 'Flotte nach ') + worlds[flight.to].name
          + ' · ' + travelSeconds(flight.remainingMs, state.speed) + ' s')
      }
      paint()
    },
    position(spots: Spot[], dpr: number, width: number, height: number) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      positions = spots
      if (model.flights.length) paint()
    },
    hit(x: number, y: number) {
      for (const { point, to } of targets.values()) {
        if (Math.abs(x - point.x) <= 22 && Math.abs(y - point.y) <= 22) return to
      }
      return undefined
    },
    dispose() {
      cancelAnimationFrame(frame)
      targets.forEach(target => target.button.remove())
    },
  }
}
