import { expect, test } from '@playwright/test'
import { checkLayout, openOffline, timedControls } from './browser'
import { checkLabels } from './readability'

const names = { imperium: 'Imperium', chaos: 'Chaos', 'pack-klans': 'Nietklans' }
const matches = [
  ['chaos', 'pack-klans', 'Varkos'], ['imperium', 'pack-klans', 'Asterion'],
  ['pack-klans', 'imperium', 'Varkos'], ['pack-klans', 'chaos', 'Asterion'],
  ['imperium', 'chaos', 'Asterion'], ['chaos', 'imperium', 'Varkos'],
] as const

test('Alle sechs Paarungen starten pausiert mit genau zwei Seiten und überstehen den Neustart', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    const widths = [320, 360, 375, 381, 390, 430]
    for (const [i, [own, foe, home]] of matches.entries()) {
      if (isMobile) await page.setViewportSize({ width: widths[i]!, height: i === 0 ? 568 : 844 })
      await press('#faction-open')
      await press('[data-faction=' + own + ']')
      await expect(page.locator('#faction-choices button')).toHaveCount(3)
      await expect(page.locator('#rival-choices button:visible')).toHaveCount(2)
      await expect(page.locator('[data-rival=' + own + ']')).toBeHidden()
      await press('[data-rival=' + foe + ']')
      if (isMobile) await checkLabels(page, '#faction-choices strong, #rival-choices button')
      await expect(page.locator('#briefing')).toContainText('Halte ' + home)
      await checkLayout(page)
      await press('#confirm-load')
      await expect(page.locator('#name')).toHaveText(home)
      await expect(page.locator('body')).toHaveAttribute('data-opponent', foe)
      await page.reload()
      // The load event can precede sprite decoding and activation of the restored map.
      await page.locator('body:not([inert])').waitFor({ state: 'attached' })
      await expect(page.locator('body')).toHaveAttribute('data-player', own)
      await expect(page.locator('body')).toHaveAttribute('data-opponent', foe)
      await page.clock.runFor(64)
      await expect(page.locator('.planet-target')).toHaveCount(8)
      await expect(page.locator('#legend-own')).toHaveText(names[own])
      await expect(page.locator('#legend-enemy')).toHaveText(names[foe])
      await expect(page.locator('#status')).toHaveText('Pausiert')
      await expect(page.locator('#home-name')).toHaveText(home)
      await expect(page.locator('#target-name')).toHaveText(home === 'Varkos' ? 'Asterion' : 'Varkos')
      await checkLayout(page)
    }
  })
})

test('Schuldhallen, sechs eigene Modelle, Kodex und unveränderte Partie bei Abbruch', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#faction-open')
    await press('[data-faction=pack-klans]')
    await expect(page.locator('#briefing')).toContainText('Kielbrecher')
    await press('[data-rival=chaos]')
    await expect(page.locator('#briefing')).toContainText('Die Flotte der Schuldner')
    if (isMobile) for (const [width, height] of [[320, 568], [568, 320], [390, 844]] as const) {
      await page.setViewportSize({ width, height })
      await page.clock.runFor(64)
      await checkLayout(page)
    }
    await press('#confirm-load')
    if (isMobile) await press('#fold')
    await press('#world-open')
    await press('#choose-industry')
    await expect(page.locator('#archive-receipt')).toContainText('Schuldhallen')
    await press('#archive-tabs [data-section=factions]')
    await expect(page.locator('#archive-body')).toContainText('Du hältst Asterion und Karth')
    await press('#archive-tabs [data-section=classes]')
    await expect(page.locator('.regiment')).toHaveCount(2)
    await expect(page.locator('.regiment.pack-klans')).toContainText('Beißkiel')
    await expect(page.locator('.regiment.chaos')).toContainText('Dorn')
    await checkLayout(page)
    await press('#archive-close')
    await press('#order-garrison')
    await page.clock.fastForward(60000)
    await expect(page.locator('#work-ticks')).toHaveText('0/3')
    await press('#menu')
    await press('#codex summary')
    await expect(page.locator('#class-sides button')).toHaveText(['Nietklans', 'Chaos'])
    const units = page.locator('#class-cards .design.pack-klans')
    await expect(units.locator('strong')).toHaveText(['Beißkiel', 'Lastkran', 'Hochofen', 'Klauber', 'Pfandwacht', 'Kesselgänger'])
    await expect.poll(() => units.locator('img').evaluateAll(imgs =>
      imgs.filter(img => img instanceof HTMLImageElement && img.naturalWidth > 0).length)).toBe(6)
    await checkLayout(page)
    await press('#new-game')
    await expect(page.locator('[data-rival=chaos]')).toHaveAttribute('aria-pressed', 'true')
    await press('[data-rival=imperium]')
    await press('#cancel-load')
    await press('#close')
    await expect(page.locator('body')).toHaveAttribute('data-opponent', 'chaos')
    await press('#pause')
    await page.clock.fastForward(3000)
    await press('#pause')
    await expect(page.locator('#price-elite')).toContainText('30 Req.')
  })
})
