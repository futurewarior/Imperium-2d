import { expect, test, type Page } from '@playwright/test'
import { checkLayout, chooseWorld, openOffline, timedControls } from './browser'

async function contact(page: Page, kind: 'orbit' | 'ground', title: string) {
  const modal = page.locator('#battle')
  await expect(modal).toBeVisible()
  await expect(modal).toHaveAttribute('data-kind', kind)
  await expect(modal).toHaveAttribute('data-phase', 'contact')
  await expect(modal).toHaveAccessibleName(title)
  await expect(page.locator('#status')).toHaveText('Pausiert')
  await expect(page.locator('#close-battle')).toBeHidden()
  await expect(page.locator('#resolve-battle')).toBeInViewport({ ratio: 1 })
  await checkLayout(page)
}

type Press = Awaited<ReturnType<typeof timedControls>>
type Waypoint = 'Helion' | 'Nivis'

async function reachVarkos(page: Page, press: Press, isMobile: boolean, waypoint: Waypoint, count: 1 | 2) {
  await page.clock.runFor(64)
  if (count === 2) {
    if (isMobile) await press('#fold')
    await press('#order-garrison')
    await press('#pause')
    await page.clock.fastForward(6000)
    await press('#order-troop')
    await page.clock.fastForward(4000)
    await press('#pause')
  }
  await press('#move')
  await press('[data-planet=' + waypoint.toLowerCase() + ']')
  await expect(page.locator('#load-troops')).toHaveAttribute('aria-pressed', 'false')
  await press('#load-troops')
  await expect(page.locator('#cargo-count')).toHaveText(count + ' an Bord')
  await checkLayout(page)
  await press('#send-fleet')
  await expect(page.locator('#stock-troop')).toHaveText('× 0')
  await expect(page.locator('.journey progress')).toBeInViewport({ ratio: 1 })
  await press('#pause')
  await page.clock.fastForward(waypoint === 'Helion' ? 8000 : 10000)
  await press('#pause')
  await page.clock.runFor(64)
  await chooseWorld(page, isMobile, waypoint)
  await expect(page.locator('#summary-owner')).toHaveText('Neutral')
  await expect(page.locator('#land')).toBeEnabled()
  await press('#move')
  await press('#cancel-move')
  await expect(page.locator('#land')).toBeEnabled()
  await press('#move')
  await press('[data-planet=varkos]')
  await expect(page.locator('#cargo-info')).toHaveText(count === 2 ? '2 Bodentrupps an Bord' : '1 Bodentrupp an Bord')
  await expect(page.locator('#load-troops')).toBeHidden()
  if (isMobile) {
    await page.setViewportSize(count === 2 ? { width: 320, height: 568 } : { width: 568, height: 320 })
    await page.clock.runFor(64)
  }
  await expect(page.locator('#send-fleet')).toBeInViewport({ ratio: 1 })
  await checkLayout(page)
  await press('#send-fleet')
  await press('#pause')
  if (waypoint === 'Helion') {
    await page.clock.fastForward(11000)
    await page.clock.runFor(999)
    await expect(page.locator('#battle')).toBeHidden()
    await page.clock.runFor(1)
  } else {
    // Even if a timer is delayed, stop at the very first encounter.
    await page.clock.fastForward(120000)
  }
}

async function secureOrbit(page: Page, press: Press, count: 1 | 2) {
  await contact(page, 'orbit', 'Orbitgefecht über Varkos')
  const balance = count === 2 ? '80' : '110'
  await expect(page.locator('#day')).toHaveText(count === 2 ? 'Tag 4' : 'Tag 2')
  await expect(page.locator('#ticks')).toHaveText(count === 2 ? '0/10' : '8/10')
  await expect(page.locator('#requisition')).toHaveText(balance)
  await expect(page.locator('#defense strong')).toHaveText('1 Raumschiff')
  await page.keyboard.press('Escape')
  await expect(page.locator('#battle')).toBeVisible()
  await press('#resolve-battle')
  await expect(page.locator('#battle-title')).toHaveText('Orbit gesichert')
  await expect(page.locator('#defense strong')).toHaveText('0 Raumschiffe')
  await expect(page.locator('#battle-orbit')).toHaveText('Imperium')
  await expect(page.locator('#battle-ground')).toHaveText('Chaos')
  await expect(page.locator('#resolve-battle')).toBeHidden()
  await page.keyboard.press('Escape')
  await page.clock.fastForward(60000)
  await expect(page.locator('#battle')).toHaveAttribute('data-phase', 'report')
  await expect(page.locator('#close-battle')).toBeInViewport({ ratio: 1 })
  await checkLayout(page)
  await press('#close-battle')
  await page.clock.fastForward(30000)
  await expect(page.locator('#battle')).toBeHidden()
  await expect(page.locator('#status')).toHaveText('Pausiert')
  await expect(page.locator('#requisition')).toHaveText(balance)
  await expect(page.locator('#summary-owner')).toHaveText('Chaos')
  await expect(page.locator('#target-goal')).toHaveText('Erobere')
  await expect(page.locator('#land')).toBeInViewport({ ratio: 1 })
  await checkLayout(page)
}

