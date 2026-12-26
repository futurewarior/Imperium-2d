import { describe, expect, expectTypeOf, it } from 'vitest'
import {
  defaultMap, home, isActivePlanet, isMapId, mapProfiles, planetIds, routes, target, worlds,
  type MapId, type MapPlanetId, type PlanetId,
} from '../src/data/sector'
import { isSaveFile } from '../src/persistence/schema'
import { startGame } from '../src/sim/state'

// Order matters for deterministic simulation, saves and cycling the selection.
const original = ['asterion', 'helion', 'varkos', 'nivis', 'karth', 'lyra', 'silex', 'moros'] as const
const outer = { thalass: 'Thalass', 'kor-vael': 'Kor-Vael', 'ferrum-ix': 'Ferrum-IX' } as const
const build = { version: '2.9.0', commit: '6ee10a6' }

describe('Kartenprofile von Vespera', () => {
  it('bindet den bisherigen Atlas an die acht Welten der Standardkarte', () => {
    expect(defaultMap).toBe(mapProfiles.classic)
    expect(defaultMap).toMatchObject({ id: 'classic', rulesVersion: 1 })
    expect(planetIds).toBe(defaultMap.planetIds)
    expect(worlds).toBe(defaultMap.worlds)
    expect(planetIds).toEqual(original)
    expectTypeOf<PlanetId>().toEqualTypeOf<typeof original[number]>()
    expectTypeOf<MapPlanetId<'classic'>>().toEqualTypeOf<PlanetId>()
    expectTypeOf<MapId>().toEqualTypeOf<'classic' | 'frontier'>()
  })

  it('ergänzt genau drei neutrale Außenwelten ohne die Kernwelten zu überschreiben', () => {
    const map = mapProfiles.frontier
    expect(map).toMatchObject({ id: 'frontier', rulesVersion: 1 })
    expect(map.planetIds).toEqual([...original, ...Object.keys(outer)])
    expectTypeOf<MapPlanetId<'frontier'>>().toEqualTypeOf<PlanetId | keyof typeof outer>()
    for (const id of original) expect(map.worlds[id]).toBe(worlds[id])
    for (const [id, name] of Object.entries(outer)) {
      expect(isActivePlanet('classic', id)).toBe(false)
      if (!isActivePlanet('frontier', id)) throw new Error('Fehlende Grenzwelt ' + id)
      expect(map.worlds[id]).toMatchObject({ name, faction: 'neutral', capital: false })
    }
  })

  it('löst alle aktiven IDs und bestehenden Routenenden im jeweiligen Profil auf', () => {
    for (const map of Object.values(mapProfiles)) {
      expect(isMapId(map.id)).toBe(true)
      expect(mapProfiles[map.id]).toBe(map)
      expect(map.planetIds).toEqual(Object.keys(map.worlds))
      const definitions = Object.values(map.worlds)
      expect(new Set(definitions.map(world => world.name)).size).toBe(map.planetIds.length)
      for (const world of definitions) {
        expect(world.terrain.trim()).not.toBe('')
        expect(world.description.trim()).not.toBe('')
        expect(world.size).toBeGreaterThan(0)
        for (const n of [...world.wide, ...world.tall]) {
          expect(n).toBeGreaterThanOrEqual(0)
          expect(n).toBeLessThanOrEqual(1)
        }
      }
      for (const { from, to } of map.routes) {
        expect(isActivePlanet(map.id, from)).toBe(true)
        expect(isActivePlanet(map.id, to)).toBe(true)
      }
    }
  })

  it('verwirft fremde Schlüssel, Anzeigenamen und geerbte Eigenschaften', () => {
    for (const value of [null, 1, '', 'Thalass', 'unbekannt', 'constructor', '__proto__', 'toString']) {
      expect(isMapId(value)).toBe(false)
      expect(isActivePlanet('classic', value)).toBe(false)
      expect(isActivePlanet('frontier', value)).toBe(false)
    }
  })

  it('behält Startbesitz, Hauptwelten und die acht Standorte des freien Gefechts bei', () => {
    const start = startGame(build, 'free')
    expect([home, target, start.selected]).toEqual(['asterion', 'varkos', 'asterion'])
    expect(start.owners).toEqual({
      asterion: 'imperium', helion: 'neutral', varkos: 'chaos', nivis: 'neutral',
      karth: 'imperium', lyra: 'neutral', silex: 'neutral', moros: 'chaos',
    })
    expect(Object.keys(start.production)).toEqual(original)
    expect(start.defenses && Object.keys(start.defenses.sites)).toEqual(original)
    expect(routes).toHaveLength(13)
  })

  it('schließt Verweise auf Außenwelten in klassischen v4-Spielständen aus', () => {
    const { build: _build, ...state } = startGame(build, 'free')
    const file = { format: 'imperium-2d', version: 4, state }
    expect(isSaveFile(file)).toBe(true)
    for (const id of Object.keys(outer)) {
      expect(isSaveFile({ ...file, state: { ...state, selected: id } })).toBe(false)
      const owners = { ...state.owners, [id]: 'neutral' }
      expect(isSaveFile({ ...file, state: { ...state, owners } })).toBe(false)
    }
  })
})
