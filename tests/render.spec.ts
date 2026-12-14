import { expect, test } from '@playwright/test'
import { checkLayout, openOffline, timedControls } from './browser'

type Counts = { textures: number, map: number, ships: number, sprites: number }

test('Karte bleibt offline reproduzierbar und nur die Flotte wird animiert', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  // Count work, not milliseconds. Slow CI hosts should obey the same caching rules.
  await page.addInitScript(() => {
    const counts: Counts = { textures: 0, map: 0, ships: 0, sprites: 0 }
    const sprites = new Set<CanvasImageSource>()
    Object.assign(window, { counts })
    const canvas = CanvasRenderingContext2D.prototype
    canvas.putImageData = new Proxy(canvas.putImageData, {
      apply(draw, ctx: CanvasRenderingContext2D, args) {
        counts.textures++
        return Reflect.apply(draw, ctx, args)
      },
    })
    canvas.drawImage = new Proxy(canvas.drawImage, {
      apply(draw, ctx: CanvasRenderingContext2D, args) {
        if (ctx.canvas.id === 'map') counts.map++
        if (ctx.canvas.id === 'flight-layer') {
          counts.ships++
          sprites.add(args[0])
          counts.sprites = sprites.size
        }
        return Reflect.apply(draw, ctx, args)
      },
    })
  })
  const counts = () => page.evaluate(() => (window as Window & typeof globalThis & { counts: Counts }).counts)
  const mapSignature = () => page.locator('#map').evaluate((map: HTMLCanvasElement) => {
    const pixels = map.getContext('2d')!.getImageData(0, 0, map.width, map.height).data
    let hash = 0
    for (let i = 0; i < pixels.length; i += 37) hash = Math.imul(31, hash) + pixels[i]!
    return hash
  })

  await openOffline(page, async () => {
    await page.clock.runFor(64)
    const initial = await counts()
    expect(initial.textures).toBeGreaterThan(0)
    const original = await mapSignature()
    await expect(page.locator('.planet-target[aria-label^="Asterion"]')).toHaveAccessibleDescription('Imperium der Menschheit · Hauptwelt')
    await expect(page.locator('.planet-target[aria-label^="Helion"]')).toHaveAccessibleDescription('Neutral')
    await press('#focus-target')
    await page.clock.runFor(64)
    await expect(page.locator('[data-highlighted="true"]')).toHaveAccessibleDescription('Chaos · Hauptwelt')
    expect(await mapSignature()).not.toBe(original)
    await press('#reset')
    await page.clock.runFor(64)
    expect(await mapSignature()).toBe(original)

    await press('#move')
    await press('[data-planet=helion]')
    await press('#send-fleet')
    await page.clock.runFor(64)
    await checkLayout(page)
    const waiting = await counts()
    expect(waiting.sprites).toBe(1)
    await press('#pause')
    await page.clock.runFor(512)
    const moving = await counts()
    expect(moving.ships).toBeGreaterThan(waiting.ships + 1)
    expect(moving.map).toBe(waiting.map)
    expect(moving.textures).toBe(initial.textures)
    expect(moving.sprites).toBe(2)
    await press('#pause')
    const paused = await counts()
    await page.clock.runFor(512)
    expect(await counts()).toEqual(paused)
  })
})
