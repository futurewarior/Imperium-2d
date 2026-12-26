import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { isSaveFile } from '../src/persistence/schema'
import { saveKey } from '../src/persistence/storage'
import { checkLayout, openClassicOffline, openOffline, timedControls } from './browser'
import { checkLabels } from './readability'

type Press = Awaited<ReturnType<typeof timedControls>>
const pick = (side: string, id: string) => '#arena-picks [data-side=' + side + '][data-unit=' + id + ']'
const own = (id: string) => pick('imperium', id)
const enemy = (id: string) => pick('chaos', id)
const guard = '#skills [data-skill=guard]'
const boost = '#skills [data-skill=boost]'

async function load(page: Page, press: Press) {
  await press('#menu')
  const chooser = page.waitForEvent('filechooser')
  await press('#import-save')
  await (await chooser).setFiles('tests/fixtures/paket-b.json')
  await press('#confirm-load')
  await expect(page.locator('#battle')).toHaveAttribute('data-phase', 'contact')
  await expect(page.locator('#status')).toHaveText('Pausiert')
}

async function saved(page: Page) {
  const json = await page.evaluate(key => localStorage.getItem(key), saveKey)
  const data: unknown = json && JSON.parse(json)
  if (!isSaveFile(data)) throw new Error('Ungültiger Autosave')
  return data
}

async function layout(page: Page, mobile: boolean) {
  for (const [width, height] of (mobile ? [[320, 568], [360, 640], [375, 667], [430, 932], [568, 320], [390, 844]] : [[1024, 640], [1440, 900]]) as [number, number][]) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => page.locator('#arena-art').evaluate((node: HTMLCanvasElement) =>
      Math.abs(node.width - node.clientWidth * Math.min(devicePixelRatio, 2)) <= 1
      && Math.abs(node.height - node.clientHeight * Math.min(devicePixelRatio, 2)) <= 1)).toBe(true)
    await checkLayout(page)
    if (mobile && width <= 430) await checkLabels(page, '.squad > div, #forecasts .strike > :is(strong, span, small)')
    const buttons = page.locator('#arena button')
    const orbit = await page.locator('#battle').getAttribute('data-kind') === 'orbit'
    expect(await buttons.count()).toBe(orbit ? 13 : 12)
    await expect(page.locator('#arena #retreat')).toHaveCount(orbit ? 1 : 0)
    expect(await buttons.evaluateAll(nodes => nodes.filter(button => {
      const area = button.getBoundingClientRect()
      const x = area.x + area.width / 2
      return !button.contains(document.elementFromPoint(x, area.top + 2))
        || !button.contains(document.elementFromPoint(x, area.bottom - 2))
    }).map(node => node.textContent))).toEqual([])
  }
}

async function finish(page: Page, press: Press) {
  await press('#arena-secondary')
  await press('#auto-accept')
  await expect(page.locator('#battle')).toHaveAttribute('data-phase', 'report')
  await expect(page.locator('#status')).toHaveText('Pausiert')
  await expect(page.locator('#arena')).toBeHidden()
  await expect(page.locator('#resolve-battle')).toBeHidden()
  await checkLayout(page)
}

