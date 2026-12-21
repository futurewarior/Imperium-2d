import { expect, test, type Page } from '@playwright/test'
import type { Snapshot } from '../src/persistence/schema'
import { saveKey } from '../src/persistence/storage'
import { openOffline, timedControls } from './browser'
import shortSteps from './aiTiming/fire-150-1.json' with { type: 'json' }

async function saved(page: Page): Promise<Snapshot> {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!).state, saveKey)
}

async function checkReload(page: Page) {
  const snapshot = await saved(page)
  await page.reload()
  await page.locator('.planet-target').first().waitFor({ state: 'attached' })
  await expect(page.locator('#status')).toHaveText('Pausiert')
  expect(await saved(page)).toEqual(snapshot)
}

test('Großer Zeitsprung bis Tick 150 ergibt dieselben Käufe wie 150 Einzelticks', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#faction-open')
    await press('[data-mode=fire]')
    await press('#storms')
    await press('#confirm-load')
    await press('#move')
    await press('[data-planet=helion]')
    await press('#send-fleet')
    for (const ms of [37000, 3000]) {
      await press('#pause')
      await page.clock.fastForward(ms)
      await press('#resolve-battle')
      await press('#close-battle')
    }
    await press('#pause')
    await page.clock.fastForward(110000)
    await press('#pause')
    expect(await saved(page)).toEqual({ ...shortSteps.state, paused: true })
    await checkReload(page)
  })
})

for (const [file, tick, cadence, spent] of [
  ['fire-150-150', 150, 'batch', 244],
  ['salvage-120-1', 120, 'interval', 206],
] as const) {
  test(file + ' · älteren Einkaufsverlauf importieren und nach dem Weiterspielen laden', async ({ page, isMobile }) => {
    const press = await timedControls(page, isMobile)
    await openOffline(page, async () => {
      await press('#menu')
      await page.locator('#save-file').setInputFiles('tests/aiTiming/' + file + '.json')
      await press('#confirm-load')
      const original = await saved(page)
      expect(original).toMatchObject({ paused: true, ticks: tick, chaosOrders: 4, defenses: { spent } })
      expect(original.expedition).not.toHaveProperty('priorAiTiming')
      await press('#pause')
      await page.clock.fastForward(12501)
      await press('#pause')
      expect(await saved(page)).toMatchObject({ paused: true, ticks: tick + 12, remainderMs: 501,
        expedition: { priorAiTiming: { cadence, untilMs: tick * 1000 } } })
      await checkReload(page)
    })
  })
}
