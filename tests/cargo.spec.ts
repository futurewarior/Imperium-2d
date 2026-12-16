import { expect, test, type Page } from '@playwright/test'
import { checkLayout, openClassicOffline, openOffline, timedControls } from './browser'

async function preview(page: Page, count: number, stock: number) {
  const left = stock - count
  await expect(page.locator('#cargo-available')).toHaveText(stock + ' verfügbar')
  await expect(page.locator('#cargo-amount')).toHaveText(String(count))
  await expect(page.locator('#cargo-ground')).toHaveText(left + (left === 1 ? ' bleibt' : ' bleiben') + ' auf Asterion')
  await expect(page.locator('#cargo-count')).toHaveText(count + ' an Bord')
  await expect(page.locator('#stock-troop')).toHaveText('× ' + stock)
  await expect(page.locator('#cargo-less')).toHaveJSProperty('disabled', count === 0)
  await expect(page.locator('#cargo-more')).toHaveJSProperty('disabled', left === 0)
  await expect(page.locator('#load-troops')).toHaveText(left ? 'Alle' : 'Keine')
  await expect(page.locator('.journey')).toHaveCount(0)
}

test('Beladung bleibt bei Nachschub fest und nur die gewählten Trupps landen', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openClassicOffline(page, async () => {
    if (isMobile) await press('#fold')
    await press('#order-garrison')
    await press('#pause')
    await page.clock.fastForward(6000)
    await press('#order-troop')
    await press('#order-troop')
    await press('#move')
    await press('[data-planet=helion]')
    await preview(page, 0, 1)
    await press('#cargo-more')
    await preview(page, 1, 1)
    await page.clock.fastForward(8000)
    await press('#pause')
    await preview(page, 1, 3)

    await press('#load-troops')
    await preview(page, 3, 3)
    await press('#load-troops')
    await preview(page, 0, 3)
    await press('#cargo-more')
    await press('#cargo-more')
    await page.clock.fastForward(30000)
    await preview(page, 2, 3)
    await page.reload()
    await preview(page, 2, 3)
    await press('#send-fleet')
    await expect(page.locator('#stock-troop')).toHaveText('× 1')
    await expect(page.locator('.journey-state')).toContainText('2 Bodentrupps')
    await page.clock.fastForward(30000)
    await expect(page.locator('.journey progress')).toHaveJSProperty('value', 0)
    await press('.journey')
    await press('#pause')
    await page.clock.fastForward(8000)
    await press('#pause')
    await expect(page.locator('#landing-reason')).toHaveText('2 Bodentrupps an Bord')
    await press('#move')
    await press('[data-planet=nivis]')
    await expect(page.locator('#cargo-picker')).toBeHidden()
    await expect(page.locator('#cargo-info')).toHaveText('2 Bodentrupps an Bord')
    await press('#cancel-move')
    await press('#land')
    await expect(page.locator('#attack strong')).toHaveText('2 Bodentrupps')
    await press('#resolve-battle')
    await press('#close-battle')
    await expect(page.locator('#stock-troop')).toHaveText('× 2')
    await press('#move')
    await press('[data-planet=varkos]')
    await expect(page.locator('#route-advice')).toContainText('Keine Landung möglich')
    await press('#cargo-more')
    await expect(page.locator('#route-advice.risk')).toContainText('Boden 1:1 · 1 Trupp fehlt')
    const sizes = isMobile ? [[568, 320], [667, 375], [320, 568]] as const : [[1024, 640]] as const
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.clock.runFor(64)
      await checkLayout(page)
      for (const id of ['travel-time', 'opposition', 'cargo-more', 'route-advice', 'send-fleet']) {
        await expect(page.locator('#' + id)).toBeInViewport({ ratio: 1 })
      }
    }
    await press('#cargo-more')
    await expect(page.locator('#route-advice:not(.risk)')).toContainText('Boden 2:1 · Vorteil')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await press('#cancel-move')
    await expect(page.locator('#stock-troop')).toHaveText('× 2')
  })
})

test('Truppenauswahl und Bestätigung sind vollständig erreichbar und Abbrechen lässt den Bestand intakt', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#move')
    await press('[data-planet=helion]')
    const sizes = isMobile ? [[320, 568], [568, 320], [390, 844]] as const : [[1200, 820], [1440, 900]] as const
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.clock.runFor(64)
      await checkLayout(page)
      for (const id of ['cargo-less', 'cargo-more', 'load-troops', 'cargo-summary', 'route-advice', 'send-fleet', 'cancel-move']) {
        await expect(page.locator('#' + id)).toBeInViewport({ ratio: 1 })
      }
      await press('#cargo-more')
      await preview(page, 1, 1)
      await expect(page.locator('#route-advice')).toContainText('Landung starten')
      await press('#cargo-less')
      await preview(page, 0, 1)
      await expect(page.locator('#route-advice.risk')).toContainText('keine Landung')
    }
    await press('#cargo-more')
    await press('#change-destination')
    await press('[data-planet=nivis]')
    await preview(page, 0, 1)
    await press('#load-troops')
    await press('#cancel-move')
    await expect(page.locator('#stock-troop')).toHaveText('× 1')
    await expect(page.locator('.journey')).toHaveCount(0)
  })
})
