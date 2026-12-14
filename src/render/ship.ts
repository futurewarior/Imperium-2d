import { fleets } from '../assets/sprites/fleets'
import { factions } from '../data/sector'
import type { Side } from '../sim/orbit'
import { surface } from './texture'

type Context = CanvasRenderingContext2D

async function decode(side: Side, view: 'map' | 'orbit') {
  const image = new Image()
  image.setAttribute('src', fleets[side][view])
  try {
    await image.decode()
  } catch (cause) {
    throw new Error('Schiffsgrafik nicht lesbar: ' + side + ' / ' + view, { cause })
  }
  return image
}

async function loadFleet(side: Side) {
  const [map, orbit] = await Promise.all([decode(side, 'map'), decode(side, 'orbit')])
  return { map, orbit }
}

// All four data URLs are decoded once, before the first frame or a restored battle.
const [imperium, chaos] = await Promise.all([loadFleet('imperium'), loadFleet('chaos')])
const art = { imperium, chaos }
const still = new Map<Side, HTMLCanvasElement>()
const moving = new Map<Side, HTMLCanvasElement>()

// Cache at most four small sprites. The same pivot serves the hull, trail and hit target.
function shipSprite(side: Side, underway: boolean): HTMLCanvasElement {
  const cache = underway ? moving : still
  const cached = cache.get(side)
  if (cached) return cached

  const ctx = surface(192, 120)
  const hull = art[side].map
  // Build a narrow faction rim from the rendered alpha, so it follows every fin.
  for (const [x, y] of [[-2, 0], [2, 0], [0, -2], [0, 2]] as const) {
    ctx.drawImage(hull, x, y)
  }
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = factions[side].color
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.shadowColor = '#020612'
  ctx.shadowBlur = 9
  ctx.drawImage(hull, 0, 0)
  ctx.shadowBlur = 0

  if (underway) {
    ctx.globalCompositeOperation = 'destination-over'
    ctx.scale(3, 3)
    ctx.translate(40, 20)
    const jet = ctx.createLinearGradient(-38, 0, -12, 0)
    jet.addColorStop(0, fleets[side].engine + '00')
    jet.addColorStop(.7, fleets[side].engine)
    jet.addColorStop(1, '#fff')
    ctx.fillStyle = jet
    for (const y of [-3, 3]) {
      ctx.beginPath()
      ctx.moveTo(-38, y)
      ctx.lineTo(-11, y - 2)
      ctx.lineTo(-11, y + 2)
      ctx.fill()
    }
  }
  cache.set(side, ctx.canvas)
  return ctx.canvas
}

export function drawShip(ctx: Context, x: number, y: number, angle: number, side: Side, underway: boolean): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.drawImage(shipSprite(side, underway), -40, -20, 64, 40)
  ctx.restore()
}

export function drawOrbitShip(
  ctx: Context, side: Side, x: number, y: number, width: number, faceLeft = false,
): void {
  ctx.save()
  ctx.translate(x, y)
  if (faceLeft) ctx.scale(-1, 1)
  ctx.imageSmoothingQuality = 'high'
  ctx.shadowColor = '#020611'
  ctx.shadowBlur = width * .032
  ctx.shadowOffsetY = width * .02
  ctx.drawImage(art[side].orbit, -width / 2, -width / 4, width, width / 2)
  ctx.restore()
}
