// Fixed local seed keeps the map art independent of simulation and draw order.
export function generator(seed: number): () => number {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function surface(width: number, height: number, alpha = true): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { alpha })
  if (!context) throw new Error('Canvas 2D nicht verfügbar')
  return context
}

export const clamp = (x: number): number => Math.max(0, Math.min(1, x))

const random = generator(483)
const field = Float32Array.from({ length: 65536 }, () => random() * 2 - 1)

function value(x: number, y: number): number {
  return field[(x & 255) | ((y & 255) << 8)]!
}

export function noise(x: number, y: number): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const u = x - i
  const v = y - j
  const s = u * u * (3 - 2 * u)
  const t = v * v * (3 - 2 * v)
  return (1 - t) * (value(i, j) * (1 - s) + value(i + 1, j) * s)
    + t * (value(i, j + 1) * (1 - s) + value(i + 1, j + 1) * s)
}

// Rotate between octaves to break up the lattice axes.
export function fractal(x: number, y: number, layers = 5): number {
  let total = 0
  let weight = 0.6
  for (let i = 0; i < layers; i++) {
    total += noise(x, y) * weight
    const next = 1.65 * x + 1.23 * y + 31
    y = 1.65 * y - 1.23 * x
    x = next
    weight *= 0.59
  }
  return total
}
