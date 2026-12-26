import { expect, test, type Page } from '@playwright/test'
import type { Snapshot } from '../src/persistence/schema'
import { saveKey } from '../src/persistence/storage'
import { checkLayout, openOffline, timedControls } from './browser'
import { checkLabels } from './readability'

const saved = (page: Page): Promise<Snapshot> =>
  page.evaluate(key => JSON.parse(localStorage.getItem(key)!).state, saveKey)

async function load(page: Page, press: Awaited<ReturnType<typeof timedControls>>, file: string) {
  await press('#menu')
  await page.locator('#save-file').setInputFiles('tests/fixtures/' + file + '.json')
  await press('#confirm-load')
}

async function layouts(page: Page, mobile: boolean, labels: string) {
  const sizes = mobile ? [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [430, 932]] as const
    : [[1024, 640], [1440, 900]] as const
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await page.clock.runFor(64)
    await checkLabels(page, labels)
    for (const font of ['130%', '']) {
      await page.evaluate(size => { document.documentElement.style.fontSize = size }, font)
      await page.clock.runFor(64)
      await checkLayout(page)
    }
  }
}

test('UX · Teilversand vor und nach Zielwahl, Alle, Klassenladung und Neuladen', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await load(page, press, 'paket-a')
    await press('#move')
    const summary = page.locator('#ship-summary')
    await expect(summary).toContainText('9 ATK 24 LP')
    if (!await page.locator('#ship-picker').isVisible()) await press('#ship-toggle')
    await layouts(page, isMobile, '#ship-classes .load-row > span, #ships-left, #ship-summary .combat-stats')
    await press('[data-ship=cruiser-minus]')
    await expect(summary).toContainText('6 ATK 16 LP')
    await press('[data-ship=battleship-minus]')
    await expect(page.locator('[data-ship=ship-minus]')).toBeDisabled()
    await expect(page.locator('#embarking')).toHaveText('1 Raumschiff')
    await press('#ships-all')
    await expect(summary).toContainText('9 ATK 24 LP')
    await press('[data-planet=silex]')
    await expect(page.locator('#ship-toggle')).toHaveAttribute('aria-expanded', 'false')
    await press('[data-load=elite-plus]')
    await press('#ship-toggle')
    await press('[data-ship=cruiser-minus]')
    await expect(page.locator('#cargo-count')).toHaveText('1 an Bord')
    await layouts(page, isMobile, '#ship-classes .load-row > span, #ship-toggle, #ship-summary .combat-stats')
    await page.reload()
    await expect(summary).toContainText('6 ATK 16 LP')
    await expect(page.locator('#cargo-count')).toHaveText('1 an Bord')
    await press('#send-fleet')
    const state = await saved(page)
    expect(state.plan).toBeNull()
    expect(state.production.asterion.units.ship).toBe(1)
    expect(state.flights.at(-1)).toMatchObject({ to: 'silex', ships: 2, troops: 1,
      manifest: { fleet: { medium: 0, heavy: 1 }, troops: { medium: 1, heavy: 0 } } })
  })
})

test('UX · Orbitkontakt zeigt den tatsächlichen Rundenschaden vor der Bestätigung', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await load(page, press, 'Belagerung-von-Varkos')
    const original = await saved(page)
    await expect(page.locator('#attack')).toContainText('12 ATK 36 LP')
    await expect(page.locator('#siege-panel .fort-hp')).toContainText('7 ATK 26/26 LP')
    const preview = page.locator('#siege-forecast')
    await expect(preview).toContainText('Automatik')
    await press('#direct-siege')
    const select = page.locator('.siege-controls select')
    await select.nth(1).selectOption('fort')
    await select.last().selectOption('guard')
    await expect(preview.locator('.enemy-fire b')).toHaveText(['0 Schaden', '0 Schaden'])
    await select.last().selectOption('boost')
    await expect(page.locator('.skill-note')).toContainText('+2 Schaden je Einheit')
    await expect(preview.locator('.own-fire')).toContainText('12 ATK + 12 Impuls')
    await expect(preview.locator('.own-fire b')).toHaveText('24 Schaden')
    await expect(preview.locator('.enemy-fire b').last()).toHaveText('7 Schaden')
    await layouts(page, isMobile, '.siege-label, .round-forecast > div, .skill-note, .fort-hp .combat-stats')
    expect(await saved(page)).toEqual(original)
    await press('#play-siege')
    await expect(page.locator('#siege-panel .fort-hp')).toContainText('7 ATK 2/26 LP')
    await expect(preview).toContainText('Runde 2')
    await expect(select.last().locator('option')).toHaveCount(1)
    expect((await saved(page)).battle?.siege?.moves).toHaveLength(1)
    await page.reload()
    await expect(preview).toContainText('Runde 2')
    await expect(page.locator('#siege-panel .fort-hp')).toContainText('2/26 LP')
  })
})

test('UX · Flottengefecht zeigt ATK und LP jeder Klasse neben dem Einsatz', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await load(page, press, 'paket-b')
    await press('#direct-battle')
    await press('#skills [data-skill=boost]')
    await expect(page.locator('.squad[data-unit=battleship]').first()).toContainText('4 ATK · 10/10 LP')
    await expect(page.locator('#own-strike')).toContainText('+ 2 Impuls')
    await layouts(page, isMobile, '.squad strong, .squad span')
  })
})

test('UX · Warnung und Tooltips erklären Geschwindigkeit, Spieltag und Pausenstopp', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#faction-open')
    await press('[data-mode=fire]')
    await press('#confirm-load')
    await press('#pause')
    await page.clock.fastForward(25000)
    const note = page.locator('#warning-dialog #tick-help')
    await expect(note).toBeVisible()
    await expect(page.locator('#warning-effect')).toContainText('Neue Flüge von und nach dieser Welt dauern 1 Tick länger')
    await expect(note).toContainText('1 Tick = 1 Spieltakt (1 s bei 1×, 0,5 s bei 2×)')
    await expect(note).toContainText('10 Ticks = 1 Spieltag. Die Pause stoppt die Uhr.')
    const help = await note.innerText()
    for (const id of ['normal', 'fast', 'day-cycle', 'warning-effect', 'travel-time']) {
      expect(await page.locator('#' + id).getAttribute('title')).toContain(help)
    }
    const before = await saved(page)
    await layouts(page, isMobile, '#tick-help, #warning-dialog button')
    await press('#warning-accept')
    await page.clock.fastForward(5000)
    expect((await saved(page)).ticks).toBe(before.ticks)
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await press('#pause')
    await page.clock.fastForward(41000)
    // The landing and storm warning coincide at tick 60. The battle has priority.
    await expect(page.locator('#warning-dialog')).not.toBeVisible()
    await expect(page.locator('#battle-title')).toContainText('Helion')
    await press('#resolve-battle')
    await press('#close-battle')
    await expect(note).toBeVisible()
    const effect = page.locator('#warning-effect')
    await expect(effect).toContainText('Schmelzsturm')
    await expect(effect).toContainText('Ausbau auf Stufe II/III dauern 2 Ticks länger')
    await expect(effect).toContainText('Reparaturen ab Stufe II dauern 1 Tick länger')
    await expect(effect).toContainText('nur für neue Aufträge vor Ort')
    await layouts(page, isMobile, '#tick-help, #warning-effect .bulletin span, #warning-dialog button')
    await press('#warning-accept')
    await expect(page.locator('#status')).toHaveText('Pausiert')
  })
})
