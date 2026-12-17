import { describe, expect, it } from 'vitest'
import { mapProfiles, neighbours, routeBetween, routes, type MapPlanetId, type MapProfile } from '../src/data/sector'

const { classic, frontier } = mapProfiles
const corePairs = classic.planetIds.flatMap((from, i) =>
  classic.planetIds.slice(i + 1).map(to => ({ from, to })))

// Bellman–Ford on the raw, undirected routes. A shortest path with positive
// weights needs at most |V| - 1 hops, including any number of outer worlds.
function shortestTicks(map: MapProfile, start: MapPlanetId, goal: MapPlanetId): number {
  const distances = new Map<MapPlanetId, number>([[start, 0]])
  const cost = (id: MapPlanetId) => distances.get(id) ?? Infinity
  for (let pass = 1; pass < map.planetIds.length; pass++) {
    for (const { from, to, ticks } of map.routes) {
      if (cost(from) + ticks < cost(to)) distances.set(to, cost(from) + ticks)
      if (cost(to) + ticks < cost(from)) distances.set(from, cost(to) + ticks)
    }
  }
  return cost(goal)
}

describe('Warp-Routen im Grenzraum', () => {
  it('übernimmt die 13 Kernrouten in ihrer bisherigen Reihenfolge und ergänzt genau fünf Verbindungen', () => {
    expect(routes).toBe(classic.routes)
    expect(routes).toHaveLength(13)
    expect(frontier.routes).toHaveLength(18)
    expect(frontier.routes.slice(0, 13)).toEqual(classic.routes)
    expect(frontier.routes.slice(13)).toEqual([
      { id: 'l-t', ticks: 7, from: 'lyra', to: 'thalass' },
      { id: 't-kv', ticks: 8, from: 'thalass', to: 'kor-vael' },
      { id: 'n-kv', ticks: 8, from: 'nivis', to: 'kor-vael' },
      { id: 'kv-f', ticks: 8, from: 'kor-vael', to: 'ferrum-ix' },
      { id: 'f-s', ticks: 7, from: 'ferrum-ix', to: 'silex' },
    ])
  })

  it('verbindet alle elf Welten eindeutig und in beiden Richtungen', () => {
    expect(new Set(frontier.routes.map(r => r.id)).size).toBe(18)
    for (const route of frontier.routes) {
      const { from, to, ticks } = route
      expect(from).not.toBe(to)
      expect(Number.isSafeInteger(ticks) && ticks > 0).toBe(true)
      expect(frontier.routeBetween(from, to)).toBe(route)
      expect(frontier.routeBetween(to, from)).toBe(route)
      expect(frontier.neighbours(from)).toContain(to)
      expect(frontier.neighbours(to)).toContain(from)
    }
    for (const id of frontier.planetIds) {
      const adjacent = frontier.neighbours(id)
      expect(new Set(adjacent).size).toBe(adjacent.length)
      expect(shortestTicks(frontier, 'asterion', id)).toBeLessThan(Infinity)
    }
  })

  it('trennt die Nachbarschaften beider Profile und behandelt Umwege nie als Direktflug', () => {
    expect(neighbours('lyra')).toEqual(['karth', 'varkos'])
    expect(frontier.neighbours('lyra')).toEqual(['karth', 'varkos', 'thalass'])
    expect(frontier.neighbours('kor-vael')).toEqual(['thalass', 'nivis', 'ferrum-ix'])
    expect(routeBetween('lyra', 'silex')).toBeUndefined()
    expect(frontier.routeBetween('lyra', 'ferrum-ix')).toBeUndefined()
    expect(shortestTicks(frontier, 'lyra', 'ferrum-ix')).toBe(23)
  })

  it.each(corePairs)('erhält die kürzeste Basisreisezeit für $from ↔ $to', ({ from, to }) => {
    const baseline = shortestTicks(classic, from, to)
    expect(baseline).toBeLessThan(Infinity)
    expect(shortestTicks(frontier, from, to)).toBe(baseline)
  })
})
