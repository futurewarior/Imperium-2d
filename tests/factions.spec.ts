import { expect, test, type Page } from '@playwright/test'
import { checkLayout, openOffline, timedControls } from './browser'

type Press = Awaited<ReturnType<typeof timedControls>>

async function load(page: Page, press: Press, file: string, short: string, rival: string) {
  await press('#menu')
  await page.locator('#save-file').setInputFiles('tests/fixtures/' + file + '.json')
  await expect(page.locator('#review-summary .faction-tag')).toHaveText([short, rival])
  await press('#confirm-load')
  await expect(page.locator('#status')).toHaveText('Pausiert')
  await expect(page.locator('#owner')).toContainText(short)
}

test('Fraktionswahl in Pause, Chaos-Aufträge und Kodex, danach Rückkehr zu v4 aus Paket C', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await press('#new-game')
    await press('[data-faction=chaos]')
    await expect(page.locator('#briefing')).toContainText('Varkos und Moros')
    await expect(page.locator('#briefing')).toContainText('Erobere Asterion')
    await press('#cancel-load')
    await press('#close')
    await expect(page.locator('#name')).toHaveText('Asterion')
    await press('#pause')
    await press('#faction-open')
    await page.clock.fastForward(30000)
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#requisition')).toHaveText('100')
    await expect(page.locator('[data-faction=imperium]')).toHaveAttribute('aria-pressed', 'true')
    await press('[data-faction=chaos]')
    const sizes = isMobile ? [[320, 568], [568, 320], [390, 844]] as const : [[1024, 640], [1440, 900]] as const
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.clock.runFor(64)
      await checkLayout(page)
    }
    await press('#confirm-load')
    await expect(page.locator('#name')).toHaveText('Varkos')
    await expect(page.locator('#owner')).toContainText('Chaos')
    await expect(page.locator('#home-name')).toHaveText('Varkos')
    await expect(page.locator('#target-name')).toHaveText('Asterion')
    await press('#focus-target')
    await page.clock.runFor(80)
    await expect(page.locator('[data-highlighted=true]')).toHaveAccessibleName('Asterion auswählen')
    await press('#focus-target')
    if (isMobile) await press('#fold')
    await expect(page.locator('#price-elite')).toContainText('34 Req.')
    await press('#order-elite')
    await expect(page.locator('#requisition')).toHaveText('66')
    await page.reload()
    if (isMobile) await press('#fold')
    await page.clock.fastForward(60000)
    await expect(page.locator('#work-ticks')).toHaveText('0/6')
    await press('#world-open')
    await press('#choose-industry')
    await expect(page.locator('#archive-receipt')).toContainText('Rissschmiede')
    await press('#archive-tabs [data-section=classes]')
    await expect(page.locator('.regiment').first()).toContainText('Dorn')
    await press('#archive-tabs [data-section=factions]')
    await expect(page.locator('#archive-body')).toContainText('Du führst Varkos')
    await checkLayout(page)
    await press('#archive-tabs [data-section=sector]')
    await press('[data-site=asterion]')
    await expect(page.locator('#archive-body')).toContainText('Fluttürme')
    await expect(page.locator('#choose-industry')).toHaveCount(0)
    await press('#archive-close')
    await press('#pause')
    await page.clock.fastForward(6000)
    await press('#pause')
    await expect(page.locator('#stock-elite')).toHaveText('× 1')
    await load(page, press, 'paket-c', 'Imperium', 'Chaos')
    await expect(page.locator('#home-name')).toHaveText('Asterion')
    await expect(page.locator('#target-name')).toHaveText('Varkos')
    await checkLayout(page)
  })
})

const advances = [
  { file: 'paket-d', side: 'chaos', name: 'Chaos', origin: 'Helion', travel: 8000 },
  { file: 'nietklans', side: 'pack-klans', name: 'Nietklans', origin: 'Nivis', travel: 10000 },
] as const

async function duel(page: Page, press: Press, squad: typeof advances[number], own: string, enemy: string) {
  await press('#direct-battle')
  await expect(page.locator('#own-standard strong')).toContainText(squad.name)
  await expect(page.locator('#enemy-standard strong')).toContainText('Imperium')
  await press('#arena-picks [data-side=' + squad.side + '][data-unit=' + own + ']')
  await press('#arena-picks [data-side=imperium][data-unit=' + enemy + ']')
  await press('#skills [data-skill=guard]')
  if (squad.side === 'pack-klans') {
    await expect(page.locator('#own-strike')).toContainText(own === 'cruiser' ? 'Schleppfeld' : 'Brechhammer')
    await expect(page.locator('#own-strike')).toContainText('+ 3 Konter')
  }
  await checkLayout(page)
  await press('#play-round')
  await page.clock.runFor(850)
  await expect(page.locator('#battle')).toHaveAttribute('data-phase', 'report')
  await expect(page.locator('#status')).toHaveText('Pausiert')
  await checkLayout(page)
}

for (const squad of advances) test(squad.name + ' · von ' + squad.origin + ' bis zur Landung auf Asterion', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await load(page, press, squad.file, squad.name, 'Imperium')
    await expect(page.locator('#name')).toHaveText(squad.origin)
    await press('#move')
    await press('[data-planet=asterion]')
    await press('#load-troops')
    await expect(page.locator('#cargo-count')).toHaveText('2 an Bord')
    await press('#send-fleet')
    await press('#pause')
    await page.clock.fastForward(squad.travel)
    await duel(page, press, squad, 'cruiser', 'ship')
    await expect(page.locator('#battle-title')).toHaveText('Orbit gesichert')
    await expect(page.locator('#battle-ground')).toHaveText('Imperium')
    await press('#battle-tactics')
    await expect(page.locator('#round-record article')).toHaveCount(1)
    await press('#compare-close')
    await press('#close-battle')
    await expect(page.locator('#campaign-result')).toBeHidden()
    await press('#land')
    await duel(page, press, squad, 'elite', 'troop')
    await press('#close-battle')
    await expect(page.locator('#result-title')).toHaveText('Sieg')
    await expect(page.locator('#result-text')).toContainText('Asterion')
    await page.reload()
    await expect(page.locator('#result-title')).toHaveText('Sieg')
    await checkLayout(page)
  })
})
