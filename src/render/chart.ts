import type { Defenses } from '../data/defenses'
import type { Choice } from '../data/charters'
import { seals } from './marks'
import { factions, worlds, type Faction, type PlanetId } from '../data/sector'
import type { Side } from '../sim/orbit'
import { drawPlanet, drawSpace } from './celestial'
import { paintLabel } from './labels'
import { lane, strokeRoute } from './navigation'
import { drawOrbitShip } from './ship'

type Context = CanvasRenderingContext2D
export interface Spot {
  id: PlanetId
  x: number
  y: number
  radius: number
  small: boolean
  sideLabel: boolean
}

const tau = 2 * Math.PI
const crown = new Path2D('M-7 -4L-3 0L0 -6L3 0L7 -4L5 3H-5ZM-5 4H5V5H-5Z')
function arc(ctx: Context, r: number, start = 0, end = tau): void {
  ctx.beginPath()
  ctx.arc(0, 0, r, start, end)
  ctx.stroke()
}

function diamond(ctx: Context, x: number, y: number, size: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.PI / 4)
  ctx.fillRect(-size / 2, -size / 2, size, size)
  ctx.strokeRect(-size / 2, -size / 2, size, size)
  ctx.restore()
}

export function paintRoute(ctx: Context, a: Spot, b: Spot, highlight: boolean, muted: boolean): void {
  const { angle, start, end } = lane(a, b, 8)
  ctx.save()
  ctx.translate(a.x, a.y)
  ctx.rotate(angle)
  if (muted) ctx.globalAlpha = .45
  const color = highlight ? '#ffda8b' : '#a9d2ec'
  strokeRoute(ctx, start, end, color, highlight ? 1.85 : 1.45, highlight ? [11, 4] : [5, 6])
  if (end - start > 42) {
    ctx.fillStyle = '#07121e'
    ctx.lineWidth = 1.3
    diamond(ctx, (start + end) / 2, 0, highlight ? 8 : 5.5)
    if (highlight) {
      ctx.fillStyle = color
      diamond(ctx, (start + end) / 2, 0, 1.8)
    }
  }
  ctx.restore()
}

function orbit(ctx: Context, radius: number, color: string, selected: boolean, goal: boolean): void {
  const r = radius + (selected ? 10 : 7)
  ctx.strokeStyle = '#060b15cd'
  ctx.lineWidth = 3
  arc(ctx, r)
  ctx.strokeStyle = color + (selected || goal ? 'ee' : '8c')
  ctx.lineWidth = 1.1
  arc(ctx, r)
  if (radius >= 16) {
    ctx.lineWidth = 2
    ctx.strokeStyle = color
    for (let k = 0; k < 4; k++) {
      arc(ctx, r, .61, .96)
      ctx.rotate(Math.PI / 2)
    }
  }
  if (selected || goal) {
    ctx.strokeStyle = color
    ctx.fillStyle = selected ? color : '#110f12'
    for (let k = 0; k < 4; k++) {
      ctx.lineWidth = selected ? 2 : 1.25
      arc(ctx, r + 4, -0.37, 0.37)
      ctx.lineWidth = 1
      diamond(ctx, r + 4, 0, selected ? 5 : 3.5)
      ctx.rotate(Math.PI / 2)
    }
  }
}

const charterMarks = { industry: new Path2D(seals.industry), tithe: new Path2D(seals.tithe) }

export function paintCharter(ctx: Context, spot: Spot, choice: Choice) {
  const size = Math.min(12, Math.max(8, spot.radius * .42))
  const offset = (spot.radius + 3) * .75
  ctx.save()
  ctx.translate(spot.x - offset, spot.y + offset)
  ctx.strokeStyle = choice === 'industry' ? '#ffd07d' : '#93f2cc'
  ctx.lineWidth = 1.4
  ctx.fillStyle = '#09121d'
  ctx.beginPath()
  ctx.arc(0, 0, size, 0, tau)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = ctx.strokeStyle
  ctx.scale(size / 16, size / 16)
  ctx.translate(-12, -12)
  ctx.fill(charterMarks[choice], 'evenodd')
  ctx.restore()
}

function capitalMark(ctx: Context, radius: number, color: string, small: boolean) {
  ctx.save()
  ctx.translate(Math.max(17, radius * .9), -radius * .94)
  if (small) ctx.scale(.8, .8)
  ctx.fillStyle = '#090f19'
  ctx.strokeStyle = color
  ctx.beginPath()
  ctx.arc(0, 0, 10, 0, tau)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = color
  ctx.fill(crown)
  ctx.restore()
}

