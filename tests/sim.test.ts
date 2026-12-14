import { describe, expect, it } from 'vitest'
import { home, neighbours, planetIds, routes, target, worlds } from '../src/data/sector'
import { initialState, selectPlanet, togglePause } from '../src/sim/state'

const build = { version: '0.1.0', commit: 'a77e1f2' }

describe('Sektorkarte', () => {
  it('startet pausiert auf der eigenen Hauptwelt', () => {
    expect(initialState(build)).toEqual({ selected: home, paused: true, build })
    expect(worlds[home].faction).toBe('imperium')
    expect(worlds[target].faction).toBe('chaos')
    expect(planetIds.filter(id => worlds[id].capital)).toEqual([home, target])
    expect(planetIds.filter(id => worlds[id].faction === 'neutral')).toHaveLength(2)
  })

  it('trennt Inspektion und Pausenstatus, ohne den Ausgangszustand zu ändern', () => {
    const start = Object.freeze(initialState(build))
    const selected = selectPlanet(start, 'nivis')
    expect(selected).toEqual({ ...start, selected: 'nivis' })
    const running = togglePause(selected)
    expect(running).toEqual({ ...selected, paused: false })
    expect(selectPlanet(running, target).paused).toBe(false)
    expect(togglePause(running)).toEqual(selected)
    expect(start.selected).toBe(home)
  })

  it('verbindet alle vier Welten durch eindeutige, bidirektionale Routen', () => {
    expect(planetIds).toHaveLength(4)
    expect(new Set(routes.map(route => route.id)).size).toBe(routes.length)
    const seen = new Set<typeof planetIds[number]>([home])
    for (const id of seen) {
      const connected = neighbours(id)
      expect(connected).not.toContain(id)
      expect(new Set(connected).size).toBe(connected.length)
      for (const destination of connected) {
        expect(planetIds).toContain(destination)
        expect(neighbours(destination)).toContain(id)
        seen.add(destination)
      }
    }
    expect(seen).toEqual(new Set(planetIds))
  })
})
