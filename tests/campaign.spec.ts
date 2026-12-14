import { test, expect, type Page } from '@playwright/test'
import { checkLayout, chooseWorld, openOffline, pointOn, timedControls } from './browser'

async function resize(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  // The fake simulation clock and the browser's ResizeObserver run independently.
  await expect.poll(async () => {
    await page.clock.runFor(64)
    return page.locator('canvas#map').evaluate((node: HTMLCanvasElement) => {
      const ratio = Math.min(2.5, window.devicePixelRatio)
      return node.width === Math.round(node.clientWidth * ratio) && node.height === Math.round(node.clientHeight * ratio)
    })
  }).toBe(true)
}

async function clearTargets(page: Page) {
  // Test 44 × 44 CSS pixels on the actual canvas, including proximity to overlaid controls.
  const layout = await page.locator('.planet-target').evaluateAll(nodes => nodes.map(node => {
    const rect = node.getBoundingClientRect()
    const x = rect.x + rect.width / 2
    const y = rect.y + rect.height / 2
    const clear = [-21, 21].every(dx => [-21, 21].every(dy => document.elementFromPoint(x + dx, y + dy)?.id === 'map'))
    return { name: node.getAttribute('aria-label'), x, y, clear }
  }))
  expect(layout).toHaveLength(8)
  for (const a of layout) {
    expect(a.clear, JSON.stringify(a)).toBe(true)
    for (const b of layout) {
      if (a !== b) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), a.name + ' / ' + b.name).toBeGreaterThanOrEqual(44)
    }
  }
}

test('Acht Welten und Missionsziel sind mit Maus und Touch ohne Verlegebefehl erreichbar', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    const mission = page.locator('#focus-target')
    await page.clock.runFor(64)
    await expect(mission).toBeInViewport({ ratio: 1 })
    await expect(mission).toContainText('Halte Asterion')
    await expect(mission).toContainText('Erobere Varkos')
    await clearTargets(page)
    for (const name of ['Karth', 'Lyra', 'Varkos', 'Moros', 'Nivis', 'Silex', 'Helion', 'Asterion']) {
      await chooseWorld(page, isMobile, name)
      await expect(page.locator('#summary-name')).toHaveText(name)
    }
    await press('#focus-target')
    await page.clock.runFor(64)
    const map = await page.locator('#map').boundingBox()
    if (!map) throw new Error('Karte fehlt')
    const center = await pointOn(page, 'Varkos')
    expect(center.x).toBeCloseTo(map.x + map.width / 2, 0)
    expect(center.y).toBeCloseTo(map.y + map.height / 2, 0)
    await expect(mission).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('[data-highlighted="true"]')).toHaveAccessibleName('Varkos auswählen')
    await expect(page.locator('#summary-name')).toHaveText('Asterion')
    await press('#move')
    await page.clock.runFor(64)
    await expect(mission).toHaveAttribute('aria-pressed', 'false')
    await clearTargets(page)
    await press('[data-planet=karth]')
    await press('#focus-target')
    await press('#focus-target')
    await expect(page.locator('#itinerary')).toHaveText('Asterion → Karth')
    await expect(page.locator('.journey')).toHaveCount(0)
    if (isMobile) {
      for (const [width, height] of [[320, 568], [568, 320], [360, 740], [844, 390]] as const) {
        await resize(page, width, height)
        await checkLayout(page)
        await clearTargets(page)
        await expect(mission).toBeInViewport({ ratio: 1 })
      }
    }
    await press('#cancel-move')
    await expect(page.locator('#log-count')).toHaveText('0')
    await press('#log-open')
    await expect(page.locator('#log-empty')).toBeVisible()
    await checkLayout(page)
  })
})

test('Beide Startflotten sammeln sich bei Helion, Landung und Reise bleiben bedienbar', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    for (const name of ['Asterion', 'Karth']) {
      await page.clock.runFor(64)
      await chooseWorld(page, isMobile, name)
      await press('#move')
      await press('[data-planet=helion]')
      await press('#load-troops')
      await press('#send-fleet')
    }
    await press('#pause')
    await page.clock.fastForward(7000)
    await press('#pause')
    await page.clock.runFor(64)
    await chooseWorld(page, isMobile, 'Helion')
    if (isMobile) await resize(page, 568, 320)
    await expect(page.locator('#land')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.journey')).toBeInViewport()
    await clearTargets(page)
    await checkLayout(page)
    if (isMobile) {
      await press('#fold')
      const details = page.locator('#details')
      expect(await details.evaluate(node => node.clientHeight)).toBeGreaterThanOrEqual(44)
      await details.evaluate(node => { node.scrollTop = node.scrollHeight })
      await expect(page.locator('#routes button').last()).toBeInViewport()
      await press('#fold')
    }
    await press('#pause')
    await page.clock.fastForward(1000)
    await press('#pause')
    await expect(page.locator('.journey')).toHaveCount(0)
    await expect(page.locator('#fleet-count')).toContainText('2 Raumschiffe')
    await expect(page.locator('#landing-reason')).toContainText('2 Bodentrupps')
  })
})