export function paintWorld(ctx: Context, spot: Spot, owner: Faction, selected: boolean, compact: boolean, tiny: boolean, highlighted: boolean, goal: boolean, sites?: Defenses): void {
  const { id, radius, x, y, small } = spot
  const world = worlds[id]
  const faction = factions[owner]
  const color = faction.color
  ctx.save()
  ctx.translate(x, y)
  if (selected || world.capital) {
    const halo = ctx.createRadialGradient(0, 0, radius, 0, 0, radius + 34)
    halo.addColorStop(0, color + (selected ? '60' : '41'))
    halo.addColorStop(.38, color + (selected ? '29' : '18'))
    halo.addColorStop(1, color + '00')
    ctx.fillStyle = halo
    ctx.fillRect(-radius - 34, -radius - 34, 2 * radius + 68, 2 * radius + 68)
  }
  orbit(ctx, radius, color, selected, goal)
  drawPlanet(ctx, id, 0, 0, radius)
  // Inner arcs on the left show orbital (upper) and ground (lower) levels.
  if (sites) for (const layer of ['orbit', 'ground'] as const) {
    const tier = sites[layer]?.tier ?? 0
    for (let i = 0; i < tier; i++) {
      const t = Math.PI + (layer === 'orbit' ? 1 : -1) * (.28 + i * .29)
      ctx.lineWidth = 4
      ctx.strokeStyle = '#070e18'
      arc(ctx, radius + 2, t - .13, t + .13)
      ctx.lineWidth = 2.5
      ctx.strokeStyle = layer === 'orbit' ? '#bde7ff' : '#f7be79'
      arc(ctx, radius + 2, t - .094, t + .094)
    }
  }
  if (highlighted) {
    ctx.save()
    ctx.strokeStyle = '#ffe4a0'
    ctx.fillStyle = '#ffe4a0'
    ctx.lineWidth = 3
    for (let n = 0; n < 4; n++) {
      arc(ctx, radius + 24, -.35, .35)
      ctx.beginPath()
      ctx.moveTo(radius + 16, 0)
      ctx.lineTo(radius + 31, -7)
      ctx.lineTo(radius + 28, 0)
      ctx.lineTo(radius + 31, 7)
      ctx.fill()
      ctx.lineWidth = 1
      arc(ctx, radius + 28, .14, .43)
      arc(ctx, radius + 28, -.43, -.14)
      ctx.lineWidth = 3
      ctx.rotate(Math.PI / 2)
    }
    ctx.restore()
  }
  if (world.capital) capitalMark(ctx, radius, color, small)
  ctx.restore()

  const labelX = spot.sideLabel ? x + 51 : x
  const labelY = spot.sideLabel ? y + 9 : y + radius + (highlighted ? 45 : small ? 17 : tiny ? 23 : compact ? 28 : 33)
  paintLabel(ctx, labelX, labelY, id, owner, selected, small ? 'strip' : tiny ? 'tiny' : compact ? 'compact' : 'full')
}

export function portrait(canvas: HTMLCanvasElement, id: PlanetId, small = false, owner?: Faction, fleet?: Side): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Planetenansicht benötigt Canvas 2D')
  const { width, height } = canvas
  ctx.clearRect(0, 0, width, height)
  const cx = fleet ? width * (small ? .39 : .305) : width / 2
  const cy = small && fleet ? height * .42 : height / 2
  if (!small) {
    drawSpace(ctx, width, height)
    ctx.save()
    ctx.translate(cx, cy)
    ctx.strokeStyle = owner ? factions[owner].color + '61' : '#bad3e061'
    ctx.lineWidth = 1.6
    arc(ctx, height * 0.45)
    for (let n = 0; n < 72; n++) {
      const len = n % 6 === 0 ? 13 : 5
      ctx.beginPath()
      ctx.moveTo(height * 0.46, 0)
      ctx.lineTo(height * 0.46 + len, 0)
      ctx.stroke()
      ctx.rotate(tau / 72)
    }
    ctx.restore()
  }
  const radius = height * (small ? (fleet ? .37 : .435) : .36)
  // Leave room on both sides for the rings, including in the small route previews.
  const fit = id === 'helion' ? Math.min(radius, cx / 1.8) : radius
  drawPlanet(ctx, id, cx, cy, fit)
  if (fleet) {
    drawOrbitShip(ctx, fleet, width * (small ? .61 : .67), height * (small ? .67 : .57), width * (small ? .77 : .58))
  }
}
