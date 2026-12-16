import { expect, test, type Page } from '@playwright/test'
import { codexCategories, codexFactions, filterCodex } from '../src/data/codex'
import { saveKey } from '../src/persistence/storage'
import { checkLayout, openOffline, timedControls } from './browser'

async function stored(page: Page) {
  const snapshot = await page.evaluate(key => localStorage.getItem(key), saveKey)
  if (snapshot === null) throw new Error('Automatischer Spielstand fehlt')
  expect(JSON.parse(snapshot)).toMatchObject({ version: 4, state: { paused: true } })
  return snapshot
}

test('Beide Filter ergeben im Browser dieselben Karten und Kapitel wie das Archiv', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#archive-open')
    const expected = codexFactions.flatMap(faction => codexCategories.map(category => {
      const entries = filterCodex(faction, category)
      return { faction, category, ids: entries.map(e => e.id), disabled: entries.length < 2,
        chapters: [...new Set(entries.map(e => e.chapter.number + ' · ' + e.chapter.title))] }
    }))
    const results = await page.evaluate(() => {
      const factions = document.querySelector<HTMLSelectElement>('#codex-faction')!
      const categories = document.querySelector<HTMLSelectElement>('#codex-category')!
      const next = document.querySelector<HTMLButtonElement>('#codex-next')!
      const rows = []
      for (const option of factions.options) {
        factions.value = option.value
        factions.dispatchEvent(new Event('change'))
        for (const item of categories.options) {
          categories.value = item.value
          categories.dispatchEvent(new Event('change'))
          const ids = [...document.querySelectorAll<HTMLElement>('#archive-index button')].map(b => b.dataset.entry)
          const chapters = [...document.querySelectorAll('.codex-chapter')].map(h => h.textContent)
          rows.push({ faction: factions.value, category: categories.value, ids, disabled: next.disabled, chapters })
        }
      }
      return rows
    })
    expect(results).toHaveLength(60)
    expect(results).toEqual(expected)
  })
})

test('Das Archiv verändert weder migrierte v1–v3-Spielstände noch bestehende v4-Partien', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    for (const file of ['v0.6.0', 'v1.0.0', 'v1.3.0', 'paket-c']) {
      await press('#menu')
      await page.locator('#save-file').setInputFiles('tests/fixtures/' + file + '.json')
      await press('#confirm-load')
      const before = await stored(page)
      await press('#menu')
      await press('#archive-open')
      await page.locator('#codex-category').selectOption('Schlacht')
      await press('#codex-next')
      await page.clock.fastForward(60000)
      await press('#archive-close')
      await expect(page.locator('#status')).toHaveText('Pausiert')
      expect(await stored(page), file).toBe(before)
    }
  })
})

test('Eine begonnene Bergung wartet im Archiv bis zum ausdrücklichen Fortsetzen', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
    await press('#menu')
    await page.locator('#save-file').setInputFiles('tests/fixtures/Wrackwelle-Nivis.json')
    await press('#confirm-load')
    await press('#focus-target')
    await press('[data-recover=b1]')
    await press('#orders-close')
    const before = await stored(page)
    await press('#menu')
    await press('#archive-open')
    await press('#archive-tabs [data-section=sector]')
    await press('.folio-sector > .codex-link')
    await expect(page.locator('#codex-title')).toHaveText('Die Große Bergung')
    await press('.codex-related[data-target=KODEX-40]')
    await expect(page.locator('.codex-note')).toContainText('Nietklans 9 Requisition')
    await checkLayout(page)
    await page.clock.fastForward(60000)
    await press('#archive-close')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    expect(await stored(page)).toBe(before)
    await expect(page.locator('#requisition')).toHaveText('50')
    await press('#pause')
    await page.clock.fastForward(3000)
    await expect(page.locator('#requisition')).toHaveText('59')
  })
})
