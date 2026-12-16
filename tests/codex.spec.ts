import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { packs } from '../src/data/addons/registry'
import { classNames, unitStats } from '../src/data/classes'
import { codex } from '../src/data/codex'
import packet from '../src/data/vespera.json' with { type: 'json' }
import { saveKey } from '../src/persistence/storage'
import { checkLayout, openOffline, timedControls } from './browser'
import { inspectReader } from './codexLayout'

test('Archivbreiten von 320 bis 430 px bei 100 und 130 %', async ({ page, isMobile }) => {
  const full = process.env.KODEX_MOBIL === 'voll'
  test.setTimeout(full ? 360000 : 60000)
  const widths = full ? Array.from({ length: 111 }, (_, i) => 320 + i) : [320, 360, 390, 430]
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#archive-open')
    const samples = []
    for (const width of widths) samples.push(await inspectReader(page, width))
    const pages = samples.reduce((n, r) => n + r.pages, 0)
    const directories = samples.reduce((n, r) => n + r.directories, 0)
    expect(directories).toEqual(widths.length * 2)
    expect(pages).toEqual(directories * packet.entries.length)
    if (full) console.log({ pages, directories, minWidth: Math.min(...samples.map(r => r.minWidth)),
      minHeight: Math.min(...samples.map(r => r.minHeight)) })
  })
})

test('Alle Texte und Motive unabhängig vom aktiven Fraktionspaar', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#archive-open')
    const records = await page.locator('#archive-index button').evaluateAll(async rows => {
      const result = []
      for (const row of rows) {
        // Check the whole directory in one pass. Real touch navigation is exercised below.
        if (!(row instanceof HTMLButtonElement)) throw new Error('Ungültiger Verzeichniseintrag')
        row.click()
        const article = document.querySelector<HTMLElement>('.codex-page')!
        const text = (selector: string) => article.querySelector(selector)!.textContent
        const art = article.querySelector<HTMLImageElement>('.codex-art img')
        if (art) await art.decode()
        result.push({
          entry: {
            id: text('.codex-meta > span:last-child'), title: text('h3'), subtitle: text('.codex-subtitle'),
            category: article.dataset.category, faction: text('.faction-tag'),
            paragraphs: [...article.querySelectorAll('.codex-text p')].map(p => p.textContent),
            quote: text('blockquote'), source: text('figcaption'),
          },
          badge: !!article.querySelector('.faction-tag svg'),
          src: art && art.clientWidth > 0 && art.clientHeight > 0 ? art.src : null,
          facts: [...article.querySelectorAll('.codex-facts .folio-brief span')].map(s => s.textContent),
        })
      }
      return result
    })
    expect(records.map(r => r.entry)).toEqual(packet.entries)
    expect(records.every(r => r.badge)).toBe(true)
    const sprites = { ship: 'frigate', troop: 'infantry', elite: 'elite', walker: 'walker',
      cruiser: 'cruiser', battleship: 'battleship' }
    for (const [i, entry] of codex.entries()) {
      if (entry.category !== 'Einheit' && !(entry.category === 'Planet' && entry.planet)) continue
      const file = entry.category === 'Planet' ? entry.planet : packs[entry.army].art + '-' + sprites[entry.unit]
      const bytes = await readFile('src/assets/sprites/' + file + '.webp', 'base64')
      expect(records[i]!.src === 'data:image/webp;base64,' + bytes, entry.id + ' · ' + file).toBe(true)
      if (entry.category === 'Einheit') {
        const stats = unitStats(entry.army, entry.unit)
        expect(records[i]!.facts).toEqual([stats.cost + ' Req.', stats.ticks + ' Ticks', 'Stärke ' + stats.power,
          'Kontert ' + classNames[stats.strong], 'Schwach gegen ' + classNames[stats.weak]])
      }
    }
  })
})

test('Filtern, blättern und Querverweise halten Zeit und Spielstand unverändert', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
    await press('#pause')
    await page.clock.runFor(1250)
    await press('#menu')
    await press('#archive-open')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    const save = () => page.evaluate(key => localStorage.getItem(key), saveKey)
    const before = await save()
    expect(before).not.toBeNull()
    const title = page.locator('#codex-title')
    const count = page.locator('#codex-count')
    const faction = page.getByRole('combobox', { name: 'Fraktion', exact: true })
    const category = page.getByRole('combobox', { name: 'Kategorie', exact: true })
    await expect(count).toHaveText('1 von ' + packet.entries.length)
    await press('#codex-previous')
    await expect(title).toHaveText(packet.entries.at(-1)!.title)
    await press('#codex-next')
    await expect(title).toHaveText('Die Stille von Vespera')
    await faction.selectOption('Nietklans')
    await category.selectOption('Einheit')
    await expect(count).toHaveText('1 von 6')
    if (isMobile) await press('#codex-directory')
    await expect(page.locator('#archive-index button')).toHaveCount(6)
    await press('#archive-index [data-entry=KODEX-30]')
    await expect(title).toHaveText('Hochofen')
    await expect(count).toHaveText('6 von 6')
    await press('#codex-next')
    await expect(title).toHaveText('Klauber')
    await faction.selectOption('Subsektor')
    await expect(count).toHaveText('0 Treffer')
    await expect(page.locator('#codex-next')).toBeDisabled()
    await expect(page.locator('#codex-previous')).toBeDisabled()
    await checkLayout(page)
    await press('.codex-empty button')
    await expect(faction).toHaveValue('Alle')
    await expect(category).toHaveValue('Alle')
    await expect(page.locator('#archive-index button')).toHaveCount(packet.entries.length)
    await faction.selectOption('Nietklans')
    await category.selectOption('Planet')
    await expect(count).toHaveText('1 von 1')
    await expect(page.locator('#codex-next')).toBeDisabled()
    await expect(title).toHaveText('Nivis')
    await press('#archive-body .codex-link')
    await expect(page.locator('.folio-world .folio-title')).toHaveText('Nivis')
    await press('#archive-body .codex-link')
    await expect(title).toHaveText('Nivis')
    await press('#archive-tabs [data-section=classes]')
    await press('.regiment.imperium .codex-link')
    await expect(title).toHaveText('Lichtfalke')
    await page.clock.fastForward(60000)
    await press('#archive-close')
    await page.clock.runFor(40)
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#ticks')).toHaveText('1/10')
    expect(await save()).toBe(before)
  })
})

test('Verzeichnis, Titel und Konter bleiben bei 130 % Schrift bedienbar', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#archive-open')
    await page.evaluate(() => { document.documentElement.style.fontSize = '19.5px' })
    for (const width of isMobile ? [320, 360, 390, 430] : [1024, 1440]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 800 })
      if (isMobile) await press('#codex-directory')
      await checkLayout(page)
      await press('#archive-index [data-entry=KODEX-30]')
      await expect(page.locator('#codex-title')).toBeVisible()
      await checkLayout(page)
      const failures = await page.locator('#archive-index button').evaluateAll(rows => {
        const failed = []
        for (const row of rows) {
          const button = row as HTMLButtonElement
          button.click()
          const body = document.getElementById('archive-body')!
          const nodes = body.querySelectorAll('.codex-page, .codex-heading, .codex-text, .codex-facts, .codex-link')
          if (body.scrollWidth > body.clientWidth || body.clientHeight < 160 || body.scrollTop !== 0
            || [...nodes].some(node => node.scrollWidth > node.clientWidth)) failed.push(button.dataset.entry)
        }
        return failed
      })
      expect(failures, 'Breite ' + width).toEqual([])
    }
  })
})
