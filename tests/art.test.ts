import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { assertGameAsset } from '../scripts/media-policy'
import { artIds } from '../src/data/addons/contract'
import { fleets } from '../src/assets/sprites/fleets'
import { ground } from '../src/assets/sprites/ground'
import { planetArt } from '../src/assets/sprites/planets'
import { planetIds } from '../src/data/sector'
import { fractal, generator } from '../src/render/texture'
import { setOrbit } from '../src/sim/orbit'
import { setFort } from '../src/sim/defenses'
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
    expect(new Set([...views, ...units]).size).toBe(4 * artIds.length)
    expect(new Set(artIds.map(id => fleets[id].engine)).size).toBe(artIds.length)
  })

  it('ordnet jeder Welt genau ein eigenes Planetenbild zu', () => {
    expect(Object.keys(planetArt).sort()).toEqual([...planetIds].sort())
    expect(new Set(planetIds.map(id => planetArt[id])).size).toBe(planetIds.length)
    for (const id of planetIds) {
      const bytes = readFileSync(resolve('src/assets/sprites', id + '.webp'), 'base64')
      expect(planetArt[id] === 'data:image/webp;base64,' + bytes, id).toBe(true)
    }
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
    expect(orbitStatus(clear, 'varkos')).toBe('contested')
    const won = { ...clear, defenses: setFort(clear.defenses!, 'varkos', 'orbit', null) }
    expect(orbitStatus(won, 'varkos')).toBe('imperium')
  })

  it('lässt Spielgrafiken mit expliziter Einbettung zu', () => {
    for (const file of ['fleets.ts', 'imperium.png?inline', 'chaos.webp?url']) {
      expect(() => assertGameAsset(resolve('src/assets/sprites', file))).not.toThrow()
    }
  })

  it('sperrt Produktionsordner, Quelldateien und Videos auch mit Vite-Suffix', () => {
    for (const file of [
      'media/blender/exports/planet.png?inline', 'media/trailers/preview.webp',
      'media/blender/integration-250/ship.webp', 'assets/preview/lastkran.png?inline',
      'assets/references/concept.jpeg', 'assets\\preview\\dorn.png?url',
      'src/assets/ship.blend1', 'src/assets/light.EXR?url', 'src/clip.MP4?raw',
      'src/intro.webm#t=4', 'src/movie.mov', 'media\\blender\\export.png',
    ]) {
      expect(() => assertGameAsset(file)).toThrow('Produktionsmedium')
    }
  })
})
