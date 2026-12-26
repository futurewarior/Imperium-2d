import branding from '../src/data/branding.json' with { type: 'json' }
import { serialize } from '../src/persistence/format'
import { saveKey } from '../src/persistence/storage'
import { classicState } from '../src/sim/state'
import { copyFile, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, type Page } from '@playwright/test'

export async function checkLayout(page: Page) {
  const metrics = await page.evaluate(() => {
    const tooSmall = [...document.querySelectorAll('button, summary, select')].filter(button => {
      const { width, height } = button.getBoundingClientRect()
      return width > 0 && height > 0 && (width < 44 || height < 44)
    })
    const overflow = [...document.querySelectorAll(
      '#modes, #storms, #orders-dialog, #warning-dialog, #objectives, #live-events, #event-history, .bulletin, .signals, '
      + '#siege-panel, .siege-controls, .fort-card, .fort-order, #fort-panel, #fort-intel, body, html, #details, #production, .product, #dock, #transfer, .destination, .journey, '
      + '#landing, #battle, #forces, #cargo-picker, .cargo-controls, #cargo-summary, #cargo-empty, #load-troops, '
      + '.command, .brand, h1, #game-title, #offline-transfer, #archive header, #archive-game-title, '
      + '.mission, .plan-top, #cancel-move, #destinations, #campaign-result, #log-dialog, '
      + '#ground-panel, .product-art, #attack, #defense, #flight-board, #journeys, .views, #target-control, '
      + '#report-garrison, #garrison-control, #log-list button, #battle .control-summary, #battle .battle-top, '
      + '#log-list, #log-filters button, #report-cargo-loss, .roster-heading, .flight-id, .journey-state, '
      + '#route-advice, #landing-sites button, #landing-odds, #land, #battle-edge, #report-landing, .battle-footer, '
      + '#review-support, #support-body, #support-routes, #support-forces, #support-options button, '
      + '#support-flights > div, #support-pause, #support-hint, #support-forecast, #report-support, '
      + '#support-actions, #support-land, #support-return, .battle-insight, #support-options .projection, '
      + '#support-navigation, #support-result, .orbit-row, [data-review], #comparison, #compare-body, '
      + '#arena, #arena-commands, #arena-guide, #field, #console, #round-record, .strike, .arena-head, .squad, .squad > div, '
      + '#save-review, #recruit, #briefing, #faction-choices, .rivals, #rival-choices, #review-warning, #review-summary, .save-heading, '
      + '#archive, #archive-body, #archive-tabs, #archive-index, #archive-receipt, #archive-pager, #world-open, '
      + '#codex-tools, #codex-nav, .codex-position, .codex-name, .codex-cover, .codex-empty, .codex-link, '
      + '.decree, .decrees, .charter-panel, .regiment, .folio-brief, .folio-routes, .sector-index, '
      + '#compare-units, .counter-unit, .counter-score, .confirm-row, #load-classes, .load-row, .design'
    )].filter(element => element.scrollWidth > element.clientWidth)
    return {
      overflow: overflow.map(node => node.id || node.className || node.tagName),
      small: tooSmall.map(node => {
        const { width, height } = node.getBoundingClientRect()
        return { element: node.id || node.className || node.textContent, width, height }
      }),
    }
  })
  expect(metrics).toEqual({ overflow: [], small: [] })
}

// Preserve the original point battles, timing and AI as import regressions.
// A fresh game and the dedicated fortress cases always use the current rules.
export async function openClassicOffline(page: Page, exercise: () => Promise<void>) {
  const data = serialize(classicState({ version: '2.6.0', commit: '0a7cd57' }))
  await openOffline(page, async () => {
    // Import exactly once through the game's file handler. Nothing should
    // initialize or replace the origin's storage when the page is reloaded.
    await page.locator('#menu').click()
    await page.locator('#save-file').setInputFiles({
      name: 'v2.6.0.json', mimeType: 'application/json', buffer: Buffer.from(data),
    })
    await page.locator('#confirm-load').click()
    expect(await page.evaluate(key => localStorage.getItem(key), saveKey)).toBe(data)
    await exercise()
  })
}

export async function openOffline(page: Page, exercise: () => Promise<void>) {
  const context = page.context()
  const dir = await mkdtemp(join(tmpdir(), 'vespera-'))
  const filename = branding.fileStem + '.html'
  const offline = join(dir, filename)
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
    expect(await readdir(dir)).toEqual([filename])
    await context.setOffline(true)
    await page.goto(url)
    // The game mounts the map after decoding its embedded sprites.
    await page.locator('.planet-target').first().waitFor({ state: 'attached' })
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

export async function pointOn(page: Page, name: string) {
  const box = await page.getByRole('button', { name: new RegExp('^' + name + ' (als Reiseziel )?auswählen$') }).boundingBox()
  if (!box) throw new Error('Ziel fehlt auf der Karte: ' + name)
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

export async function chooseWorld(page: Page, isMobile: boolean, name: string) {
  const { x, y } = await pointOn(page, name)
  if (isMobile) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
}

export async function pinch(page: Page, anchor: { x: number; y: number }, liftSeparately = false) {
  const cdp = await page.context().newCDPSession(page)
  const first = { id: 1, ...anchor }
  const second = { id: 2, x: anchor.x + 70, y: anchor.y }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first, second] })
  const moved = { ...second, x: second.x + 30 }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [first, moved] })
  if (liftSeparately) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [moved] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [first] })
  } else {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await cdp.detach()
}
