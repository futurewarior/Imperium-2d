import type { PlanetId } from '../data/sector'
import type { Theatre } from '../data/classes'
import { drawPlanet, drawSpace } from './celestial'
import { fractal, generator, surface } from './texture'

type Pen = CanvasRenderingContext2D

function orbit(ctx: Pen, w: number, h: number, id: PlanetId) {
  drawSpace(ctx, w, h)
  const r = Math.min(w * .23, h * .38)
  const x = w * .5, y = h * .48
  const halo = ctx.createRadialGradient(x, y, r * .8, x, y, r * 2)
  halo.addColorStop(0, '#6daddb88')
  halo.addColorStop(1, '#5c74b000')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#c9e8ff48'
  ctx.lineWidth = 1
  for (const scale of [1.32, 1.37, 1.96]) {
    ctx.beginPath()
    ctx.ellipse(x, y, r * scale * 1.5, r * scale, -.61, 0, Math.PI * 2)
    ctx.stroke()
  }
  drawPlanet(ctx, id, x, y, r)
  ctx.fillStyle = '#06132782'
  ctx.fillRect(0, 0, w, h)
}

function surfaceView(ctx: Pen, w: number, h: number, id: PlanetId) {
  const rand = generator(816 + id.charCodeAt(1))
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  const dawn = id === 'nivis' ? '#85b3c5' : id === 'moros' ? '#d293bd' : '#f7ac69'
  sky.addColorStop(0, '#0f1829')
  sky.addColorStop(.28, dawn)
  sky.addColorStop(.4, '#633446')
  sky.addColorStop(1, '#0b1321')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  const sun = ctx.createRadialGradient(w / 2, h * .22, 0, w / 2, h * .22, h * .25)
  sun.addColorStop(.18, '#fff3d3')
  sun.addColorStop(.19, '#ffc080dd')
  sun.addColorStop(1, '#ffb56600')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, w, h)
  // Receding ridges, distant city spires and a vanishing point behind the front.
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = ['#463042aa', '#382a3f', '#1d1b2b'][layer]!
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let x = 0; x <= w + 3; x += 3) {
      const relief = fractal(x / 88, id.charCodeAt(0) + layer * 7) * .1
      ctx.lineTo(x, h * (.245 + layer * .065 + relief - .18 * Math.abs(x / w - .5)))
    }
    ctx.lineTo(w, h)
    ctx.fill()
    if (layer === 1) {
      for (let i = 0; i < 80; i++) {
        const x = rand() * w
        const top = h * (.31 - rand() * .11)
        const size = 2 + rand() * w / 55
        ctx.fillStyle = '#2c2133'
        ctx.fillRect(x, top, size, h * .19)
        ctx.fillRect(x + size * .4, top - size * 2, 1, size * 2)
        ctx.fillStyle = '#f399668c'
        ctx.fillRect(x + size * .4, top + 4, 1.5, 3)
      }
    }
  }
  const floor = ctx.createLinearGradient(0, h * .36, 0, h)
  floor.addColorStop(0, '#56384200')
  floor.addColorStop(.26, '#4b3540')
  floor.addColorStop(1, '#151c28')
  ctx.fillStyle = floor
  ctx.fillRect(0, h * .36, w, h)
  ctx.strokeStyle = '#d1ae9040'
  ctx.beginPath()
  for (let i = -10; i <= 10; i++) {
    ctx.moveTo(w * (.5 + i * .04), h * .42)
    ctx.lineTo(w * (.5 + i * .19), h)
  }
  for (let i = 0; i < 11; i++) {
    const y = h * (.42 + i * i * .006)
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
  }
  ctx.stroke()
  for (let i = 0; i < 480; i++) {
    ctx.fillStyle = i % 4 ? '#0c111b55' : '#ffba693e'
    ctx.fillRect(rand() * w, (.38 + rand() * .62) * h, 1 + rand() * 5, 1)
  }
}

export function arenaBackdrop(kind: Theatre, id: PlanetId, width: number, height: number, scale: number) {
  const ctx = surface(Math.round(width * scale), Math.round(height * scale), false)
  ctx.scale(scale, scale)
  if (kind === 'orbit') orbit(ctx, width, height, id)
  else surfaceView(ctx, width, height, id)
  const shade = ctx.createLinearGradient(0, 0, width, 0)
  shade.addColorStop(0, '#071421ce')
  shade.addColorStop(.5, '#0b122225')
  shade.addColorStop(1, '#260d17c9')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#deeaf532'
  for (let y = 8; y < height; y += 14) {
    ctx.fillRect(0, y, 4, 1)
    ctx.fillRect(width - 4, y, 4, 1)
  }
  return ctx.canvas
}
