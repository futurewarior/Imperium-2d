import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { packs } from '../src/data/addons/registry'
import { classIds } from '../src/data/archetypes'
import { checkLayout, openOffline, timedControls } from './browser'
import { checkLabels } from './readability'

async function loadScenario(page: Page, press: Awaited<ReturnType<typeof timedControls>>) {
  await press('#menu')
  const chooser = page.waitForEvent('filechooser')
  await press('#import-save')
  await (await chooser).setFiles('tests/fixtures/paket-a.json')
  await press('#confirm-load')
}

test('Kreuzer und Läufer werden sofort bezahlt und in der Pause auch nach dem Laden nicht weitergebaut', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await loadScenario(page, press)
    if (isMobile) await press('#fold')
    await expect(page.locator('#order-cruiser')).toContainText('kontert Fregatte')
    await press('#order-cruiser')
    await press('#order-walker')
    await expect(page.locator('#requisition')).toHaveText('22')
    await expect(page.locator('#order-walker')).toContainText('Es fehlen 23 Requisition.')
    await page.reload()
    if (isMobile) await press('#fold')
    await page.clock.fastForward(25000)
    await expect(page.locator('#work-ticks')).toHaveText('0/9')
    await expect(page.locator('#requisition')).toHaveText('22')
    await press('#fast')
    await press('#pause')
    await page.clock.fastForward(4500)
    await expect(page.locator('#stock-cruiser')).toHaveText('× 2')
    await expect(page.locator('#work-ticks')).toHaveText('0/10')
    await page.clock.fastForward(5000)
    await press('#pause')
    await expect(page.locator('#stock-walker')).toHaveText('× 2')
    await expect(page.locator('#requisition')).toHaveText('32')
    await checkLayout(page)
  })
})

test('Alle 18 freigegebenen PNGs stimmen mit Produktion und Kodex überein', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
    for (const side of ['imperium', 'chaos', 'pack-klans'] as const) {
      await press('#faction-open')
      await press('[data-faction=' + side + ']')
      await press('[data-rival=' + (side === 'chaos' ? 'imperium' : 'chaos') + ']')
      await press('#confirm-load')
      if (isMobile && !await page.locator('#world-open').isVisible()) await press('#fold')
      await press('#world-open')
      await press('#archive-tabs [data-section=classes]')
      for (const id of classIds) {
        if (isMobile) await page.locator('#archive-entry').selectOption(id)
        else await press('#archive-index [data-entry=' + id + ']')
        const name = packs[side].units[id].name
        const file = name === 'Legionäre' ? 'legionaer'
          : name.toLowerCase().replace('ä', 'ae').replace('ß', 'ss').replace(' ', '-')
        const png = await readFile('assets/preview/' + file + '.png', 'base64')
        const card = page.locator('.regiment.' + side)
        await expect(card.locator('h4')).toHaveText(name)
        if (isMobile) {
          await checkLabels(page, '.regiment h4, .regiment > div p, .folio-brief span, .folio-title')
          await checkLayout(page)
        }
        // Compare decoded pixels in the actual offline build, including the alpha channel.
        const match = await card.locator('img').evaluate(async (img: HTMLImageElement, { id, png }) => {
          const order = document.querySelector<HTMLImageElement>('#order-' + id + ' img')
          if (!order || order.src !== img.src) return false
          const preview = new Image()
          preview.src = 'data:image/png;base64,' + png
          await Promise.all([img.decode(), preview.decode()])
          const pixels = (source: HTMLImageElement) => {
            const canvas = document.createElement('canvas')
            canvas.width = source.naturalWidth
            canvas.height = source.naturalHeight
            const ctx = canvas.getContext('2d')!
            ctx.drawImage(source, 0, 0)
            return ctx.getImageData(0, 0, canvas.width, canvas.height).data
          }
          if (img.naturalWidth !== preview.naturalWidth || img.naturalHeight !== preview.naturalHeight) return false
          const source = pixels(preview)
          const target = pixels(img)
          for (let i = 0; i < source.length; i += 4) {
            const alpha = source[i + 3]!
            if (alpha !== target[i + 3]) return false
            // Chromium rounds premultiplied edge colors differently for PNG and WebP.
            // Allow one step there, require exact RGB everywhere opaque.
            const premultiply = (v: number) => Math.round(v * alpha / 255)
            for (let j = i; j < i + 3; j++) {
              const diff = Math.abs(premultiply(source[j]!) - premultiply(target[j]!))
              if (diff > (alpha === 255 ? 0 : 1)) return false
            }
          }
          return true
        }, { id, png })
        expect(match, name).toBe(true)
      }
      await press('#archive-close')
    }
  })
})

test('Einheitenübersicht zeigt zwölf transparente Offline-Porträts samt Rolle und Konter', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#codex summary')
    for (const side of ['imperium', 'chaos']) {
      await press('[data-army=' + side + ']')
      const cards = page.locator('#class-cards .' + side)
      await expect(cards).toHaveCount(6)
      await expect(cards.first()).toContainText('gegen Schlachtschiff')
      await expect(cards.last()).toContainText('Gefährdet durch Infanterie')
      const valid = await cards.locator('img').evaluateAll(async images => Promise.all(images.map(async image => {
        if (!(image instanceof HTMLImageElement)) return false
        await image.decode()
        const canvas = document.createElement('canvas')
        const w = canvas.width = image.naturalWidth
        const h = canvas.height = image.naturalHeight
        const pen = canvas.getContext('2d')!
        pen.drawImage(image, 0, 0)
        const pixels = pen.getImageData(0, 0, w, h).data
        let solid = 0
        for (let i = 0; i < w * h; i++) {
          if (!pixels[i * 4 + 3]) continue
          if (i < w || i >= (h - 1) * w || i % w === 0 || i % w === w - 1) return false
          solid++
        }
        return solid > w * h * .09
      })))
      expect(valid).toEqual(Array(6).fill(true))
      await checkLayout(page)
    }
  })
})

