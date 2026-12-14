import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { checkLayout, chooseWorld, openOffline, timedControls } from './browser'

interface SpriteUse {
  src: string
  width: number
  height: number
  transparentBorder: boolean
  targets: string[]
}

test('Beide Blender-Flotten werden offline dekodiert und im richtigen Kontext gezeichnet', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  // Trace the real draw calls without adding a test API to the game.
  await page.addInitScript(() => {
    const images = new Map<HTMLImageElement, SpriteUse>()
    Object.assign(window, { spriteUses: () => [...images.values()] })
    const canvas = CanvasRenderingContext2D.prototype
    const draw = canvas.drawImage
    canvas.drawImage = new Proxy(draw, {
      apply(target, ctx: CanvasRenderingContext2D, args) {
        const image = args[0]
        if (image instanceof HTMLImageElement) {
          if (!images.has(image)) {
            const { naturalWidth: width, naturalHeight: height } = image
            const probe = document.createElement('canvas')
            probe.width = width
            probe.height = height
            const pen = probe.getContext('2d')!
            Reflect.apply(draw, pen, [image, 0, 0])
            const pixels = pen.getImageData(0, 0, width, height).data
            let transparentBorder = true
            for (let y = 0; y < height; y++) {
              for (let x = 0; x < width; x++) {
                if (y && x && x < width - 1 && y < height - 1) continue
                if (pixels[4 * (y * width + x) + 3]) transparentBorder = false
              }
            }
            images.set(image, { src: image.src, width, height, transparentBorder, targets: [] })
          }
          const targets = images.get(image)!.targets
          const id = ctx.canvas.id || 'offscreen'
          if (!targets.includes(id)) targets.push(id)
        }
        return Reflect.apply(target, ctx, args)
      },
    })
  })

  await openOffline(page, async () => {
    await page.clock.runFor(64)
    const portrait = page.locator('#portrait')
    const signature = () => portrait.evaluate((c: HTMLCanvasElement) => c.toDataURL())
    const occupied = await signature()
    await chooseWorld(page, isMobile, 'Varkos')
    if (isMobile) await press('#fold')
    await press('#overview')
    await expect(portrait).toBeVisible()
    await expect(page.locator('#orbit-owner')).toHaveText('Chaos')
    await checkLayout(page)
    if (isMobile) await press('#fold')

    await chooseWorld(page, isMobile, 'Asterion')
    await press('#move')
    await expect(page.locator('#transfer-ship')).toBeVisible()
    await press('[data-planet=helion]')
    await press('#send-fleet')
    await page.clock.runFor(64)
    expect(await signature() === occupied).toBe(false)
    await expect(page.locator('#orbit-owner')).toHaveText('Frei')
    await press('#fast')
    await press('#pause')
    await page.clock.fastForward(40000)
    await expect(page.locator('.journey.chaos')).toBeVisible()
    await page.clock.fastForward(30000)
    await expect(page.locator('#battle')).toHaveAttribute('data-kind', 'orbit')
    await checkLayout(page)

    const uses = await page.evaluate(() => (window as Window & typeof globalThis & {
      spriteUses(): SpriteUse[]
    }).spriteUses())
    expect(uses).toHaveLength(4)
    for (const side of ['imperium', 'chaos']) {
      for (const view of ['orbit', 'map']) {
        const file = side + '-' + view + '.webp'
        const bytes = await readFile('src/assets/sprites/' + file, 'base64')
        const use = uses.find(entry => entry.src === 'data:image/webp;base64,' + bytes)
        expect(use?.transparentBorder, file).toBe(true)
        const map = view === 'map'
        expect([use?.width, use?.height]).toEqual(map ? [192, 120] : [448, 224])
        expect(use?.targets, file).toEqual(expect.arrayContaining(map ? ['offscreen'] : ['portrait', 'mini']))
        // Asterion was left without a defending fleet when the player departed.
        if (!map && side === 'imperium') {
          expect(use?.targets).toContain('transfer-ship')
          expect(use?.targets).not.toContain('battle-art')
        }
        if (!map && side === 'chaos') expect(use?.targets).toContain('battle-art')
      }
    }
  })
})
