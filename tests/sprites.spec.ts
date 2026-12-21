import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import type { ArtId } from '../src/data/addons/contract'
import { saveKey } from '../src/persistence/storage'
import { planetIds, worlds } from '../src/data/sector'
import { checkLayout, chooseWorld, openClassicOffline, openOffline, timedControls } from './browser'
import { checkLabels } from './readability'

interface SpriteUse {
  src: string
  width: number
  height: number
  transparentBorder: boolean
  visiblePixels: number
  targets: string[]
}

async function traceSprites(page: Page) {
  // Trace the real draw calls without adding a test API to the game.
  await page.addInitScript(() => {
    const images = new Map<HTMLImageElement, Omit<SpriteUse, 'targets'> & { canvases: Set<HTMLCanvasElement> }>()
    // Product and battle canvases are populated before they are attached to a panel.
    Object.assign(window, { spriteUses: () => [...images.values()].map(({ canvases, ...info }) => ({
      ...info, targets: [...canvases].map(c => {
        const panel = c.closest('[id]')?.id || 'offscreen'
        const fort = c.closest('.fort-title')?.querySelector('strong')
        return fort && c.isConnected ? panel + ' / ' + fort.textContent : panel
      }),
    })) })
    const canvas = CanvasRenderingContext2D.prototype
    const draw = canvas.drawImage
    canvas.drawImage = new Proxy(draw, {
      apply(target, ctx: CanvasRenderingContext2D, args) {
        const image = args[0]
        if (image instanceof HTMLImageElement) {
          if (!images.has(image)) {
            const { naturalWidth: width, naturalHeight: height } = image
            const probe = document.createElement('canvas')
            probe.width = width
            probe.height = height
            const pen = probe.getContext('2d')!
            Reflect.apply(draw, pen, [image, 0, 0])
            const pixels = pen.getImageData(0, 0, width, height).data
            let transparentBorder = true
            let visiblePixels = 0
            for (let y = 0; y < height; y++) {
              for (let x = 0; x < width; x++) {
                const alpha = pixels[4 * (y * width + x) + 3]!
                if (alpha > 0) visiblePixels++
                if (y && x && x < width - 1 && y < height - 1) continue
                if (alpha > 0) transparentBorder = false
              }
            }
            images.set(image, { src: image.src, width, height, transparentBorder, visiblePixels, canvases: new Set() })
          }
          images.get(image)!.canvases.add(ctx.canvas)
        }
        return Reflect.apply(target, ctx, args)
      },
    })
  })
  return () => page.evaluate(() => (window as Window & typeof globalThis & {
    spriteUses(): SpriteUse[]
  }).spriteUses())
}

async function source(file: string) {
  return 'data:image/webp;base64,' + await readFile('src/assets/sprites/' + file + '.webp', 'base64')
}

test('Jede Sektorwelt hat dasselbe eigene Motiv auf Karte und im ausgewählten Porträt', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  const snapshot = await traceSprites(page)
  await openOffline(page, async () => {
    await page.clock.runFor(64)
    if (isMobile) await press('#fold')
    const seen = new Set<string>()
    for (const id of planetIds) {
      await expect(page.locator('#name')).toHaveText(worlds[id].name)
      await press('#overview')
      await expect(page.locator('#portrait')).toBeVisible()
      const current = (await snapshot()).filter(entry => entry.targets.includes('portrait') && !seen.has(entry.src))
      const image = await source(id)
      expect(current.filter(entry => entry.src === image).length, id).toBe(1)
      const sprite = current.find(entry => entry.src === image)!
      expect(sprite.targets).toEqual(expect.arrayContaining(['map', 'mini']))
      expect(sprite.transparentBorder).toBe(true)
      expect([sprite.width, sprite.height]).toEqual(id === 'helion' ? [896, 560] : [504, 504])
      expect(sprite.visiblePixels).toBeGreaterThan(id === 'helion' ? 175000 : 150000)
      seen.add(image)
      await checkLayout(page)
      await press('#next')
    }
    await expect(page.locator('#name')).toHaveText('Asterion')
    await expect(page.locator('#status')).toHaveText('Pausiert')
  })
})

