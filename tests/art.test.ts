import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { assertGameAsset } from '../scripts/media-policy'
import { fleets } from '../src/assets/sprites/fleets'
import { fractal, generator } from '../src/render/texture'

describe('Sternenkarte und Spielgrafiken', () => {
  it('erzeugt reproduzierbare Texturen unabhängig vom Zufall der Sterne', () => {
    const field = () => Array.from({ length: 64 }, (_, n) => fractal(n * .11, -n * .37))
    const first = field()
    const stars = generator(897)
    const points = Array.from({ length: 32 }, stars)
    expect(new Set(first).size).toBeGreaterThan(32)
    expect(field()).toEqual(first)
    expect(Array.from({ length: 32 }, generator(897))).toEqual(points)
  })

  it('unterscheidet beide Flotten auch ohne Farbe', () => {
    expect(fleets.imperium.hull).not.toBe(fleets.chaos.hull)
  })

  it('lässt Spielgrafiken mit expliziter Einbettung zu', () => {
    for (const file of ['fleets.ts', 'imperium.png?inline', 'chaos.webp?url']) {
      expect(() => assertGameAsset(resolve('src/assets/sprites', file))).not.toThrow()
    }
  })

  it('sperrt Produktionsordner, Quelldateien und Videos auch mit Vite-Suffix', () => {
    for (const file of [
      'media/blender/exports/planet.png?inline', 'media/trailers/preview.webp',
      'src/assets/ship.blend1', 'src/assets/light.EXR?url', 'src/clip.MP4?raw',
      'src/intro.webm#t=4', 'src/movie.mov', 'media\\blender\\export.png',
    ]) {
      expect(() => assertGameAsset(file)).toThrow('Produktionsmedium')
    }
  })
})