test('Moros offline · Vorschau, simultane Salve, Export, Fortsetzung und separate Landung', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await load(page, press)
    const original = await saved(page)
    await press('#direct-battle')
    await press(own('ship'))
    await press(enemy('battleship'))
    await press(boost)
    await expect(page.locator('#own-strike')).toContainText('−7 LP')
    await expect(page.locator('#own-strike')).toContainText('2 + 3 Konter + 2 Impuls')
    await press(guard)
    await layout(page, isMobile)
    await expect(page.locator('#own-strike')).toContainText('−5 LP')
    await expect(page.locator('#enemy-strike')).toContainText('Geblockt')
    expect(await saved(page)).toEqual(original)
    await press('#play-round')
    await page.clock.runFor(385)
    await expect(page.locator('#arena')).toHaveAttribute('inert', '')
    const first = await saved(page)
    expect(first.version).toBe(4)
    expect(first.state).toEqual({ ...original.state, battle: {
      ...original.state.battle, orders: [{ source: 'ship', target: 'battleship', skill: 'guard' }],
    } })
    // Reload mid-animation. Neither elapsed wall time nor another render may apply a second hit.
    await page.reload()
    await expect(page.locator('#arena-round')).toHaveText('Runde 2/8')
    await expect(page.locator('#own-hp')).toHaveText('24 LP')
    await expect(page.locator('#enemy-hp')).toHaveText('19 LP')
    await expect(page.locator(guard)).toBeDisabled()
    await expect(page.locator(boost)).toBeDisabled()
    await press('#arena-help')
    const exported = page.waitForEvent('download')
    await press('#arena-export')
    expect(JSON.parse(await readFile(await (await exported).path(), 'utf8'))).toEqual(first)
    await press('#guide-close')
    await press('#arena-secondary')
    await press('#keep-playing')
    await page.clock.fastForward(80000)
    expect(await saved(page)).toEqual(first)
    await finish(page, press)
    await expect(page.locator('#battle-title')).toHaveText('Orbit gesichert')
    await expect(page.locator('#report-aboard')).toContainText('4 Trupps')
    await expect(page.locator('#battle-ground')).toHaveText('Chaos')
    await press('#battle-tactics')
    await expect(page.locator('#round-record article')).toHaveCount(6)
    await expect(page.locator('#round-record article').first()).toContainText('Manuell24 : 19 LP')
    await expect(page.locator('#round-record article').last()).toContainText('Auto')
    await expect(page.locator('#compare-score')).toContainText('Gleichstand')
    await expect(page.locator('#compare-units .imperium [data-unit=battleship]')).toContainText('1 übrig')
    await checkLayout(page)
    await press('#compare-close')
    await press('#report-support')
    await press('#support-land')
    await press('#direct-battle')
    await expect(page.locator('#arena-title')).toHaveText('Moros · Boden')
    await press(own('troop'))
    await press(enemy('walker'))
    await press(guard)
    await expect(page.locator('#own-strike')).toContainText('Melter 2 + 3 Konter')
    await layout(page, isMobile)
    await press('#play-round')
    await page.clock.runFor(850)
    await expect(page.locator('#own-hp')).toHaveText('32 LP')
    await finish(page, press)
    await expect(page.locator('#battle-ground')).toHaveText('Imperium')
    const victory = await saved(page)
    expect(victory.state).toMatchObject({ paused: true, ticks: original.state.ticks,
      requisition: original.state.requisition, owners: { moros: 'imperium' },
      battle: { kind: 'ground', report: { winner: 'imperium', survivors: 2 } } })
    await page.reload()
    await press('#battle-tactics')
    await expect(page.locator('#round-record article')).toHaveCount(5)
    await expect(page.locator('#round-record article').first()).toContainText('Infanterie → Läufer')
    await press('#compare-close')
    expect(await saved(page)).toEqual(victory)
    await press('#close-battle')
    await expect(page.locator('#status')).toHaveText('Pausiert')
  })
})

test('Anderes Ziel verändert den Ausgang · Ausfälle, Bericht und Transportverlust', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await load(page, press)
    await press('#direct-battle')
    await press(own('ship'))
    await press(enemy('ship'))
    await press('#play-round')
    await page.clock.fastForward(1000)
    await expect(page.locator(own('ship'))).toBeDisabled()
    await expect(page.locator('#enemy-hp')).toHaveText('22 LP')
    await finish(page, press)
    const { state } = await saved(page)
    expect(state.battle?.report).toMatchObject({ winner: 'chaos', cargoLost: 4, attackerLosses: 3 })
    await expect(page.locator('#report-cargo-loss')).toContainText('4')
    await expect(page.locator('#report-support')).toBeHidden()
    await press('#battle-tactics')
    await expect(page.locator('#round-record article')).toHaveCount(5)
    await expect(page.locator('#compare-score .chaos')).toHaveText('Chaos')
  })
})

