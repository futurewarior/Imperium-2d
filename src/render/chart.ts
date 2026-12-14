import { factions, target, worlds, type Faction, type PlanetId } from '../data/sector'
import { drawPlanet, drawSpace } from './celestial'
import { emblems } from './marks'

type Context = CanvasRenderingContext2D
export interface Spot {
  id: PlanetId
  x: number
  y: number
  radius: number
}

const tau = 2 * Math.PI
const seals = {
  imperium: new Path2D(emblems.imperium),
  neutral: new Path2D(emblems.neutral),
  chaos: new Path2D(emblems.chaos),
}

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

export function paintRoute(ctx: Context, a: Spot, b: Spot, highlight: boolean): void {
  const d = Math.hypot(a.x - b.x, a.y - b.y)
  const start = a.radius + 9
  const end = d - b.radius - 9
  if (end <= start) return
  ctx.save()
  ctx.translate(a.x, a.y)
  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x))
  ctx.beginPath()
  ctx.moveTo(start, 0)
  ctx.lineTo(end, 0)
  ctx.strokeStyle = highlight ? '#f4c57838' : '#9dd7ff29'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.lineWidth = 1.4
  ctx.strokeStyle = highlight ? '#f7d390' : '#9fc3dcbe'
  ctx.setLineDash([6, 6])
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = '#0a1422'
  if (end - start > 42) diamond(ctx, (start + end) / 2, 0, highlight ? 7 : 5)
  ctx.restore()
}

function orbit(ctx: Context, radius: number, color: string, selected: boolean, goal: boolean): void {
  const r = radius + (selected ? 10 : 7)
  ctx.strokeStyle = color + (selected || goal ? 'ce' : '67')
  ctx.lineWidth = 1
  arc(ctx, r)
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

export function paintWorld(ctx: Context, spot: Spot, owner: Faction, selected: boolean, compact: boolean, tiny: boolean): void {
  const { id, radius, x, y } = spot
  const world = worlds[id]
  const faction = factions[owner]
  const color = faction.color
  ctx.save()
  ctx.translate(x, y)
  if (selected) {
    const halo = ctx.createRadialGradient(0, 0, radius, 0, 0, radius + 34)
    halo.addColorStop(0, color + '42')
    halo.addColorStop(1, color + '00')
    ctx.fillStyle = halo
    ctx.fillRect(-radius - 34, -radius - 34, 2 * radius + 68, 2 * radius + 68)
  }
  orbit(ctx, radius, color, selected, id === target)
  drawPlanet(ctx, world.kind, 0, 0, radius)
  ctx.restore()

  ctx.save()
  ctx.translate(x, y + radius + (tiny ? 26 : compact ? 31 : 37))
  const width = compact ? 66 : 91
  const backing = ctx.createRadialGradient(0, 0, 4, 0, 0, width)
  backing.addColorStop(0, '#050911fc')
  backing.addColorStop(0.55, '#050911de')
  backing.addColorStop(1, '#05091100')
  ctx.save()
  ctx.scale(1, 0.42)
  ctx.fillStyle = backing
  ctx.fillRect(-width, -width, width * 2, width * 2)
  ctx.restore()
  ctx.shadowColor = '#02050a'
  ctx.shadowBlur = 4
  ctx.fillStyle = selected ? color : '#fff3da'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.font = (tiny ? 13 : compact ? 15 : 19) + 'px Georgia, "Times New Roman", serif'
  ctx.letterSpacing = compact ? '1px' : '1.8px'
  ctx.fillText(world.name.toUpperCase(), 0, 0)
  if (!tiny) {
    ctx.font = '600 ' + (compact ? 9 : 10) + 'px Arial, sans-serif'
    ctx.letterSpacing = '1px'
    const title = faction.short.toUpperCase()
    const size = compact ? 13 : 16
    const textWidth = ctx.measureText(title).width
    ctx.fillStyle = color
    ctx.translate(0, compact ? 16 : 20)
    ctx.fillText(title, (size + 5) / 2, 1)
    ctx.translate(-(textWidth + size + 5) / 2, -size / 2)
    ctx.scale(size / 24, size / 24)
  } else {
    ctx.fillStyle = color
    ctx.translate(-ctx.measureText(world.name.toUpperCase()).width / 2 - 18, -7)
    ctx.scale(14 / 24, 14 / 24)
  }
  ctx.fill(seals[owner], 'evenodd')
  ctx.restore()
}

export function portrait(canvas: HTMLCanvasElement, id: PlanetId, small = false, owner?: Faction): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Planetenansicht benötigt Canvas 2D')
  const { width, height } = canvas
  ctx.clearRect(0, 0, width, height)
  const { kind } = worlds[id]
  if (!small) {
    drawSpace(ctx, width, height)
    ctx.save()
    ctx.translate(width / 2, height / 2)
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
  drawPlanet(ctx, kind, width / 2, height / 2, height * (small ? 0.435 : 0.376))
}