async function fightOnGround(page: Page, press: Press, isMobile: boolean, count: 1 | 2) {
  await press('#land')
  await contact(page, 'ground', 'Landung auf Varkos')
  await expect(page.locator('#attack strong')).toHaveText(count === 2 ? '2 Bodentrupps' : '1 Bodentrupp')
  await expect(page.locator('#defense strong')).toHaveText('1 Bodentrupp')
  await expect(page.locator('#battle-ground')).toHaveText('Chaos')
  await press('#resolve-battle')
  const owner = count === 2 ? 'Imperium' : 'Chaos'
  await expect(page.locator('#battle-title')).toHaveText(count === 2 ? 'Varkos erobert' : 'Landung gescheitert')
  await expect(page.locator('#battle-ground')).toHaveText(owner)
  await expect(page.locator('#battle-orbit')).toHaveText('Imperium')
  await checkLayout(page)
  await press('#close-battle')
  await page.clock.runFor(64)
  await expect(page.locator('#status')).toHaveText('Pausiert')
  await expect(page.locator('#summary-owner')).toHaveText(owner)
  await expect(page.locator('#target-goal')).toHaveText(count === 2 ? 'Halte' : 'Erobere')
  await expect(page.locator('.planet-target[aria-label^=Varkos]')).toHaveAttribute('data-owner', owner.toLowerCase())
  await expect(page.locator('#fleet-count')).toHaveText('1 Raumschiff im Orbit')
  if (count === 2) {
    if (isMobile) await press('#fold')
    await expect(page.locator('#order-shipyard')).toBeEnabled()
    await expect(page.locator('#stock-troop')).toHaveText('× 1')
  } else {
    await expect(page.locator('#land')).toBeDisabled()
    await expect(page.locator('#landing-reason')).toHaveText('Keine Bodentruppen an Bord.')
  }
  await checkLayout(page)
}

async function viaNeutral(page: Page, isMobile: boolean, waypoint: Waypoint, count: 1 | 2) {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await reachVarkos(page, press, isMobile, waypoint, count)
    await secureOrbit(page, press, count)
    await fightOnGround(page, press, isMobile, count)
  })
}

test('Über Helion mit zwei Trupps erst den Orbit und dann Varkos erobern', async ({ page, isMobile }) => {
  await viaNeutral(page, isMobile, 'Helion', 2)
})

test('Nach gescheiterter Landung hält das Imperium nur den Orbit', async ({ page, isMobile }) => {
  await viaNeutral(page, isMobile, 'Nivis', 1)
})

test('Chaos greift über Nivis an und landet erst nach bewusstem Fortsetzen', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#fast')
    await press('#pause')
    await page.clock.fastForward(40000)
    await expect(page.locator('.journey.chaos strong')).toHaveText('Varkos → Nivis')
    await expect(page.locator('.fleet-target')).toHaveAccessibleName('Chaos-Flotte nach Nivis · 4 s')
    await checkLayout(page)
    await page.clock.fastForward(5000)
    await expect(page.locator('.journey.chaos strong')).toHaveText('Nivis → Asterion')
    await press('#menu')
    await page.clock.fastForward(30000)
    await expect(page.locator('#dialog')).toBeHidden()
    await contact(page, 'orbit', 'Orbitgefecht über Asterion')
    await expect(page.locator('#day')).toHaveText('Tag 11')
    await expect(page.locator('#requisition')).toHaveText('200')
    await expect(page.locator('#attack .faction-tag')).toHaveText('Chaos')
    await expect(page.locator('#defense .faction-tag')).toHaveText('Imperium')
    await press('#resolve-battle')
    await expect(page.locator('#battle-orbit')).toHaveText('Chaos')
    await expect(page.locator('#battle-ground')).toHaveText('Imperium')
    await press('#close-battle')
    await page.clock.fastForward(30000)
    await expect(page.locator('#battle')).toBeHidden()
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#landing-status')).toHaveText('Chaos im Orbit')
    await expect(page.locator('#land')).toBeHidden()
    await press('#pause')
    await page.clock.fastForward(5000)
    await contact(page, 'ground', 'Landung auf Asterion')
    await press('#resolve-battle')
    await expect(page.locator('#battle-title')).toHaveText('Landung abgewehrt')
    await expect(page.locator('#battle-ground')).toHaveText('Imperium')
    await press('#close-battle')
    await expect(page.locator('#status')).toHaveText('Pausiert')
  })
})

test('Unverteidigtes Asterion verliert erst durch die Landung das Einkommen', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#move')
    await press('[data-planet=helion]')
    await press('#load-troops')
    await press('#send-fleet')
    await press('#pause')
    await page.clock.fastForward(110000)
    await contact(page, 'orbit', 'Orbitgefecht über Asterion')
    await expect(page.locator('#battle-orbit')).toHaveText('Unverteidigt')
    await press('#resolve-battle')
    await press('#close-battle')
    await expect(page.locator('#income')).toHaveText('+10 / Tag')
    await expect(page.locator('#summary-owner')).toHaveText('Imperium')
    await press('#pause')
    await page.clock.fastForward(10000)
    await contact(page, 'ground', 'Landung auf Asterion')
    await expect(page.locator('#defense strong')).toHaveText('0 Bodentrupps')
    await expect(page.locator('#requisition')).toHaveText('210')
    await press('#resolve-battle')
    await expect(page.locator('#battle-title')).toHaveText('Asterion verloren')
    await expect(page.locator('#battle-ground')).toHaveText('Chaos')
    await press('#close-battle')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    await expect(page.locator('#home-goal')).toHaveText('Erobere')
    await expect(page.locator('#summary-owner')).toHaveText('Chaos')
    await expect(page.locator('#order-shipyard')).toBeDisabled()
    await expect(page.locator('#income')).toHaveText('+0 / Tag')
    await press('#pause')
    await page.clock.fastForward(30000)
    await expect(page.locator('#day')).toHaveText('Tag 15')
    await expect(page.locator('#requisition')).toHaveText('210')
    await checkLayout(page)
  })
})
