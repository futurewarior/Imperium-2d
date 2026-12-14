import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { assertGameAsset } from '../scripts/media-policy'
import { fleets } from '../src/assets/sprites/fleets'
import { ground } from '../src/assets/sprites/ground'
import { capitalArt, isCapital } from '../src/assets/sprites/planets'
import { planetIds, worlds } from '../src/data/sector'
import { fractal, generator } from '../src/render/texture'
import { setOrbit } from '../src/sim/orbit'
import { initialState } from '../src/sim/state'
import { orbitStatus } from '../src/ui/forces'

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

  it('verwendet pro Fraktion eigene Grafiken für Karte, Orbit, Trupp und Garnison', () => {
    const views = Object.values(fleets).flatMap(fleet => [fleet.map, fleet.orbit])
    const units = Object.values(ground).flatMap(side => [side.troop, side.garrison])
    expect(new Set([...views, ...units]).size).toBe(8)
    expect(fleets.imperium.engine).not.toBe(fleets.chaos.engine)
  })

  it('ordnet genau den beiden Hauptwelten eigenständige Planetenbilder zu', () => {
    const capitals = planetIds.filter(isCapital)
    expect(capitals).toEqual(['asterion', 'varkos'])
    expect(Object.keys(capitalArt).sort()).toEqual([...capitals].sort())
    expect(new Set(capitals.map(id => capitalArt[id])).size).toBe(2)
    expect(capitals.map(id => worlds[id].kind)).toEqual(['ocean', 'volcanic'])
  })

  it('wählt das Schiff im Porträt nach dem Orbit statt nach dem Bodenbesitz', () => {
    const start = initialState({ version: '1.3.0', commit: 'a77e1f2' })
    expect(orbitStatus(start, 'asterion')).toBe('imperium')
    expect(orbitStatus(start, 'varkos')).toBe('chaos')
    expect(orbitStatus(start, 'helion')).toBe('empty')
    const clash = setOrbit(start, 'varkos', 'imperium', 2, 0)
    expect(orbitStatus(clash, 'varkos')).toBe('contested')
    const clear = setOrbit(clash, 'varkos', 'chaos', 0, 0)
    expect(clear.owners.varkos).toBe('chaos')
    expect(orbitStatus(clear, 'varkos')).toBe('imperium')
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