test('Werft, Garnison und Verteidigung folgen dem Bodenbesitzer und bleiben auf neutralen Welten neutral', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  const snapshot = await traceSprites(page)
  const buildings = async (side: ArtId, orbit: string, ground: string) => {
    await press('#manage')
    const uses = await snapshot()
    for (const id of ['shipyard', 'garrison']) {
      const file = side + '-' + id
      const src = await source(file)
      const use = uses.find(entry => entry.src === src)
      expect(use?.targets, file).toContain('order-' + id)
      expect(use, file).toMatchObject({ width: 288, height: 224, transparentBorder: true })
      expect(use?.visiblePixels, file).toBeGreaterThan(0)
      await expect(page.locator('#order-' + id + ' .product-art canvas')).toBeVisible()
    }
    for (const [layer, name] of Object.entries({ orbit, ground })) {
      const file = side + '-fort-' + layer
      const src = await source(file)
      const use = uses.find(entry => entry.src === src)
      expect(use?.targets, file).toEqual(expect.arrayContaining(['fort-panel / ' + name, 'fort-intel / ' + name]))
      expect(use, file).toMatchObject({ width: 156, height: 156, transparentBorder: true })
      expect(use?.visiblePixels, file).toBeGreaterThan(6000)
      const header = page.locator('#fort-panel .fort-title').filter({ hasText: name })
      await expect(header.locator('canvas')).toBeVisible()
    }
    await checkLayout(page)
    if (isMobile) {
      const viewport = page.viewportSize()!
      for (const width of [320, 360, 390, 430]) {
        await page.setViewportSize({ width, height: 568 })
        await checkLabels(page, '#fort-panel .fort-title strong')
        await checkLayout(page)
      }
      await page.setViewportSize(viewport)
    }
  }
  await openOffline(page, async () => {
    if (isMobile) await press('#fold')
    await buildings('imperium', 'Äther-Bastion', 'Kathedral-Bunker')
    await press('#next')
    await press('#manage')
    await expect(page.locator('#name')).toHaveText('Helion')
    await expect(page.locator('#buildings .product-art svg')).toHaveCount(2)
    await expect(page.locator('#buildings canvas')).toHaveCount(0)
    await expect(page.locator('#fort-panel .fort-title strong')).toHaveText(['Verlassene Ringwacht', 'Eisgewölbe'])
    expect((await snapshot()).some(use => use.targets.some(t => t.startsWith('fort-panel / ')))).toBe(false)
    await press('#next')
    await buildings('chaos', 'Höllenschlund-Plattform', 'Blutaltar-Bastion')
    if (isMobile) await press('#fold')
    await press('#faction-open')
    await press('[data-faction=pack-klans]')
    await press('[data-rival=chaos]')
    await press('#confirm-load')
    if (isMobile && !await page.locator('#manage').isVisible()) await press('#fold')
    await buildings('klans', 'Kralle & Schrottgeschütz', 'Kaltguss-Bollwerk')
  })
})

