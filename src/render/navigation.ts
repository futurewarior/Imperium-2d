import { byArmy, packs } from '../data/addons/registry'
import type { Spot } from './chart'
import type { Side } from '../sim/movement'
import { factions } from '../data/sector'
import { fits, spacing, targetSize, type Area, type Point } from './targets'
import { emblems } from './marks'

type Context = CanvasRenderingContext2D
const aqua = '#71edeb'
const badges = byArmy(id => new Path2D(emblems[id]))

// Route endpoints stay outside both worlds, even after zooming or rotating the phone.
export function lane(a: Spot, b: Spot, inset: number) {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  const start = Math.min(d / 3, a.radius + inset)
  const end = d - Math.min(d / 3, b.radius + inset)
  return { angle, start, end }
}

// A dark casing separates the lit track from both dust and bright stars.
export function strokeRoute(ctx: Context, start: number, end: number, color: string, width: number, dash: number[]) {
  ctx.beginPath()
  ctx.moveTo(start, 0)
  ctx.lineTo(end, 0)
  ctx.lineWidth = width + 3.5
  ctx.strokeStyle = '#020811a8'
  ctx.stroke()
  ctx.lineWidth = width + 1.5
  ctx.strokeStyle = color + '40'
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.setLineDash(dash)
  ctx.stroke()
  ctx.setLineDash([])
}

export function paintLane(ctx: Context, a: Spot, b: Spot, chosen: boolean) {
  const { angle, start, end } = lane(a, b, 12)
  ctx.save()
  ctx.translate(a.x, a.y)
  ctx.rotate(angle)
  strokeRoute(ctx, start, end, chosen ? '#fff1be' : aqua, chosen ? 3 : 2, chosen ? [] : [7, 4])
  ctx.lineWidth = 2
  for (const p of [0.42, 0.58]) {
    const x = start + p * (end - start)
    ctx.beginPath()
    ctx.moveTo(x - 3, -5)
    ctx.lineTo(x + 2, 0)
    ctx.lineTo(x - 3, 5)
    ctx.stroke()
  }
  ctx.restore()
}

export function paintDestination(ctx: Context, spot: Spot, chosen: boolean) {
  const r = spot.radius + (spot.small ? 9 : 12)
  ctx.save()
  ctx.translate(spot.x, spot.y)
  ctx.strokeStyle = ctx.fillStyle = chosen ? '#fff1be' : aqua
  ctx.lineWidth = chosen ? 3 : 2
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0.22, Math.PI / 2 - 0.22)
    ctx.stroke()
    if (i !== 1) {
      ctx.beginPath()
      ctx.moveTo(r - 2, 0)
      ctx.lineTo(r + 5, 5)
      ctx.lineTo(r + 5, -5)
      ctx.fill()
    }
    ctx.rotate(Math.PI / 2)
  }
  ctx.restore()
}

function preferredBadge(spot: Spot) {
  // In the narrow transfer strip the name of Nivis sits just above and
  // left of Moros. Keep the ship count and its hit test on the outer edge.
  if (spot.small && !spot.sideLabel && spot.id === 'moros') {
    return { x: spot.x + spot.radius + 12, y: spot.y }
  }
  return { x: spot.x - Math.max(15, spot.radius * .85), y: spot.y - spot.radius * .94 }
}

export function orbitBadge(spot: Spot, occupied: Point[], area: Area) {
  const preference = preferredBadge(spot)
  const dx = preference.x - spot.x, dy = preference.y - spot.y
  for (const [x, y] of [[dx, dy], [-dx, dy], [0, dy], [dx, 0], [-dx, 0], [dx, -dy], [-dx, -dy], [dx / 2, 0], [-dx / 2, 0]] as const) {
    const pos = { x: spot.x + x, y: spot.y + y }
    if (fits(pos, area) && occupied.every(q => q === spot || spacing(q, pos) >= targetSize)) return pos
  }
  return fits(spot, area) ? spot : undefined
}

export function paintStation(ctx: Context, spot: Spot, ships: number | string, side: Side, { x, y }: Point) {
  ctx.save()
  ctx.translate(x, y)
  if (spot.small) ctx.scale(.8, .8)
  ctx.font = 'bold 12px Arial, sans-serif'
  const w = 26 + ctx.measureText(String(ships)).width
  ctx.fillStyle = packs[side].art === 'chaos' ? '#270f18' : '#151920'
  ctx.strokeStyle = factions[side].color
  ctx.lineWidth = 1.25
  ctx.beginPath()
  ctx.roundRect(-w / 2, -10, w, 20, [6, 1, 6, 1])
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#fff5dc'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(ships), 20 - w / 2, .5)
  ctx.fillStyle = factions[side].color
  ctx.translate(2 - w / 2, -8)
  ctx.scale(16 / 24, 16 / 24)
  ctx.fill(badges[side], 'evenodd')
  ctx.restore()
}
