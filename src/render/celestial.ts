import type { PlanetKind } from '../data/sector'
import { clamp, fractal, noise, surface } from './texture'

export { drawSpace } from './space'
type RGB = [number, number, number]

const atmosphere: Record<PlanetKind, RGB> = {
  ocean: [65, 182, 255],
  gas: [255, 195, 106],
  ice: [133, 242, 255],
  volcanic: [255, 58, 12],
  forge: [255, 149, 75],
  jungle: [80, 238, 167],
  dune: [255, 208, 122],
  storm: [170, 114, 255],
}

function ocean(u: number, v: number, light: number): RGB {
  const land = fractal(u * 3.4 + 8, v * 3.4 + 9, 7)
  const elevation = fractal(u * 18, v * 18)
  const coast = clamp(1 - Math.abs(land - 0.15) * 9)
  const green = 1 + elevation * 0.88
  const water = land < 0.15
  const r = water ? 7 : 99 * green
  const g = water ? 75 + coast * 88 + land * 66 : 124 * green
  const b = water ? 151 + coast * 43 + land * 84 : 88 * green
  const storm = fractal(2 * u, 3 * v + 80)
  const clouds = clamp((fractal(4 * u + storm, 10 * v + 4 * storm + u, 6) - 0.13) * 1.8)
  const surfaceLight = light * (1 - clouds)
  const cloudLight = clouds * light * 253
  const city = land > 0.04 && land < 0.46 && light < 0.36
    ? clamp((noise(u * 96, v * 96) + elevation - 0.59) * 3) * (1 - light * 2.7)
    : 0
  return [
    r * surfaceLight + cloudLight + city * 370,
    g * surfaceLight + cloudLight + city * 209,
    b * surfaceLight + cloudLight + city * 60,
  ]
}

function gas(x: number, y: number, z: number, light: number): RGB {
  const latitude = x * 0.31 + y * 0.951 + z * 0.22
  const turbulence = fractal(x * 5, latitude * 18)
  const band = latitude + turbulence * 0.032
  const tone = 0.5 + 0.5 * noise(4, band * 7) + 0.27 * noise(5, band * 29)
    + 0.16 * noise(1, band * 80) + 0.09 * turbulence
  const shadow = clamp(1 - Math.abs(latitude + 0.07) * 11)
  const sun = light * (1 - 0.46 * shadow)
  return [sun * (174 + 111 * tone), sun * (77 + 167 * tone), sun * (29 + 169 * tone)]
}

function ice(u: number, v: number, light: number): RGB {
  const sheet = fractal(4 * u + 50, 5 * v, 7)
  const ridge = fractal(15 * u + sheet, 17 * v)
  const frost = clamp(0.55 + sheet * 0.9 + ridge * 0.48)
  const crevice = clamp(1 - Math.abs(sheet + ridge * 0.16) * 15)
  return [
    light * (42 + frost * 220 - crevice * 60),
    light * (122 + frost * 138 - crevice * 33),
    light * (139 + frost * 119 - crevice * 22),
  ]
}

function volcanic(u: number, v: number, light: number): RGB {
  const plate = fractal(u * 4 + 1, v * 4 + 21, 6)
  const rock = fractal(13 * u, 13 * v)
  const fissure = Math.abs(plate + rock * 0.16) * 20
  const lava = (1 + rock) / (1 + fissure * fissure)
  const ash = light * (1 + rock + plate * 0.5)
  return [ash * 128 + lava * 410, ash * 42 + lava * lava * 109, ash * 27 + lava ** 3 * 21]
}