test('Die 22 Karten-, Orbit- und Bodengrafiken der klassischen Partie sind offline lesbar und richtig zugeordnet', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  const snapshot = await traceSprites(page)

  await openClassicOffline(page, async () => {
    await page.clock.runFor(64)
    const portrait = page.locator('#portrait')
    const signature = () => portrait.evaluate((c: HTMLCanvasElement) => c.toDataURL())
    const occupied = await signature()
    const home = await source('asterion')
    const target = await source('varkos')
    const initial = await snapshot()
    expect(initial.find(entry => entry.src === home)?.targets).toEqual(expect.arrayContaining(['map', 'mini', 'portrait']))
    expect(initial.find(entry => entry.src === target)?.targets).not.toContain('portrait')
    await chooseWorld(page, isMobile, 'Varkos')
    if (isMobile) await press('#fold')
    await press('#overview')
    await expect(portrait).toBeVisible()
    // The full disc occupies 72% of the 2:1 canvas height, even when object-fit crops its margins.
    const ratio = await portrait.evaluate(c => c.clientWidth / c.clientHeight)
    expect(ratio * .72 / 2).toBeLessThan(1)
    await expect(page.locator('#orbit-owner')).toHaveText('Chaos')
    await expect(page.locator('#ground-art')).toBeVisible()
    await expect(page.locator('#ground-building')).toHaveText('Garnison gebaut')
    await press('#manage')
    await expect(page.locator('#order-troop img')).toBeVisible()
    await expect(page.locator('#order-troop img')).toHaveAttribute('src', await source('chaos-infantry'))
    const chaos = await snapshot()
    for (const id of ['troop', 'garrison']) {
      const src = await source('chaos-' + id)
      expect(chaos.find(entry => entry.src === src)?.targets).toContain('ground-art')
      if (id === 'garrison') expect(chaos.find(entry => entry.src === src)?.targets).toContain('order-garrison')
    }
    await checkLayout(page)
    if (isMobile) await press('#fold')

    await chooseWorld(page, isMobile, 'Asterion')
    await press('#move')
    await expect(page.locator('#transfer-ship')).toBeVisible()
    await press('[data-planet=helion]')
    await press('#send-fleet')
    await page.clock.runFor(64)
    expect(await signature() === occupied).toBe(false)
    await expect(page.locator('#orbit-owner')).toHaveText('Frei')
    await press('#fast')
    await press('#pause')
    await page.clock.fastForward(40000)
    await expect(page.locator('.journey.chaos')).toBeVisible()
    await page.clock.fastForward(30000)
    await expect(page.locator('#battle')).toHaveAttribute('data-kind', 'orbit')
    await checkLayout(page)

    const uses = await snapshot()
    expect(uses).toHaveLength(22)
    const helion = await source('helion')
    expect(uses.find(entry => entry.src === helion)?.targets).toContain('target-art')
    for (const src of [home, target]) {
      const use = uses.find(entry => entry.src === src)
      expect(use).toMatchObject({ width: 504, height: 504, transparentBorder: true })
      expect(use?.visiblePixels).toBeGreaterThan(150000)
      expect(use?.visiblePixels).toBeLessThan(165000)
      expect(use?.targets).toEqual(expect.arrayContaining(['map', 'mini', 'portrait']))
      if (src === home) expect(use?.targets).toEqual(expect.arrayContaining(['origin-art', 'battle-art']))
      else expect(use?.targets).not.toContain('battle-art')
    }
    for (const side of ['imperium', 'chaos']) {
      for (const layer of ['orbit', 'ground']) {
        const src = await source(side + '-fort-' + layer)
        expect(uses.find(entry => entry.src === src)?.transparentBorder).toBe(true)
      }
      for (const view of ['orbit', 'map', 'troop', 'garrison', 'shipyard']) {
        const file = side + '-' + view
        const src = await source(file)
        const use = uses.find(entry => entry.src === src)
        expect(use?.transparentBorder, file).toBe(true)
        expect(use?.visiblePixels, file).toBeGreaterThan(0)
        if (view === 'troop' || view === 'garrison' || view === 'shipyard') {
          expect([use?.width, use?.height]).toEqual([view === 'troop' ? 256 : 288, 224])
          expect(use?.targets).not.toContain('battle-art')
          if (side === 'imperium' && view !== 'troop') expect(use?.targets).toContain('order-' + view)
          if (view === 'troop') expect(use?.targets).toContain('ground-art')
          continue
        }
        const map = view === 'map'
        expect([use?.width, use?.height]).toEqual(map ? [192, 120] : [448, 224])
        expect(use?.targets, file).toEqual(expect.arrayContaining(map ? ['offscreen'] : ['portrait', 'mini']))
        // Asterion was left without a defending fleet when the player departed.
        if (!map && side === 'imperium') {
          expect(use?.targets).toContain('transfer-ship')
          expect(use?.targets).not.toContain('battle-art')
        }
        if (!map && side === 'chaos') expect(use?.targets).toContain('battle-art')
      }
    }
  })
})