test('Vollständig manuell bis zum Bericht · reduzierte Bewegung und Doppeltipps', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openOffline(page, async () => {
    await load(page, press)
    await press('#direct-battle')
    await press(boost)
    for (let turn = 1; turn <= 8; turn++) {
      await press('#play-round')
      await page.locator('#play-round').dispatchEvent('click')
      await page.clock.fastForward(650)
      const { state } = await saved(page)
      expect(state.battle?.orders).toHaveLength(turn)
      expect(state.battle?.orders).not.toContain('auto')
      if (state.battle?.report) break
      await expect(page.locator(boost)).toBeDisabled()
      await expect(page.locator('#arena-round')).toHaveText('Runde ' + (turn + 1) + '/8')
    }
    await expect(page.locator('#battle')).toHaveAttribute('data-phase', 'report')
    await expect(page.locator('#close-battle')).toBeVisible()
    await expect(page.locator('#status')).toHaveText('Pausiert')
  })
})

test('Asterion verteidigen · gleicher Trefferstand, getrennte Gleichstandsregeln', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openClassicOffline(page, async () => {
    await press('#fast')
    await press('#pause')
    await page.clock.fastForward(53000)
    for (const kind of ['orbit', 'ground'] as const) {
      await expect(page.locator('#battle')).toHaveAttribute('data-kind', kind)
      await expect(page.locator('#attack .faction-tag')).toHaveText('Chaos')
      await press('#direct-battle')
      await expect(page.locator('#arena-picks button')).toHaveCount(2)
      await expect(page.locator('#arena-picks button').first()).toHaveAttribute('data-side', 'imperium')
      await checkLayout(page)
      await press('#play-round')
      await page.clock.fastForward(1000)
      await press(boost)
      await press('#play-round')
      await page.clock.fastForward(1000)
      const { state } = await saved(page)
      expect(state.battle?.report).toMatchObject({ winner: kind === 'orbit' ? 'chaos' : 'imperium', survivors: 1 })
      await expect(page.locator('#battle-orbit')).toHaveText('Chaos')
      await expect(page.locator('#battle-ground')).toHaveText('Imperium')
      await press('#battle-tactics')
      await expect(page.locator('#compare-score')).toContainText('Gleichstand')
      await expect(page.locator('#round-record')).toContainText('0 : 0 LP')
      await press('#compare-close')
      await press('#close-battle')
      await page.clock.fastForward(10000)
      await expect(page.locator('#status')).toHaveText('Pausiert')
      await expect(page.locator('#battle')).toBeHidden()
      if (kind === 'orbit') {
        await press('#pause')
        await page.clock.fastForward(5000)
      }
    }
  })
})

test('Ohne Browserspeicher · JSON aus laufender Runde laden und weiterspielen', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Speicher blockiert', 'SecurityError') },
    })
  })
  await openOffline(page, async () => {
    await load(page, press)
    await press('#direct-battle')
    await press(guard)
    await press('#play-round')
    await page.clock.fastForward(1100)
    await expect(page.locator('#arena-help')).toHaveAccessibleName(/JSON-Export nötig/)
    await press('#arena-help')
    await expect(page.locator('#arena-save')).toContainText('Zugriff auf den Browserspeicher ist gesperrt')
    await expect(page.locator('#arena-save')).toContainText('JSON exportieren')
    await checkLayout(page)
    const exported = page.waitForEvent('download')
    await press('#arena-export')
    const file = await (await exported).path()
    await page.reload()
    await press('#menu')
    const chooser = page.waitForEvent('filechooser')
    await press('#import-save')
    await (await chooser).setFiles({ name: 'export.json', mimeType: 'application/json', buffer: await readFile(file) })
    await press('#confirm-load')
    await expect(page.locator('#arena-round')).toHaveText('Runde 2/8')
    await expect(page.locator(guard)).toBeDisabled()
    await expect(page.locator('#own-hp')).toHaveText('24 LP')
    await finish(page, press)
  })
})

test('Zurück vor Runde eins erhält den bisherigen automatischen Weg aus v2.0', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await load(page, press)
    const initial = await saved(page)
    await press('#direct-battle')
    await press(guard)
    await press('#arena-secondary')
    expect(await saved(page)).toEqual(initial)
    await press('#resolve-battle')
    await expect(page.locator('#battle-tactics')).toHaveText('Konter')
    await press('#battle-tactics')
    await expect(page.locator('#round-record')).toBeHidden()
    const { state } = await saved(page)
    expect(state.battle?.orders).toBeUndefined()
    expect(state.battle?.report).toMatchObject({ winner: 'imperium', survivors: 1 })
  })
})
