import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { isSaveFile } from '../src/persistence/schema'
import { saveKey } from '../src/persistence/storage'
import { checkLayout, openOffline, timedControls } from './browser'

type Press = Awaited<ReturnType<typeof timedControls>>

async function exportJSON(page: Page, press: Press) {
  const started = page.waitForEvent('download')
  await press('#export-save')
  const download = await started
  expect(download.suggestedFilename()).toMatch(/^vespera-im-schatten-von-varkos-tag-\d+-\d+\.json$/)
  const data = await readFile(await download.path(), 'utf8')
  const save: unknown = JSON.parse(data)
  if (!isSaveFile(save)) throw new Error('Der Download ist kein vollständiger Spielstand')
  return { data, save }
}

async function chooseFile(page: Page, press: Press, text: string) {
  const chooser = page.waitForEvent('filechooser')
  await press('#import-save')
  await (await chooser).setFiles({ name: 'partie.json', mimeType: 'application/json', buffer: Buffer.from(text) })
}

async function stored(page: Page) {
  return page.evaluate(key => localStorage.getItem(key), saveKey)
}

async function send(press: Press, id: 'helion' | 'nivis') {
  await press('#move')
  await press('[data-planet=' + id + ']')
  await press('#load-troops')
  await press('#send-fleet')
}

async function pausedTravel(page: Page) {
  await expect(page.locator('#status')).toHaveText('Pausiert')
  await expect(page.locator('#fast')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#work-ticks')).toHaveText('3/8')
  await expect(page.locator('#requisition')).toHaveText('60')
  await expect(page.locator('.journey strong')).toHaveText('Asterion → Helion')
  await expect(page.locator('.journey-state')).toContainText('1 Bodentrupp')
  await expect(page.locator('.journey progress')).toHaveJSProperty('value', 3250)
  await expect(page.locator('.fleet-target')).toHaveAccessibleName('Flotte nach Helion · 3 s')
}

test('Eine offene v1.0.0-Verlegung lässt sich reduzieren und per JSON übernehmen', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await chooseFile(page, press, await readFile('tests/fixtures/v1.0.0.json', 'utf8'))
    await press('#confirm-load')
    await expect(page.locator('#cargo-count')).toHaveText('2 an Bord')
    await press('#cargo-less')
    await press('#menu')
    const { data, save } = await exportJSON(page, press)
    expect(save.state.plan?.troopsToLoad).toBe(1)
    await press('#close')
    await press('#cancel-move')
    await press('#menu')
    const before = await stored(page)
    const excess = { ...save.state.plan, troopsToLoad: 3 }
    await chooseFile(page, press, JSON.stringify({ ...save, state: { ...save.state, plan: excess } }))
    await expect(page.locator('#confirm-load')).toBeHidden()
    await expect(page.locator('#file-result')).toContainText('Die aktuelle Partie bleibt erhalten')
    expect(await stored(page)).toBe(before)
    await chooseFile(page, press, data)
    await press('#confirm-load')
    await expect(page.locator('#cargo-ground')).toHaveText('1 bleibt auf Asterion')
    await expect(page.locator('#cargo-count')).toHaveText('1 an Bord')
    await press('#send-fleet')
    await expect(page.locator('#stock-troop')).toHaveText('× 1')
    await expect(page.locator('.journey-state')).toContainText('1 Bodentrupp · Wartet auf Fortsetzen')
  })
})

