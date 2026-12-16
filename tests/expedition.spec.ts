import { expect, test } from '@playwright/test'
import { openOffline, timedControls, checkLayout } from './browser'
import { checkLabels } from './readability'
import { saveKey } from '../src/persistence/storage'

test('Einsatzwahl, Ziele und pausierter Neustart', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    for (const mode of ['heart','fire','salvage']) {
      await press('#faction-open')
      await press('[data-mode=' + mode + ']')
      await expect(page.locator('#storms')).toHaveAttribute('aria-checked','true')
      await press('#storms')
      await checkLayout(page)
      await press('#confirm-load')
      await expect(page.locator('#status')).toHaveText('Pausiert')
      await press('#focus-target')
      await expect(page.locator('#objectives')).toContainText('Nebenziele')
      await checkLayout(page)
      await press('#orders-close')
      expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).state.expedition, saveKey))
        .toMatchObject({ mode, storms: false })
    }
  })
})
test('Sturmwarnung unterbricht, kann neu geladen werden und setzt nie automatisch fort', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#faction-open')
    await press('[data-mode=heart]')
    await press('#confirm-load')
    await press('#pause')
    await page.clock.runFor(25000)
    await expect(page.locator('#warning-effect')).toContainText('Helion')
    await checkLayout(page)
    await page.reload()
    await page.locator('body:not([inert])').waitFor({ state: 'attached' })
    await press('#warning-accept')
    await page.clock.runFor(5000)
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await press('#pause')
    await page.clock.runFor(10100)
    await expect(page.locator('#orders-summary')).toContainText('Böe')
    await press('#focus-target')
    await expect(page.locator('#live-events')).toContainText('Funkschatten')
    await checkLayout(page)
  })
})

test('Einsatzakte und Sturmwarnung · 320–430 px bei 100 und 130 %', async ({ page, isMobile }) => {
  test.setTimeout(100000)
  const press = await timedControls(page, isMobile)
  async function measure(selector: string) {
    for (const width of [320, 360, 375, 390, 412, 430]) {
      await page.setViewportSize({ width, height: 568 })
      await checkLayout(page)
      await checkLabels(page, selector)
      await page.locator(selector).evaluateAll(labels => {
        const sizes = labels.map(element => parseFloat(getComputedStyle(element).fontSize))
        labels.forEach((element, index) => {
          if (element instanceof HTMLElement) element.style.fontSize = sizes[index]! * 1.3 + 'px'
        })
      })
      await checkLayout(page)
      await page.locator(selector).evaluateAll(labels => labels.forEach(element => {
        if (element instanceof HTMLElement) element.style.removeProperty('font-size')
      }))
    }
  }
  await openOffline(page, async () => {
    await press('#faction-open')
    await measure('#modes span, #storms span, #faction-choices strong, #rival-choices button')
    await press('[data-mode=salvage]')
    await measure('#briefing h4, .briefing-goal span, #briefing p, #confirm-load')
    await press('#confirm-load')
    await press('#pause')
    await page.clock.fastForward(25000)
    await measure('#warning-title, #warning-dialog button, .bulletin strong, .bulletin p, .bulletin span')
    await press('#warning-accept')
    await press('#pause')
    await page.clock.fastForward(31000)
    await press('#focus-target')
    await press('.signals summary')
    await expect(page.locator('#live-events')).toContainText('Treibgut')
    await measure('#orders-name, #orders-summary b, #orders-summary small, .bulletin strong, .bulletin p, '
      + '.bulletin span, #objectives p, .signals summary, .signals p, .show-wreck, #orders-locate')
  })
})

test('Abnahme · sieben Spielstände über Dateiimport und drei Siege', async ({ page, isMobile }) => {
  test.setTimeout(100000)
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
    async function load(name: string) {
      await press('#menu')
      await page.locator('#save-file').setInputFiles('tests/fixtures/' + name + '.json')
      await press('#confirm-load')
      await expect(page.locator('#status')).toHaveText('Pausiert')
      await checkLayout(page)
    }
    await load('Aetherboee-Helion')
    await expect(page.locator('#route-advice')).toContainText('Funkschatten')
    await expect(page.locator('#travel-time')).toContainText('9 Ticks')
    await load('Schmelzsturm-Moros')
    if (isMobile) await press('#fold')
    await press('#order-walker')
    await expect(page.locator('#work-ticks')).toHaveText('0/13')
    await load('Unterbrochener-Nachschub')
    await expect(page.locator('#orders-summary')).toContainText('Nachschub 0/10')
    await load('Wrackwelle-Nivis')
    await press('#focus-target')
    await press('[data-recover=b1]')
    await expect(page.locator('#live-events')).toContainText('noch 3 T.')
    await press('#orders-close')
    await page.clock.fastForward(8000)
    await expect(page.locator('#requisition')).toHaveText('50')
    await press('#pause')
    await page.clock.fastForward(3000)
    await expect(page.locator('#requisition')).toHaveText('59')
    await press('#pause')
    for (const name of ['Schwarzes-Herz', 'Feuer-von-Moros', 'Grosse-Bergung']) {
      await load(name)
      if (name === 'Grosse-Bergung') {
        await expect(page.locator('#orders-summary')).toContainText('16/20')
        await press('#pause')
        await page.clock.fastForward(6000)
        await expect(page.locator('#result-text')).toContainText('Wirtschaftssieg')
      } else {
        await press('#land')
        await press('#resolve-battle')
        await press('#close-battle')
      }
      await expect(page.locator('#result-title')).toHaveText('Sieg')
      await expect(page.locator('#result-medals p')).toHaveCount(3)
      await checkLayout(page)
      await checkLabels(page, '#result-medals p')
      await press('#result-map')
    }
  })
})
