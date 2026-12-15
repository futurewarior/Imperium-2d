import type { GroundSprite } from '../assets/sprites/ground'
import { factions } from '../data/sector'
import type { Side } from '../sim/orbit'
import type { GroundForce } from './groundForces'
import { sprites } from './sprites'
import { fractal, surface } from './texture'

type Context = CanvasRenderingContext2D

export function groundIcon(side: Side, product: GroundSprite) {
  const image = sprites[side][product]
  const ctx = surface(image.naturalWidth, image.naturalHeight)
  ctx.canvas.setAttribute('aria-hidden', 'true')
  ctx.drawImage(image, 0, 0)
  return ctx.canvas
}

// A distant, backlit ridge and a darker foreground tie both portraits to the landing site.
export function horizon(ctx: Context, color: string) {
  const { width, height } = ctx.canvas
  const haze = ctx.createLinearGradient(0, 0, 0, height)
  haze.addColorStop(0, color + '00')
  haze.addColorStop(.64, color + '62')
  haze.addColorStop(1, '#101925')
  ctx.fillStyle = haze
  ctx.fillRect(0, 0, width, height)
  for (const [layer, ink] of ['#141c2c9c', '#0a101ee6'].entries()) {
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let x = 0; x <= width; x += 2) {
      const relief = fractal(x / 82, 16 + layer) * .19
      ctx.lineTo(x, height * (.72 + layer * .13 + relief))
    }
    ctx.lineTo(width, height)
    ctx.fill()
  }
}

function drawForce(ctx: Context, force: GroundForce, mirror = false) {
  const { side, troops, garrison } = force
  const { height } = ctx.canvas
  const pair = garrison && troops > 0
  ctx.save()
  ctx.translate(ctx.canvas.width / 2, height)
  if (mirror) ctx.scale(-1, 1)
  ctx.imageSmoothingQuality = 'high'
  ctx.shadowColor = '#020612'
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 4
  // One representative per type. The adjacent text carries the exact count.
  function draw(view: GroundSprite | 'walker' | 'elite', x: number, bottom: number, size: number) {
    const image = sprites[side][view]
    const h = size * height
    const w = h * image.naturalWidth / image.naturalHeight
    ctx.drawImage(image, x * height - w / 2, -bottom * height - h, w, h)
  }
  if (garrison) draw('garrison', pair ? -.36 : 0, pair ? .14 : .02, pair ? .85 : .96)
  if (troops > 0) draw(force.model ?? 'troop', pair ? .33 : 0, -.01, 1)
  ctx.restore()
}

// Reuse the same transparent group on the panorama and in compact landscape mode.
export function battlePortrait(force: GroundForce | null, mirror = false) {
  if (!force) return null
  const ctx = surface(force.garrison && force.troops ? 452 : 308, 242)
  drawForce(ctx, force, mirror)
  return ctx.canvas
}

export function groundPortrait(canvas: HTMLCanvasElement, force: GroundForce) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Die Bodenansicht benötigt Canvas 2D.')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  horizon(ctx, factions[force.side].color)
  drawForce(ctx, force)
}
