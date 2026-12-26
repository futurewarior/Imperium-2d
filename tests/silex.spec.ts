import { expect, test } from '@playwright/test'
import { serialize } from '../src/persistence/format'
import { handleBattle } from '../src/sim/combat'
import { handleMovement } from '../src/sim/movement'
import { freshGame } from '../src/sim/state'
import { checkLayout, openOffline, timedControls } from './browser'
import { act, play, wait } from './scenario'

// Force only the opponent's choice of route. Travel, landing and save use the normal rules.
function landingOnSilex() {
  const start = freshGame({ version: '2.9.0', commit: 'test' })
  const move = handleMovement(start, { type: 'sendFleet' }, { from: 'moros', to: 'silex', ships: 1, troopsToLoad: 1 })
  if (!move.ok) throw new Error(move.reason)
  const orbit = act(move.state, play, wait(10000))
  const battle = handleBattle(orbit, { type: 'land', planet: 'silex' }, 'chaos')
  if (!battle.ok) throw new Error(battle.reason)
  return serialize(battle.state)
}

test('Silex · ein fremder Angriff auf den neutralen Bunker lässt nur Rest automatisch zu', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  await openOffline(page, async () => {
    await press('#menu')
    await page.locator('#save-file').setInputFiles({
      name: 'Silex.json', mimeType: 'application/json', buffer: Buffer.from(landingOnSilex()),
    })
    await press('#confirm-load')
    await expect(page.locator('#battle-title')).toContainText('Silex')
    await expect(page.locator('#siege-panel')).toContainText('Keine eigenen mobilen Einheiten')
    await expect(page.locator('#retreat')).toHaveCount(0)
    await expect(page.locator('#battle button:visible:enabled')).toHaveCount(1)
    await expect(page.locator('#resolve-battle')).toHaveAccessibleName('Rest automatisch')
    await checkLayout(page)
    await press('#resolve-battle')
    await expect(page.locator('#battle')).toHaveAttribute('data-phase', 'report')
  })
})
