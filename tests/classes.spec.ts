import { expect, test } from '@playwright/test'
import { checkLayout, openOffline, timedControls } from './browser'

test('Einheitenübersicht zeigt zwölf transparente Offline-Porträts samt Rolle und Konter', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#codex summary')
    for (const side of ['imperium', 'chaos']) {
      await press('[data-army=' + side + ']')
      const cards = page.locator('#class-cards .' + side)
      await expect(cards).toHaveCount(6)
      await expect(cards.first()).toContainText('gegen Schlachtschiff')
      await expect(cards.last()).toContainText('Gefährdet durch Infanterie')
      const valid = await cards.locator('img').evaluateAll(async images => Promise.all(images.map(async image => {
        if (!(image instanceof HTMLImageElement)) return false
        await image.decode()
        const canvas = document.createElement('canvas')
        const w = canvas.width = image.naturalWidth
        const h = canvas.height = image.naturalHeight
        const pen = canvas.getContext('2d')!
        pen.drawImage(image, 0, 0)
        const pixels = pen.getImageData(0, 0, w, h).data
        let solid = 0
        for (let i = 0; i < w * h; i++) {
          if (!pixels[i * 4 + 3]) continue
          if (i < w || i >= (h - 1) * w || i % w === 0 || i % w === w - 1) return false
          solid++
        }
        return solid > w * h * .09
      })))
      expect(valid).toEqual(Array(6).fill(true))
      await checkLayout(page)
    }
  })
})