test('Autosave und JSON erhalten Bau, Fracht, Reise und den Bruchteil eines Ticks', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await expect(page.locator('#save-status')).toHaveText('Gespeichert')
    if (isMobile) await press('#fold')
    await press('#order-shipyard')
    await send(press, 'helion')
    await press('#fast')
    await press('#pause')
    await page.clock.fastForward(1625)
    await press('#menu')
    await checkLayout(page)
    const { data, save } = await exportJSON(page, press)
    expect(save.state).toMatchObject({ ticks: 3, remainderMs: 250, speed: 2, paused: false, lastDebitId: 1 })
    expect(save.state.flights[0]).toMatchObject({ to: 'helion', troops: 1, remainingMs: 4750 })
    expect(save.state.production.asterion.queue[0]?.elapsedTicks).toBe(3)
    expect(await stored(page)).toBe(data)
    await page.reload()
    await page.clock.runFor(64)
    await pausedTravel(page)
    await page.clock.fastForward(10000)
    await pausedTravel(page)
    await checkLayout(page)

    // Start another session with flight #1 on a different route, then load the download.
    await press('#menu')
    await press('#new-game')
    await press('#cancel-load')
    expect(await stored(page)).toBe(data)
    await press('#new-game')
    await press('#confirm-load')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#requisition')).toHaveText('100')
    await send(press, 'nivis')
    await expect(page.locator('.journey strong')).toHaveText('Asterion → Nivis')
    await press('#pause')
    await press('#menu')
    await chooseFile(page, press, data)
    await expect(page.locator('#save-review')).toBeVisible()
    await expect(page.locator('#review-summary')).toContainText('60 Requisition')
    await expect(page.locator('#status')).toHaveText('Läuft')
    await checkLayout(page)
    await press('#confirm-load')
    await expect(page.locator('#dialog')).toBeHidden()
    await page.clock.fastForward(60000)
    await pausedTravel(page)
    await page.locator('.fleet-target').press('Enter')
    await expect(page.locator('#summary-name')).toHaveText('Helion')
    await press('#pause')
    await page.clock.fastForward(2000)
    await page.clock.runFor(374)
    await expect(page.locator('.journey')).toHaveCount(1)
    await page.clock.runFor(1)
    await expect(page.locator('.journey')).toHaveCount(0)
    await expect(page.locator('#landing-reason')).toHaveText('1 Bodentrupp an Bord')
    await press('#pause')
    await press('#menu')
    const after = await exportJSON(page, press)
    expect(after.save.state.production.asterion.buildings).toEqual(['shipyard'])
    expect(after.save.state.production.asterion.queue).toEqual([])
    expect(after.save.state.requisition).toBe(60)
    expect(after.save.state.cargo.imperium.helion).toBe(1)
  })
})

test('Orbitbericht aus v1.9.0 bleibt bei der Migration von v3 auf v4 erhalten', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  const legacy = await readFile('tests/fixtures/v1.9.0.json', 'utf8')
  await openOffline(page, async () => {
    await press('#menu')
    await chooseFile(page, press, legacy)
    await press('#confirm-load')
    await page.reload()
    await expect(page.locator('#report-landing.risk')).toContainText('1 Trupp fehlt')
    await expect(page.locator('#resolve-battle')).toBeHidden()
    await page.clock.fastForward(60000)
    const upgraded = JSON.parse((await stored(page))!)
    expect(upgraded.version).toBe(4)
    const { rosters, chaosOrders, ...oldFields } = upgraded.state
    expect(oldFields).toEqual(JSON.parse(legacy).state)
    expect(chaosOrders).toBe(0)
    expect(rosters.varkos.imperium.troops).toEqual({ medium: 0, heavy: 0 })
    await press('#close-battle')
    await page.clock.runFor(64)
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#scale')).toHaveText('150 %')
    await expect(page.locator('#summary-name')).toHaveText('Varkos')
    await expect(page.locator('#landing-odds.risk')).toContainText('1 Trupp fehlt')
    if (isMobile) await press('#fold')
    await press('#roster')
    const site = page.locator('[data-site=varkos]')
    await expect(site.locator('.faction-tag.chaos')).toHaveText('Chaos')
    await expect(site.locator('.assessment')).toContainText('1 Trupp fehlt')
    if (isMobile) {
      for (const [width, height] of [[320, 568], [568, 320]] as const) {
        await page.setViewportSize({ width, height })
        await expect(site).toBeInViewport({ ratio: 1 })
      }
    }
    await checkLayout(page)
    await press('[data-site=varkos]')
    await expect(page.locator('#battle')).toBeHidden()
    await expect(page.locator('#land')).toBeEnabled()
    await expect(page.locator('#status')).toHaveText('Pausiert')
  })
})

