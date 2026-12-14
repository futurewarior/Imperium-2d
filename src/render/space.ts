import { clamp, fractal, generator, surface } from './texture'

// Bake the far haze, turbulent gas and foreground dust together once.
// The long axis runs from cold blue to ember red in both orientations.
function nebula(): HTMLCanvasElement {
  const width = 800, height = 540
  const ctx = surface(width, height)
  const pixels = ctx.createImageData(width, height)
  const random = generator(527)
  let i = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width
      const v = y / height
      const a = u * 5 + 13
      const b = v * 3.4
      const drift = fractal(a, b, 4)
      const gas = fractal(a + drift * .74, b + drift * .55, 6)
      const dust = fractal(2 * a - gas, 3 * b + drift, 6)
      const axis = (v + .69 * u - .87) * 3.7 + .48 * drift
      const fold = axis + gas * .55 + dust * .21
      const haze = (.64 + .48 * drift) / (1 + axis * axis * 2)
      const knots = Math.max(0, .73 + gas + .32 * dust)
      const veil = 1 - .96 * clamp(1 - Math.abs(fold) * 4)
      const bank = knots * knots * veil / (1 + axis * axis * 2.8)
      const edge = clamp(1 - Math.abs(Math.abs(fold) - .29) * 8) * knots
      const tendrils = clamp(1 - Math.abs(gas + .6 * dust + axis * .5) * 12)
      const light = (.87 * bank + .42 * edge) * (1 + tendrils * .52) / (1 + .27 * bank)
      const warm = clamp((u - .5) * 3.8 - v * .45 + .73 + drift * .32)
      const core = light * light
      const grain = random() * 3
      pixels.data[i++] = 3 + grain + haze * 15 + light * (16 + 97 * warm) + core * 15
      pixels.data[i++] = 6 + grain + haze * 14 + light * (74 - 49 * warm) + core * 28
      pixels.data[i++] = 14 + grain + haze * 35 + light * (100 - 84 * warm) + core * 12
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
  for (let i = 0; i < width * height / 175; i++) {
    const x = width * random()
    const y = height * random()
    const power = random() ** 9
    const rgb = random() < .28 ? '255,202,147' : '176,217,255'
    if (power > .91) {
      const radius = 4 + power ** 24 * 16
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
      glow.addColorStop(0, 'rgba(' + rgb + ',0.65)')
      glow.addColorStop(.15, 'rgba(' + rgb + ',0.22)')
      glow.addColorStop(.38, 'rgba(' + rgb + ',0.05)')
      glow.addColorStop(1, 'rgba(' + rgb + ',0)')
      ctx.fillStyle = glow
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
      if (radius > 13) {
        ctx.fillStyle = 'rgba(' + rgb + ',0.44)'
        ctx.fillRect(x - 9, y - .4, 18, .8)
        ctx.fillRect(x - .4, y - 6, .8, 12)
      }
    }
    ctx.fillStyle = 'rgba(' + rgb + ',' + (.12 + power * .85 + random() * .28) + ')'
    const size = .64 + power * 1.1
    ctx.fillRect(x - size / 2, y - size / 2, size, size)
  }
}

let sky: HTMLCanvasElement | undefined

export function drawSpace(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  if (!sky) {
    const backdrop = surface(1440, 972, false)
    backdrop.drawImage(nebula(), 0, 0, 1440, 972)
    stars(backdrop)
    sky = backdrop.canvas
  }
  const portrait = height > width * 1.05
  const scale = Math.max((portrait ? height : width) / sky.width, (portrait ? width : height) / sky.height)
  const w = sky.width * scale
  const h = sky.height * scale
  ctx.save()
  ctx.translate(width / 2, height / 2)
  if (portrait) ctx.rotate(-Math.PI / 2)
  ctx.drawImage(sky, -w / 2, -h / 2, w, h)
  ctx.restore()
}

// Keep a single opaque, device-aligned copy for panning and zooming. On
// large displays draw directly instead of retaining a multi-megapixel copy.
export function mapSky() {
  let view: HTMLCanvasElement | undefined
  return (ctx: CanvasRenderingContext2D, offsetX: number, offsetY: number) => {
    const { width, height } = ctx.canvas
    // At 2.4x the camera can move 1.2 viewports. The sky follows by 5%.
    const dx = Math.ceil(width * .065)
    const dy = Math.ceil(height * .065)
    const w = width + 2 * dx, h = height + 2 * dy
    const x = Math.round(offsetX * width * .05) - dx
    const y = Math.round(offsetY * height * .05) - dy
    ctx.save()
    ctx.resetTransform()
    if (w * h > 2000000) {
      view = undefined
      ctx.translate(x, y)
      drawSpace(ctx, w, h)
    } else {
      if (view?.width !== w || view.height !== h) {
        const sky = surface(w, h, false)
        drawSpace(sky, w, h)
        view = sky.canvas
      }
      ctx.drawImage(view, x, y)
    }
    ctx.restore()
  }
}