async function expectFocus(page: Page, name: string) {
  await expect(page.locator('#log-dialog')).toBeHidden()
  await expect(page.locator('#summary-name')).toHaveText(name)
  await page.clock.runFor(64)
  const map = await page.locator('#map').boundingBox()
  if (!map) throw new Error('Karte fehlt')
  const center = await pointOn(page, name)
  expect(center.x).toBeCloseTo(map.x + map.width / 2, 0)
  expect(center.y).toBeCloseTo(map.y + map.height / 2, 0)
  await expect(page.locator('.planet-target[aria-pressed=true]')).toHaveAccessibleName(name + ' auswählen')
  await expect(page.locator('#focus-target')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('#scale')).toHaveText('150 %')
  await expect(page.locator('#sector-heading')).toBeHidden()
}

test('Das Log zentriert das Flugziel und lässt eine offene Verlegung unangetastet', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#move')
    await press('[data-planet=helion]')
    await press('#load-troops')
    await press('#send-fleet')
    await page.clock.runFor(64)
    await chooseWorld(page, isMobile, 'Karth')
    await press('#move')
    await press('[data-planet=lyra]')
    await press('#log-open')
    const entry = '#log-list button[data-location=helion]'
    await expect(page.locator(entry)).toBeDisabled()
    await expect(page.locator('#log-hint')).toContainText('Verlegung bestätigen oder abbrechen')
    await expect(page.locator(entry)).toContainText('Flotte nach Helion')
    await checkLayout(page)
    await press('#log-close')
    await expect(page.locator('#itinerary')).toHaveText('Karth → Lyra')
    await press('#cancel-move')
    await press('#focus-target')
    if (isMobile) await press('#fold')
    await press('#log-open')
    await expect(page.locator(entry)).toBeEnabled()
    await press(entry)
    await expectFocus(page, 'Helion')
    await page.clock.fastForward(30000)
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('.journey')).toHaveCount(1)
    await expect(page.locator('.journey progress')).toHaveJSProperty('value', 0)
    await expect(page.locator('#log-count')).toHaveText('1')
    await press('#pause')
    await page.clock.fastForward(8000)
    await press('#reset')
    await press('#log-open')
    await press('#log-list li:first-child button')
    await expectFocus(page, 'Helion')
    await expect(page.locator('#land')).toBeEnabled()
    await expect(page.locator('#battle')).toBeHidden()
    await page.clock.fastForward(2000)
    await expect(page.locator('#day')).toHaveText('Tag 2')
  })
})

test('Das Log überlebt Neuladen und weicht bei Feindkontakt dem Bericht', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    if (isMobile) await press('#fold')
    await press('#order-garrison')
    await press('#pause')
    await page.clock.fastForward(6000)
    await press('#log-open')
    await expect(page.locator('#log-list')).toContainText('Asterion · Garnison fertiggestellt')
    await page.clock.fastForward(82000)
    await expect(page.locator('#log-list li').first()).toContainText('Nivis · Feindflotte eingetroffen')
    await page.clock.fastForward(12000)
    await expect(page.locator('#log-dialog')).toBeHidden()
    await expect(page.locator('#battle')).toBeVisible()
    await press('#resolve-battle')
    await press('#close-battle')
    await page.reload()
    await press('#log-open')
    const entries = page.locator('#log-list li')
    await expect(entries).toHaveCount(7)
    await expect(entries.first()).toContainText('Asterion · Orbit gesichert')
    await expect(entries.first().locator('.faction-tag')).toHaveText('Chaos')
    await expect(entries.nth(1)).toContainText('Feindkontakt im Orbit')
    await expect(entries.nth(2)).toContainText('Asterion · Feindflotte eingetroffen')
    await expect(entries.last()).toContainText('Garnison fertiggestellt')
    await checkLayout(page)
    await press('#log-list li:nth-child(3) button')
    await expectFocus(page, 'Asterion')
    await press('#log-open')
    await press('#log-list button:has-text("Nivis · Feindflotte eingetroffen")')
    await expectFocus(page, 'Nivis')
    await press('#log-open')
    await press('#log-list li:last-child button')
    await expectFocus(page, 'Asterion')
    await expect(page.locator('#battle')).toBeHidden()
    await expect(page.locator('#log-count')).toHaveText('7')
    await expect(page.locator('#status')).toHaveText('Pausiert')
  })
})
