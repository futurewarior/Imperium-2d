import { describe, expect, it } from 'vitest'
import { planetIds } from '../src/data/atlas'
import { deserialize, maxBytes, serialize, tooLarge } from '../src/persistence/format'
import { autosave, sizeWarning } from '../src/persistence/storage'
import { projection } from '../src/render/projection'
import { fits, flightTarget, insideTarget, spacing } from '../src/render/targets'
import { freshGame } from '../src/sim/state'

const build = { version: '2.9.0', commit: 'test' }

describe('Sicherung und Kartenbedienung der Referenz', () => {
  it('misst UTF-8-Bytes und respektiert die exakten Grenzen für Vorwarnung und Import', () => {
    const warning = Math.ceil(maxBytes * .9)
    expect(sizeWarning('a'.repeat(warning - 1))).toBeNull()
    expect(sizeWarning('a'.repeat(warning))).toBe(warning)
    const raw = serialize(freshGame(build))
    const text = raw + ' '.repeat(maxBytes - raw.length)
    expect(deserialize(text, build).ok).toBe(true)
    const longer = text.slice(0, -1) + 'ä'
    expect(deserialize(longer, build)).toEqual({ ok: false, reason: tooLarge })
    expect(sizeWarning(longer)).toBe('oversize')
  })

  it('erhält bei Übergröße und nach einem Tabwechsel den zuletzt geschriebenen Stand', () => {
    const s = freshGame(build)
    let stored: string | null = null
    const port = { read: () => stored, write: (raw: string) => { stored = raw } }
    const game = autosave(s, port)
    const tooBig = { ...s, expedition: { ...freshGame(build, 'heart').expedition!,
      signals: [{ tick: 0, planet: 'lyra' as const, text: 'ä'.repeat(maxBytes / 2) }] } }
    expect(game.write(tooBig)).toBe('unavailable')
    expect(game.info).toMatchObject({ lastSavedTick: 0, sizeWarning: 'oversize' })
    expect(stored).toBe(serialize(s))
    expect(game.write(s)).toBe('saved')
    stored = serialize(tooBig)
    expect(game.write(s, true)).toBe('conflict')
    const reopened = autosave(s, port)
    expect(reopened.info.storage).toBe('stored-oversize')
    expect(reopened.write(s, true)).toBe('invalid')
    expect(stored).toBe(serialize(tooBig))
  })

  it('akzeptiert bei Tick 0 keinen Besitzerwechsel ohne Gefecht', () => {
    const start = freshGame(build)
    const raw = serialize({ ...start, owners: { ...start.owners, varkos: 'imperium' } })
    expect(deserialize(raw, build).ok).toBe(false)
  })

  it('reproduziert bei 320 × 320 die Überlappung am alten Minimum und trennt Helion von Lyra', () => {
    const map = projection(320, 320, { right: 320, bottom: 260 })
    const hits = (scale: number) => planetIds.filter(id => {
      const { x, y } = map.location(id)
      return insideTarget({ x: 160 + (x - 160) * scale, y: 160 + (y - 160) * scale }, 92, 105)
    })
    expect(hits(.8)).toEqual(['helion', 'lyra'])
    expect(map.layout.minimum).toBe(.86)
    expect(hits(map.layout.minimum)).toEqual(['helion'])
  })

  it('trennt alle Welten und platziert Flugziele auf freien Flächen', () => {
    for (let width = 320; width <= 430; width++) {
      for (const height of [144, 209, 259, 260, 320, 480, 568]) {
        const area = { right: width - (height < 260 ? 58 : 0), bottom: height - (height < 260 ? 0 : 60) }
        const { layout, location } = projection(width, height, area)
        const points = planetIds.map(location)
        expect(layout.fits).toBe(true)
        for (const [i, p] of points.entries()) {
          expect(fits(p, area) && points.slice(0, i).every(q => spacing(p, q) * layout.minimum >= 44)).toBe(true)
        }
        const marker = flightTarget(points[0]!, points, area)
        if (marker) expect(fits(marker, area) && points.every(q => spacing(q, marker) >= 44)).toBe(true)
      }
    }
  })
})