test('Nach Eroberung in v1.4.0 bleibt Varkos in Bericht, Porträt und Siegansicht die Vulkanwelt', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  const snapshot = await traceSprites(page)
  const save = await readFile('tests/fixtures/v1.4.0.json', 'utf8')
  await page.addInitScript(({ key, save }) => localStorage.setItem(key, save), { key: saveKey, save })
  await openOffline(page, async () => {
    await expect(page.locator('#battle-title')).toHaveText('Varkos erobert')
    await expect(page.locator('#ground-owner')).toHaveText('Imperium')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), saveKey)).toEqual(JSON.parse(save))
    await press('#close-battle')
    await expect(page.locator('#result-title')).toHaveText('Sieg')
    await page.clock.runFor(64)
    const uses = await snapshot()
    const varkos = await source('varkos')
    const asterion = await source('asterion')
    const views = ['portrait', 'mini', 'battle-art', 'result-art']
    expect(uses.find(entry => entry.src === varkos)?.targets).toEqual(expect.arrayContaining(views))
    const home = uses.find(entry => entry.src === asterion)
    expect(home?.targets).toContain('map')
    expect(home?.targets.filter(id => views.includes(id))).toEqual([])
    await checkLayout(page)
  })
})

test('Spielstand aus v1.3.0 zeigt Landung, eroberte Garnison und gespeicherten Bericht', async ({ page, isMobile }) => {
  const press = await timedControls(page, isMobile)
  const snapshot = await traceSprites(page)
  const pictures = async () => {
    const uses = await snapshot()
    const result: Record<string, string[]> = { attack: [], defense: [] }
    for (const file of ['imperium-troop', 'imperium-garrison', 'chaos-troop', 'chaos-garrison']) {
      const src = await source(file)
      const use = uses.find(entry => entry.src === src)
      for (const [id, files] of Object.entries(result)) {
        if (use?.targets.includes(id)) files.push(file)
      }
    }
    return result
  }

  await openOffline(page, async () => {
    await press('#menu')
    const chooser = page.waitForEvent('filechooser')
    await press('#import-save')
    await (await chooser).setFiles('tests/fixtures/v1.3.0.json')
    await press('#confirm-load')
    await expect(page.locator('#status')).toHaveText('Pausiert')
    if (isMobile) await press('#fold')
    await press('#overview')
    await expect(page.locator('#ground-art')).toBeInViewport()
    await expect(page.locator('#ground-count')).toHaveText('1 Bodentrupp')
    await expect(page.locator('#ground-owner')).toHaveText('Chaos')
    await expect(page.locator('#orbit-owner')).toHaveText('Imperium')
    await expect(page.locator('#landing-reason')).toHaveText('2 Bodentrupps an Bord')
    await checkLayout(page)
    await press('#land')
    await expect(page.locator('#battle-art')).toBeVisible()
    expect(await pictures()).toEqual({ attack: ['imperium-troop'], defense: ['chaos-troop', 'chaos-garrison'] })

    if (isMobile) {
      await page.setViewportSize({ width: 568, height: 320 })
      await page.clock.runFor(64)
      await expect(page.locator('#attack .force-art')).toBeInViewport({ ratio: 1 })
      await expect(page.locator('#defense .force-art')).toBeInViewport({ ratio: 1 })
    }
    await expect(page.locator('#resolve-battle')).toBeInViewport({ ratio: 1 })
    await checkLayout(page)
    await press('#resolve-battle')
    const victory = { attack: ['imperium-troop', 'imperium-garrison'], defense: [] }
    expect(await pictures()).toEqual(victory)
    await page.reload()
    await expect(page.locator('#battle-title')).toHaveText('Varkos erobert')
    await expect(page.locator('#garrison-control')).toHaveText('Chaos → Imperium')
    await expect(page.locator('#report-stationed')).toHaveText('1 Trupp am Boden')
    await expect(page.locator('#attack small')).toHaveText('1 von 2 verloren')
    expect(await pictures()).toEqual(victory)
    await expect(page.locator('#resolve-battle')).toBeHidden()
    await expect(page.locator('#attack strong')).toHaveText('1 Bodentrupp')
    await expect(page.locator('#defense strong')).toHaveText('0 Bodentrupps')
    await checkLayout(page)
  })
})
