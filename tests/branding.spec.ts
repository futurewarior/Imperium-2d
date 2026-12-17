import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { checkLayout, openOffline, timedControls } from './browser'

const title = 'Vespera: Im Schatten von Varkos'

test('Spieltitel auf der Karte, im Spielmenü, bei der Partiewahl und im Kodex', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await expect(page).toHaveTitle(title)
    await expect(page.locator('meta[name=application-name]')).toHaveAttribute('content', title)
    expect(new URL(page.url()).pathname).toMatch(/\/vespera-im-schatten-von-varkos\.html$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await press('#menu')
    const banner = page.locator('#game-title')
    await expect(banner).toHaveText(title)
    await expect(banner).toBeInViewport()
    await expect(page.locator('#offline-transfer')).toContainText('JSON exportieren')
    await expect(page.locator('#offline-transfer')).toContainText('JSON importieren')
    await press('#new-game')
    await expect(banner).toBeInViewport()
    await expect(page.locator('#review-title')).toBeVisible()
    await press('#cancel-load')
    await press('#archive-open')
    await expect(page.locator('#archive header')).toContainText(title)
    await expect(page.locator('#archive-index button')).toHaveCount(54)
    await press('#archive-close')
    await expect(page.locator('#status')).toHaveText('Pausiert')
  })
})

test('Titel und Bedienelemente passen bei 100 und 130 % Schrift', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    const widths = isMobile ? [320, 360, 375, 390, 412, 430] : [1024, 1440]
    for (const width of widths) {
      await page.setViewportSize({ width, height: isMobile ? 568 : 768 })
      for (const size of [15, 19.5]) {
        await page.evaluate(px => { document.documentElement.style.fontSize = px + 'px' }, size)
        const hud = await page.locator('.brand').evaluate(brand => {
          const box = brand.getBoundingClientRect()
          const clock = document.querySelector('.game-state')!.getBoundingClientRect()
          const title = brand.querySelector('h1')!.getBoundingClientRect()
          const version = brand.querySelector('#version')!.getBoundingClientRect()
          return title.top >= 0 && title.bottom <= version.top && version.bottom <= box.bottom + 1
            && box.right <= clock.left && brand.scrollWidth <= brand.clientWidth
        })
        expect(hud, width + ' px · ' + size + ' px').toBe(true)
        await checkLayout(page)
      }
    }
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
    await press('#menu')
    await checkLayout(page)
    await press('#new-game')
    await checkLayout(page)
    await press('#cancel-load')
    await press('#archive-open')
    await checkLayout(page)
  })
})

test('Alte v4-Datei und Autosave behalten Kennung und Szenario', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  const buffer = await readFile('tests/fixtures/Grosse-Bergung.json')
  const previous = JSON.parse(buffer.toString())
  const key = 'imperium-2d:autosave'
  await openOffline(page, async () => {
    await press('#menu')
    await page.locator('#save-file').setInputFiles({
      name: 'fremd.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"vespera"}'),
    })
    await expect(page.locator('#file-result')).toContainText('Kein Spielstand für „' + title + '“')
    await expect(page.locator('#confirm-load')).toBeHidden()
    await page.locator('#save-file').setInputFiles({
      name: 'imperium-2d-tag-8-10000.json', mimeType: 'application/json', buffer,
    })
    await press('#confirm-load')
    const stored = await page.evaluate(k => localStorage.getItem(k), key)
    expect(stored && JSON.parse(stored)).toEqual(previous)
    await page.reload()
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#requisition')).toHaveText('56')
    await press('#menu')
    const started = page.waitForEvent('download')
    await press('#export-save')
    const download = await started
    expect(download.suggestedFilename()).toMatch(/^vespera-im-schatten-von-varkos-tag-\d+-\d+\.json$/)
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'))
    expect(exported).toMatchObject({ format: 'imperium-2d', version: 4 })
    expect(exported).toEqual(previous)
  })
})
