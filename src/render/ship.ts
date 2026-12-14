import { fleets } from '../assets/sprites/fleets'
import { factions } from '../data/sector'
import type { Side } from '../sim/orbit'
import { surface } from './texture'

const still = new Map<Side, HTMLCanvasElement>()
const moving = new Map<Side, HTMLCanvasElement>()

// Cache at most four small sprites. The same pivot serves the hull, trail and hit target.
function shipSprite(side: Side, underway: boolean): HTMLCanvasElement {
  const cache = underway ? moving : still
  const cached = cache.get(side)
  if (cached) return cached

  const ctx = surface(64 * 3, 40 * 3)
  ctx.scale(3, 3)
  ctx.translate(40, 20)
  const art = fleets[side]
  const color = factions[side].color
  const hull = new Path2D(art.hull)
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#040814'
  ctx.lineWidth = 3
  ctx.shadowColor = color
  ctx.shadowBlur = 12
  ctx.stroke(hull)
  ctx.shadowBlur = 0

  if (underway) {
    const jet = ctx.createLinearGradient(-38, 0, -10, 0)
    jet.addColorStop(0, art.engine + '00')
    jet.addColorStop(.7, art.engine)
    jet.addColorStop(1, '#fff')
    ctx.fillStyle = jet
    for (const y of [-3, 3]) {
      ctx.beginPath()
      ctx.moveTo(-38, y)
      ctx.lineTo(-10, y - 2)
      ctx.lineTo(-10, y + 2)
      ctx.fill()
    }
  }

  const bevel = ctx.createLinearGradient(0, -11, 0, 11)
  bevel.addColorStop(0, color)
  bevel.addColorStop(.42, '#fff7df')
  bevel.addColorStop(.54, color)
  bevel.addColorStop(1, art.metal)
  ctx.fillStyle = bevel
  ctx.fill(hull)
  ctx.lineWidth = 1
  ctx.strokeStyle = color
  ctx.stroke(hull)
  ctx.fillStyle = art.metal
  ctx.fill(new Path2D(art.panels))
  ctx.fillStyle = '#ffffed'
  ctx.fill(new Path2D(art.trim))
  cache.set(side, ctx.canvas)
  return ctx.canvas
}

export function drawShip(
  ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, side: Side, underway: boolean,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.drawImage(shipSprite(side, underway), -40, -20, 64, 40)
  ctx.restore()
}