test('Paket A · Moros von der Einschiffung über zwei Kräftevergleiche bis zum gespeicherten Bericht', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  const panel = page.locator('#comparison')
  const points = panel.locator('.counter-score strong')
  const sizeCheck = async () => {
    const sizes = isMobile ? [[320, 568], [568, 320], [390, 844]] as const : [[1024, 640], [1440, 900]] as const
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.clock.runFor(64)
      await checkLayout(page)
      if (await panel.isVisible()) {
        await expect(page.locator('#compare-close')).toBeInViewport({ ratio: 1 })
        if (isMobile && width <= 430) await checkLabels(page, '.counter-unit strong, .counter-unit small, .counter-unit span')
      }
    }
  }
  await openOffline(page, async () => {
    await loadScenario(page, press)
    await press('#move')
    await press('[data-planet=silex]')
    await press('#load-troops')
    await press('[data-load=troop-minus]')
    await press('[data-load=elite-minus]')
    await press('[data-load=walker-minus]')
    await expect(page.locator('#cargo-count')).toHaveText('2 an Bord')
    await press('[data-load=elite-plus]')
    await press('[data-load=walker-plus]')
    await expect(page.locator('#cargo-count')).toHaveText('4 an Bord')
    await expect(page.locator('#cargo-ground')).toContainText('1 bleibt auf Asterion')
    await sizeCheck()
    if (isMobile) {
      for (const [width, height] of [[320, 568], [568, 320], [390, 844]] as const) {
        await page.setViewportSize({ width, height })
        await page.clock.runFor(64)
        for (const id of ['#cancel-move', '#send-fleet', '#cargo-summary', '[data-load=walker-minus]']) {
          await expect(page.locator(id)).toBeInViewport({ ratio: 1 })
        }
      }
    }
    await press('#route-tactics')
    await press('#compare-ground')
    await expect(points).toHaveText(['12', '0'])
    await expect(panel).toContainText('Unverteidigt')
    await press('#compare-close')
    await press('#send-fleet')
    await page.clock.fastForward(11000)
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await press('#pause')
    await page.clock.fastForward(7000)
    await press('#pause')
    if (isMobile) await press('#fold')
    await press('#roster')
    await press('[data-site=silex]')
    await press('#move')
    await press('[data-planet=moros]')
    await expect(page.locator('#route-advice')).toContainText('Orbit 18:18 Pkt.')
    await expect(page.locator('#route-advice')).toContainText('Boden 21:18 Pkt.')
    await sizeCheck()
    if (isMobile) {
      await page.setViewportSize({ width: 568, height: 320 })
      await page.clock.runFor(64)
      for (const id of ['#route-tactics', '#send-fleet']) await expect(page.locator(id)).toBeInViewport({ ratio: 1 })
      await page.setViewportSize({ width: 390, height: 844 })
    }
    await press('#route-tactics')
    await expect(points).toHaveText(['18', '18'])
    await expect(panel).toContainText('Gleichstand · Angriff gewinnt')
    await expect(panel.locator('.counter-column.imperium [data-unit=ship]')).toContainText('Sterntorpedo')
    await expect(panel.locator('.counter-column.chaos [data-unit=battleship]')).toContainText('Schwach gegen Fregatte')
    await expect(panel.locator('.active-counter')).toHaveCount(6)
    await sizeCheck()
    await press('#compare-ground')
    await expect(points).toHaveText(['21', '18'])
    await expect(panel.locator('.counter-column.imperium [data-unit=elite]')).toContainText('+3 gegen Infanterie')
    await press('#compare-close')
    await press('#send-fleet')
    await press('#pause')
    await page.clock.fastForward(10000)
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await press('#battle-tactics')
    await expect(page.locator('#compare-tabs')).toBeHidden()
    await expect(points).toHaveText(['18', '18'])
    await press('#compare-close')
    await press('#resolve-battle')
    await expect(page.locator('#battle-title')).toHaveText('Orbit gesichert')
    await expect(page.locator('#battle-ground')).toContainText('Chaos')
    await press('#battle-tactics')
    await expect(panel.locator('.imperium [data-unit=battleship]')).toContainText('1 übrig · 0 verloren')
    await expect(panel.locator('.chaos [data-unit=battleship]')).toContainText('0 übrig · 1 verloren')
    await press('#compare-close')
    await press('#report-support')
    await press('#support-tactics')
    await expect(points).toHaveText(['21', '18'])
    await press('#compare-close')
    await press('#support-land')
    await expect(page.locator('#battle-text')).toContainText('21:18 Pkt.')
    await press('#resolve-battle')
    await page.reload()
    await expect(page.locator('#battle-title')).toHaveText('Moros erobert')
    await press('#battle-tactics')
    await expect(points).toHaveText(['21', '18'])
    await expect(panel.locator('.imperium [data-unit=walker]')).toContainText('1 übrig')
    await expect(panel.locator('.imperium [data-unit=elite]')).toContainText('2 verloren')
    await sizeCheck()
    await press('#compare-close')
    await press('#close-battle')
    await expect(page.locator('#status')).toHaveText('Pausiert')
  })
})