function terrain(kind: PlanetKind, x: number, y: number, z: number, light: number): RGB {
  // Foreshorten surface features towards the horizon.
  const scale = 1.6 / (0.6 + z)
  switch (kind) {
    case 'gas': return gas(x, y, z, light)
    case 'ocean': return ocean(x * scale, y * scale, light)
    case 'ice': return ice(x * scale, y * scale, light)
    case 'volcanic': return volcanic(x * scale, y * scale, light)
    case 'forge': {
      const u = (x + y * 0.35) * scale
      const v = (y - x * 0.35) * scale
      const metal = light * (0.74 + fractal(7 * u, 7 * v))
      const grid = Math.min(Math.abs(Math.sin(u * 15)), Math.abs(Math.sin(v * 16)))
      const glow = clamp(1 - grid * 8) * clamp(0.5 + noise(9 * u, 9 * v))
      return [245 * metal + 390 * glow, 128 * metal + 210 * glow, 85 * metal + 45 * glow]
    }
    case 'jungle': {
      const canopy = fractal(x * scale * 5, y * scale * 5)
      const sea = clamp(-canopy * 6)
      const haze = clamp(fractal(6 * x, 12 * y - canopy) - 0.18) * 280
      return [light * (45 + canopy * 130 + haze), light * (160 + canopy * 90 + haze),
        light * (69 + sea * 111 + haze)]
    }
    case 'dune': {
      const wind = fractal(4 * x * scale, 4 * y * scale)
      const dune = Math.sin((y * scale + wind * 0.35) * 28) * 0.12 + wind
      return [light * (235 + dune * 71), light * (166 + dune * 140), light * (85 + dune * 141)]
    }
    case 'storm': {
      const angle = 3.5 * z + 0.38 * noise(6 * x, 6 * y)
      const band = x * Math.sin(angle) + y * Math.cos(angle)
      const swirl = fractal(6 * x, 18 * band) + 0.28 * Math.sin(band * 21)
      return [light * (150 + swirl * 147), light * (91 + swirl * 164), light * (205 + swirl * 99)]
    }
  }
}

// One detailed disc per world, shared by the map, portraits and battle view.
const resolution = 120
const sprites = new Map<PlanetKind, HTMLCanvasElement>()

function render(kind: PlanetKind): HTMLCanvasElement {
  const extent = Math.ceil(resolution * (kind === 'gas' ? 1.76 : 1.32))
  const ctx = surface(extent * 2, extent * 2)
  const pixels = ctx.createImageData(extent * 2, extent * 2)
  const [red, green, blue] = atmosphere[kind]
  let i = 0
  for (let row = -extent; row < extent; row++) {
    for (let col = -extent; col < extent; col++) {
      const x = (col + 0.5) / resolution
      const y = (row + 0.5) / resolution
      const d = Math.sqrt(x * x + y * y)
      const direction = -0.69 * x - 0.62 * y
      let r = red, g = green, b = blue
      let alpha = (0.24 + 0.55 * clamp(direction)) * Math.exp((1 - d) * 14)
      if (d < 1) {
        const z = Math.sqrt(1 - d * d)
        const light = 0.037 + 1.09 * clamp(direction + 0.37 * z + 0.085) ** 0.76
        const base = terrain(kind, x, y, z, light)
        const rim = (0.34 + light) * (1 - z) ** 2.8
        const reflection = kind === 'ocean' ? 55 * clamp(1 - 20 * ((x + .42) ** 2 + (y + .37) ** 2)) ** 3 : 0
        const glare = 163 * rim ** 2 + reflection
        r = 2 + base[0] + red * rim + glare
        g = 3 + base[1] + green * rim + glare
        b = 8 + base[2] + blue * rim + glare
        alpha = 1
      }
      // Project concentric rings, hiding only the far half behind the limb.
      if (kind === 'gas') {
        const major = 0.951 * x - 0.31 * y
        const minor = (0.31 * x + 0.951 * y) / 0.227
        const orbit = Math.sqrt(major * major + minor * minor)
        if ((minor > 0 || d >= 1) && orbit > 1.14 && orbit < 1.71) {
          const dust = noise(orbit * 133, 7) * 0.22 + noise(orbit * 31, 4) * 0.16
          const gap = orbit > 1.48 && orbit < 1.53
          const opacity = clamp((gap ? 0.07 : 0.68) + dust)
            * clamp((orbit - 1.14) * 7) * clamp((1.71 - orbit) * 19)
          const strength = 1 - 0.83 * clamp((major - 0.39) * 3) * clamp((0.89 - minor) * 3)
          const intensity = strength * (0.92 + dust)
          const underneath = alpha * (1 - opacity)
          alpha = opacity + underneath
          r = (r * underneath + 255 * intensity * opacity) / alpha
          g = (g * underneath + 213 * intensity * opacity) / alpha
          b = (b * underneath + 154 * intensity * opacity) / alpha
        }
      }
      pixels.data[i++] = r
      pixels.data[i++] = g
      pixels.data[i++] = b
      pixels.data[i++] = alpha * 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return ctx.canvas
}

export function drawPlanet(
  ctx: CanvasRenderingContext2D, kind: PlanetKind, x: number, y: number, radius: number,
): void {
  let sprite = sprites.get(kind)
  if (!sprite) {
    sprite = render(kind)
    sprites.set(kind, sprite)
  }
  const size = radius * sprite.width / resolution
  ctx.save()
  ctx.imageSmoothingQuality = 'medium'
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size)
  ctx.restore()
}
