import { copyFile, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test, expect, type Page } from '@playwright/test'
import manifest from '../package.json' with { type: 'json' }

async function pointOn(page: Page, name: string) {
  const box = await page.getByRole('button', { name: name + ' auswählen' }).boundingBox()
  if (!box) throw new Error('Ziel fehlt auf der Karte: ' + name)
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function checkLayout(page: Page) {
  const metrics = await page.evaluate(() => {
    const tooSmall = [...document.querySelectorAll('button')].filter(button => {
      const { width, height } = button.getBoundingClientRect()
      return width > 0 && height > 0 && (width < 44 || height < 44)
    })
    return {
      overflow: document.body.scrollWidth > window.innerWidth || document.documentElement.scrollWidth > window.innerWidth,
      small: tooSmall.map(node => node.id || node.textContent),
    }
  })
  expect(metrics).toEqual({ overflow: false, small: [] })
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

test('Eine leere Umgebung reicht für die Karte und alle Bedienelemente', async ({ page, context, isMobile }) => {
  const dir = await mkdtemp(join(tmpdir(), 'imperium-'))
  const offline = join(dir, 'imperium-2d.html')
  const url = pathToFileURL(offline).href
  const unexpected: string[] = []
  const errors: string[] = []
  context.on('request', request => {
    if (request.url() !== url) unexpected.push(request.url())
  })
  page.on('websocket', socket => unexpected.push(socket.url()))
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  try {
    // The smoke test precedes packaging. Test a fresh copy, never an old artifact.
    await copyFile('dist/index.html', offline)
    expect(await readdir(dir)).toEqual(['imperium-2d.html'])
    await context.setOffline(true)
    await page.goto(url)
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
    expect(errors).toEqual([])
    expect(unexpected).toEqual([])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
