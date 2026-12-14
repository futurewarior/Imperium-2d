import { checkLayout, openOffline, timedControls } from './browser'
import { test, expect, type Page } from '@playwright/test'
import manifest from '../package.json' with { type: 'json' }

async function pointOn(page: Page, name: string) {
  const box = await page.getByRole('button', { name: name + ' auswählen' }).boundingBox()
  if (!box) throw new Error('Ziel fehlt auf der Karte: ' + name)
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function pinch(page: Page, anchor: { x: number; y: number }) {
  const cdp = await page.context().newCDPSession(page)
  const first = { id: 1, ...anchor }
  const second = { id: 2, x: anchor.x + 70, y: anchor.y }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first, second] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [first, { ...second, x: second.x + 30 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}

test('Eine leere Umgebung reicht für die Karte und alle Bedienelemente', async ({ page, isMobile }) => {
  await openOffline(page, async () => {
    await expect(page.locator('#version')).toContainText('v' + manifest.version)
    await expect(page.locator('#version')).toHaveText(/ · [a-f0-9]{7}$/)
    if (process.env.GITHUB_SHA) await expect(page.locator('#version')).toContainText(process.env.GITHUB_SHA.slice(0, 7))
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#scale')).toHaveText('100 %')
    await expect(page.locator('.planet-target')).toHaveCount(4)
    await checkLayout(page)
    const name = page.locator(isMobile ? '#summary-name' : '#name')
    await expect(name).toHaveText('Asterion')
    await expect(name).toBeVisible()

    // Drive the real canvas, not the keyboard equivalents.
    for (const id of ['Nivis', 'Varkos', 'Asterion', 'Helion']) {
      const point = await pointOn(page, id)
      if (isMobile) await page.touchscreen.tap(point.x, point.y)
      else await page.mouse.click(point.x, point.y)
      await expect(name).toHaveText(id)
      await expect(page.locator('#status')).toHaveText('Pausiert')
    }
    await expect(page.locator('#routes button')).toHaveCount(3)
    if (isMobile) {
      await page.locator('#fold').tap()
      await expect(page.locator('#details')).toBeVisible()
      await checkLayout(page)
    }
    await page.getByRole('button', { name: 'Varkos inspizieren' }).click()
    await expect(name).toHaveText('Varkos')
    if (isMobile) {
      await page.locator('#fold').tap()
      await expect(page.locator('#details')).toBeHidden()
    }
    await page.getByRole('button', { name: 'Fortsetzen' }).click()
    await expect(page.locator('#status')).toHaveText('Läuft')
    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    await expect(page.locator('#status')).toHaveText('Pausiert')

    const source = await pointOn(page, 'Helion')
    await page.mouse.move(source.x, source.y)
    await page.mouse.down()
    await page.mouse.move(source.x + 32, source.y + 28, { steps: 6 })
    await page.mouse.up()
    await expect.poll(async () => (await pointOn(page, 'Helion')).x).toBeCloseTo(source.x + 32, 0)
    await expect(name).toHaveText('Varkos')
    if (isMobile) await pinch(page, await pointOn(page, 'Helion'))
    else await page.mouse.wheel(0, -135)
    await expect(page.locator('#scale')).not.toHaveText('100 %')
    await expect(name).toHaveText('Varkos')
    await page.locator('#reset').click()
    await expect(page.locator('#scale')).toHaveText('100 %')
    expect((await pointOn(page, 'Helion')).x).toBeCloseTo(source.x, 0)
    await page.locator('#in').click()
    await expect(page.locator('#scale')).toHaveText('120 %')
    await page.locator('#out').click()
    await expect(page.locator('#scale')).toHaveText('100 %')
    await page.locator('#menu').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.locator('#fit').click()
    await expect(page.getByRole('dialog')).toBeHidden()

    if (isMobile) {
      for (const [width, height] of [[320, 568], [844, 390], [412, 915]] as const) {
        await page.setViewportSize({ width, height })
        await expect(page.locator('#map')).toHaveJSProperty('width', await page.locator('#map').evaluate(c => Math.round(c.clientWidth * devicePixelRatio)))
        await checkLayout(page)
        const point = await pointOn(page, 'Nivis')
        await page.touchscreen.tap(point.x, point.y)
        await expect(name).toHaveText('Nivis')
        await expect(name).toBeVisible()
        const other = await pointOn(page, 'Helion')
        await page.touchscreen.tap(other.x, other.y)
        await expect(name).toHaveText('Helion')
        await page.locator('#fold').tap()
        const sheet = page.locator('#details')
        await expect(sheet).toBeVisible()
        await checkLayout(page)
        if (height <= 568) {
          expect(await sheet.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
          await page.getByRole('button', { name: 'Varkos inspizieren' }).tap()
          await expect(name).toHaveText('Varkos')
        }
        await page.locator('#fold').tap()
      }
    }
  })
})

test('Die Leiste zeigt Pausen, Buchungen und Tageswechsel bei beiden Tempi exakt an', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  async function check(day: number, ticks: number, balance: number) {
    await expect(page.locator('#day')).toHaveText('Tag ' + day)
    await expect(page.locator('#ticks')).toHaveText(ticks + '/10')
    await expect(page.locator('#progress')).toHaveAttribute('aria-valuenow', String(ticks))
    await expect(page.locator('#progress .complete')).toHaveCount(ticks)
    await expect(page.locator('#requisition')).toHaveText(String(balance))
  }

  await openOffline(page, async () => {
    await page.clock.runFor(32)
    await check(1, 0, 100)
    await expect(page.locator('#income')).toHaveText('+10 / Tag')
    await expect(page.locator('#normal')).toHaveAttribute('aria-pressed', 'true')
    await press('#menu')
    await press('.booking summary')
    await checkLayout(page)
    await press('#debit')
    await expect(page.locator('#receipt')).toContainText('10 Requisition sofort abgezogen')
    await expect(page.locator('#booking-balance')).toHaveText('Pausiert · 90 verfügbar')
    await check(1, 0, 90)
    await press('#close')
    await page.clock.fastForward(30000)
    await check(1, 0, 90)

    await press('#pause')
    await page.clock.runFor(999)
    await check(1, 0, 90)
    await page.clock.runFor(1)
    await check(1, 1, 90)
    await page.clock.runFor(8750)
    await press('#pause')
    await press('#fast')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#fast')).toHaveAttribute('aria-pressed', 'true')
    await page.clock.fastForward(60000)
    await check(1, 9, 90)

    // The remaining 250 simulation milliseconds now take 125 real milliseconds.
    await press('#pause')
    await page.clock.runFor(124)
    await check(1, 9, 90)
    await page.clock.runFor(1)
    await check(2, 0, 100)
    await page.clock.runFor(4999)
    await check(2, 9, 100)
    await page.clock.runFor(1)
    await check(3, 0, 110)
    await page.clock.fastForward(15000)
    await check(6, 0, 140)
    await press('#normal')
    await page.clock.runFor(10000)
    await check(7, 0, 150)
    // A speed change must settle the first 250 ms at the previous rate.
    await page.clock.runFor(250)
    await press('#fast')
    await page.clock.runFor(374)
    await check(7, 0, 150)
    await page.clock.runFor(1)
    await check(7, 1, 150)
  })
})
