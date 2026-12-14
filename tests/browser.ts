import { copyFile, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, type Page } from '@playwright/test'

export async function checkLayout(page: Page) {
  const metrics = await page.evaluate(() => {
    const tooSmall = [...document.querySelectorAll('button, summary')].filter(button => {
      const { width, height } = button.getBoundingClientRect()
      return width > 0 && height > 0 && (width < 44 || height < 44)
    })
    const overflow = ['body', 'html', '#details', '#production', '.product'].some(selector =>
      [...document.querySelectorAll(selector)].some(element => element.scrollWidth > element.clientWidth))
    return {
      overflow,
      small: tooSmall.map(node => node.id || node.textContent),
    }
  })
  expect(metrics).toEqual({ overflow: false, small: [] })
}

export async function openOffline(page: Page, exercise: () => Promise<void>) {
  const context = page.context()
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
    await exercise()
    expect(errors).toEqual([])
    expect(unexpected).toEqual([])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export async function timedControls(page: Page, isMobile: boolean) {
  const origin = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: origin })
  await page.clock.pauseAt(new Date(origin.getTime() + 10000))
  return async (selector: string) => {
    const control = page.locator(selector)
    if (isMobile) await control.tap()
    else await control.click()
  }
}
