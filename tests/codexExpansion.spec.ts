import { expect, test } from '@playwright/test'
import { scenarios } from '../src/data/scenarios'
import { phenomena } from '../src/data/anomalies'
import { checkLayout, openOffline, timedControls } from './browser'

test('Weiterlesen und Zurück stellen Filter, Position und Lesestelle wieder her', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
    await press('#menu')
    await press('#archive-open')
    await page.evaluate(() => { document.documentElement.style.fontSize = '19.5px' })
    const category = page.locator('#codex-category')
    const faction = page.locator('#codex-faction')
    const count = page.locator('#codex-count')
    const body = page.locator('#archive-body')
    await category.selectOption('Szenario')
    await faction.selectOption('Nietklans')
    await expect(count).toHaveText('1 von 1')
    const scroll = await body.evaluate(node => {
      node.scrollTop = node.scrollHeight
      return node.scrollTop
    })
    expect(scroll).toBeGreaterThan(0)
    await press('.codex-related[data-target=KODEX-08]')
    await expect(count).toHaveText('8 von 54')
    await expect(page.locator('#codex-title')).toHaveText('Nivis')
    await expect(category).toHaveValue('Alle')
    await checkLayout(page)
    await press('.codex-related[data-target=KODEX-53]')
    await expect(page.locator('.codex-back')).toHaveText('Zurück zu KODEX-08')
    await press('.codex-back')
    await press('.codex-back')
    await expect(count).toHaveText('1 von 1')
    await expect(faction).toHaveValue('Nietklans')
    await expect(category).toHaveValue('Szenario')
    await expect(page.locator('#codex-title')).toHaveText('Die Große Bergung')
    expect(await body.evaluate(node => node.scrollTop)).toBe(scroll)
    await expect(page.locator('.codex-back')).toHaveCount(0)
    await press('#archive-tabs [data-section=sector]')
    await press('.folio-sector .signals summary')
    await press('.folio-sector .signals .codex-link:first-of-type')
    await expect(page.locator('#codex-title')).toHaveText('Ätherböen und Funkschatten')
  })
})

test('Xenos und Grenzraum behalten ihr eigenes Archivwappen und ihre Zuordnung zum Subsektor', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#archive-open')
    const category = page.locator('#codex-category')
    const faction = page.locator('#codex-faction')
    await faction.selectOption('Xenos')
    await expect(page.locator('#archive-index .codex-name')).toHaveText([
      'Schalenläufer von Kor-Vael', 'Resonanz-Hüter von Thalass',
    ])
    await category.selectOption('Grenzraum')
    await faction.selectOption('Subsektor')
    await expect(page.locator('#codex-count')).toHaveText('1 von 6')
    for (const motif of ['shell', 'crystal', 'flotilla', 'relic', 'ferrum', 'ferrum']) {
      await expect(page.locator('.codex-meta .faction-tag')).toHaveText('Subsektor')
      await expect(page.locator('.codex-art .codex-mark')).toHaveAttribute('data-motif', motif)
      await expect(page.locator('.codex-page .codex-link, .codex-art img')).toHaveCount(0)
      await press('#codex-next')
    }
    await category.selectOption('Planet')
    await press('#codex-previous')
    await expect(page.locator('#codex-title')).toHaveText('Ferrum-IX')
    await expect(page.locator('.codex-note')).toContainText('außerhalb der 8 spielbaren Welten')
    await checkLayout(page)
  })
})

test('Überlieferung und Spielwerte für Kaltguss, Dorn und Schlachten bleiben unterscheidbar', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#archive-open')
    const open = async (id: string) => {
      if (isMobile) await press('#codex-directory')
      await press('#archive-index [data-entry=KODEX-' + id + ']')
    }
    const rule = page.locator('.codex-note')
    await open('05')
    await expect(rule).toContainText('Asterion und Karth')
    for (const id of ['08', '35', '53']) {
      await open(id)
      await expect(rule).toContainText('Nivis startet neutral')
      await expect(rule).toContainText('Varkos und Moros')
      await expect(rule).toContainText('Kreuzer und Schlachtschiff um 3 Ticks')
      await expect(rule).toContainText('Kreuzer und Elite')
    }
    await open('22')
    await expect(page.locator('.codex-facts')).toContainText('Kontert Schlachtschiff')
    await expect(page.locator('.codex-facts')).toContainText('Schwach gegen Kreuzer')
    await open('38')
    await expect(rule).toContainText('Orbitalanlage der Stufe III und einem Bunker der Stufe II')
    await open('51')
    await expect(rule).toContainText('Ringwache')
    await expect(rule).toContainText('+6 Requisition pro Tag')
    await checkLayout(page)
  })
})

test('Die drei Szenarien und Anomalien zeigen die tatsächlichen Regeln im Archiv', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#archive-open')
    const category = page.locator('#codex-category')
    await category.selectOption('Szenario')
    for (const mission of Object.values(scenarios)) {
      await expect(page.locator('#codex-title')).toHaveText(mission.name)
      await expect(page.locator('.codex-note p')).toHaveText(mission.objective)
      await expect(page.locator('.codex-seal svg')).toHaveCount(1)
      await checkLayout(page)
      await press('#codex-next')
    }
    await category.selectOption('Anomalie')
    for (const event of [phenomena.gale, phenomena.drift, phenomena.pressure]) {
      await expect(page.locator('.codex-note')).toContainText(event.effect)
      await expect(page.locator('.codex-seal')).toHaveText(event.symbol)
      await checkLayout(page)
      await press('#codex-next')
    }
  })
})
