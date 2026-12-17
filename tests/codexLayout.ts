import { expect, type Page } from '@playwright/test'
import packet from '../src/data/vespera.json' with { type: 'json' }

// Run all measurements for one width in the same browser task. This also catches
// overflows on the hidden part of the scrollable page and directory.
export async function inspectReader(page: Page, width: number) {
  await page.setViewportSize({ width, height: 568 })
  const results = await page.evaluate(({ width, ids }) => {
    const directory = document.getElementById('codex-directory')!
    const body = document.getElementById('archive-body')!
    const list = document.getElementById('archive-index')!
    const rows = [...list.querySelectorAll('button')]
    const stats = { pages: 0, directories: 0, minWidth: Infinity, minHeight: Infinity, issues: [] as string[] }
    let id = ''
    function report(problem: string) {
      stats.issues.push([width, document.documentElement.style.fontSize, id, problem].join(' · '))
    }
    function measure() {
      const controls = document.querySelectorAll<HTMLElement>('#archive :is(button,select)')
      for (const control of controls) {
        const rect = control.getBoundingClientRect()
        if (!rect.width || !rect.height) continue
        stats.minWidth = Math.min(stats.minWidth, rect.width)
        stats.minHeight = Math.min(stats.minHeight, rect.height)
        if (rect.left < -0.5 || rect.right > width + 0.5 || rect.width < 44 || rect.height < 44) {
          report('Touchziel ' + (control.id || control.textContent))
        }
      }
      const blocks = document.querySelectorAll('html,body,#archive,#archive header,#archive-game-title,#archive-tabs,#archive-index,'
        + '#archive-body,#codex-nav,#codex-tools,.codex-page,.codex-cover,.codex-heading,.codex-meta,.codex-facts,'
        + '.codex-citation,.codex-note,.codex-links,.codex-related,.codex-link,.codex-chapter,.codex-name')
      for (const block of blocks) {
        if (block.scrollWidth > block.clientWidth) report('Überlauf ' + (block.id || block.className))
      }
    }
    function checkWords(selector: string) {
      const range = document.createRange()
      for (const label of document.querySelectorAll(selector)) {
        const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (const word of node.textContent!.matchAll(/\p{L}{4,}/gu)) {
            range.setStart(node, word.index)
            range.setEnd(node, word.index + word[0].length)
            const lines = [...range.getClientRects()]
            if (lines.length > 1 && Math.abs(lines[0]!.y - lines.at(-1)!.y) > 1) report('Worttrennung ' + word[0])
          }
        }
      }
    }
    for (const size of [15, 19.5]) {
      document.documentElement.style.fontSize = size + 'px'
      id = 'Verzeichnis'
      rows[0]!.click()
      directory.click()
      if (innerWidth !== width || !list.clientHeight || body.clientHeight || rows.length !== ids.length) report('Verzeichnis')
      measure()
      checkWords('.codex-name,.codex-chapter')
      stats.directories++
      directory.click()
      for (const [i, row] of rows.entries()) {
        id = ids[i]!
        row.click()
        if (body.querySelector<HTMLElement>('.codex-page')?.dataset.record !== id
          || body.scrollTop !== 0 || body.clientHeight < 160) report('Lesefläche')
        measure()
        checkWords('.codex-heading,.codex-link,.codex-related,.codex-facts,.codex-note,.codex-citation,.codex-text')
        stats.pages++
      }
    }
    return stats
  }, { width, ids: packet.entries.map(e => e.id) })
  expect(results.issues, width + ' px').toEqual([])
  return results
}
