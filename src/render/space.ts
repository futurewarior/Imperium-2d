import { clamp, fractal, generator, surface } from './texture'

function nebula(): HTMLCanvasElement {
  const ctx = surface(800, 540)
  const pixels = ctx.createImageData(800, 540)
  const random = generator(527)
  let i = 0
  for (let y = 0; y < 540; y++) {
    for (let x = 0; x < 800; x++) {
      const u = x / 800
      const v = y / 540
      const a = u * 5 + 13
      const b = v * 3.4
      const drift = fractal(a, b)
      const band = (v + u * 0.68 - 0.88) * 3.6 + drift * 0.65
      const dust = fractal(a + drift, b + drift * 0.6, 6)
      const wisps = fractal(a * 2 - dust, b * 3 + drift, 5)
      const density = Math.max(0, 0.6 + dust + 0.35 * wisps)
      const fog = density * density / (1 + band * band * 3)
      const filament = Math.max(0, 1 - Math.abs(dust + band + wisps * 0.27) * 3)
      const light = fog * 0.82 + filament * density * 0.28 + drift * 0.25
      const warm = clamp((u - v * 0.32 - 0.42 + drift * 0.12) * 2.7)
      const grain = random() * 3
      pixels.data[i++] = 5 + grain + light * (14 + warm * 62)
      pixels.data[i++] = 10 + grain + light * (43 - warm * 14)
      pixels.data[i++] = 19 + grain + light * (65 - warm * 52)
      pixels.data[i++] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return ctx.canvas
}

function stars(ctx: CanvasRenderingContext2D): void {
  const { width, height } = ctx.canvas
  const random = generator(897)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < width * height / 275; i++) {
    const x = width * random()
    const y = height * random()
    const power = random() ** 7
    const rgb = random() < 0.24 ? '255,203,153' : '175,218,255'
    if (power > 0.86) {
      const radius = 3 + power ** 18 * 11
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
      glow.addColorStop(0, 'rgba(' + rgb + ',0.54)')
      glow.addColorStop(0.24, 'rgba(' + rgb + ',0.13)')
      glow.addColorStop(1, 'rgba(' + rgb + ',0)')
      ctx.fillStyle = glow
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
      if (radius > 9) {
        ctx.fillStyle = 'rgba(' + rgb + ',0.25)'
        ctx.fillRect(x - 5, y, 10, 0.6)
        ctx.fillRect(x, y - 5, 0.6, 10)
      }
    }
    ctx.fillStyle = 'rgba(' + rgb + ',' + (0.12 + power * 0.85 + random() * 0.27) + ')'
    const size = 0.65 + power * 1.02
    ctx.fillRect(x - size / 2, y - size / 2, size, size)
  }
}

let sky: HTMLCanvasElement | undefined

export function drawSpace(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  if (!sky) {
    const backdrop = surface(1440, 972)
    backdrop.drawImage(nebula(), 0, 0, 1440, 972)
    stars(backdrop)
    sky = backdrop.canvas
  }
  const scale = Math.max(width / sky.width, height / sky.height)
  const w = sky.width * scale
  const h = sky.height * scale
  ctx.drawImage(sky, (width - w) / 2, (height - h) / 2, w, h)
}