test('Beschädigte, inkompatible und abgebrochene Importe lassen die laufende Partie intakt', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    const { data, save } = await exportJSON(page, press)
    await press('#close')
    await send(press, 'nivis')
    await press('#pause')
    await page.clock.fastForward(2000)
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
    await press('#menu')
    const before = await stored(page)
    for (const invalid of ['{', JSON.stringify({ ...save, version: 99 }),
      JSON.stringify({ ...save, state: { ...save.state, requisition: -1 } })]) {
      await chooseFile(page, press, invalid)
      await expect(page.locator('#file-result')).toContainText('Die aktuelle Partie bleibt erhalten')
      await expect(page.locator('#confirm-load')).toBeHidden()
      await expect(page.locator('#status')).toHaveText('Läuft')
      expect(await stored(page)).toBe(before)
      await checkLayout(page)
    }
    await chooseFile(page, press, data)
    await expect(page.locator('#confirm-load')).toBeInViewport({ ratio: 1 })
    await press('#cancel-load')
    expect(await stored(page)).toBe(before)
    await press('#close')
    await page.clock.fastForward(1000)
    await expect(page.locator('#status')).toHaveText('Läuft')
    await expect(page.locator('.journey progress')).toHaveJSProperty('value', 3000)
    await expect(page.locator('#save-status')).toHaveText('Gespeichert')
  })
})

test('Bei gesperrtem Browserspeicher bleiben Export und Import nutzbar', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Speicher blockiert', 'SecurityError') },
    })
  })
  await openOffline(page, async () => {
    if (isMobile) await page.setViewportSize({ width: 568, height: 320 })
    await expect(page.locator('#save-status')).toHaveText('Export nötig')
    await press('#fast')
    await press('#menu')
    await expect(page.locator('#save-hint')).toContainText('JSON exportieren')
    await expect(page.locator('#export-save')).toBeInViewport({ ratio: 1 })
    await checkLayout(page)
    const { data } = await exportJSON(page, press)
    await press('#close')
    await press('#normal')
    await press('#menu')
    await chooseFile(page, press, data)
    await expect(page.locator('#confirm-load')).toBeInViewport({ ratio: 1 })
    await checkLayout(page)
    await press('#confirm-load')
    await expect(page.locator('#fast')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#save-status')).toHaveText('Export nötig')
  })
})

test('Ein defekter Autosave bleibt bis zur ausdrücklichen Ersetzung erhalten', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await page.evaluate(key => localStorage.setItem(key, 'kaputt'), saveKey)
    await page.reload()
    await expect(page.locator('#save-status')).toHaveText('Export nötig')
    await press('#fast')
    expect(await stored(page)).toBe('kaputt')
    await press('#menu')
    await expect(page.locator('#save-hint')).toContainText('ungültig')
    const { data } = await exportJSON(page, press)
    await chooseFile(page, press, data)
    await expect(page.locator('#save-review')).toBeVisible()
    expect(await stored(page)).toBe('kaputt')
    await press('#confirm-load')
    await expect(page.locator('#save-status')).toHaveText('Gespeichert')
    expect(await stored(page)).toBe(data)
  })
})

test('Neuladen bewahrt den offenen Kontakt und danach den bereits ausgewerteten Bericht', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#pause')
    await page.clock.fastForward(300000)
    await expect(page.locator('#battle')).toHaveAttribute('data-phase', 'contact')
    await page.reload()
    await expect(page.locator('#battle')).toBeVisible()
    await expect(page.locator('#battle')).toHaveAttribute('data-phase', 'contact')
    await press('#resolve-battle')
    const result = await stored(page)
    await page.reload()
    await expect(page.locator('#battle')).toHaveAttribute('data-phase', 'report')
    await expect(page.locator('#resolve-battle')).toBeHidden()
    await expect(page.locator('#battle-orbit')).toHaveText('Chaos')
    await expect(page.locator('#battle-ground')).toHaveText('Imperium')
    await page.clock.fastForward(30000)
    expect(await stored(page)).toBe(result)
    await press('#close-battle')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await page.reload()
    await expect(page.locator('#battle')).toBeHidden()
    await expect(page.locator('#landing-status')).toHaveText('Chaos im Orbit')
  })
})
