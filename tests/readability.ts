import { expect, type Page } from '@playwright/test'

// A container can fit even when "Schlachtschiff" or "10/10" breaks in two.
// Inspect the actual line boxes at normal size and with enlarged labels.
export async function checkLabels(page: Page, selector: string) {
  const issues = await page.locator(selector).evaluateAll(elements => {
    const labels = elements.filter((e): e is HTMLElement => e instanceof HTMLElement && !!e.offsetWidth)
    const original = labels.map(e => e.style.fontSize)
    const sizes = labels.map(e => parseFloat(getComputedStyle(e).fontSize))
    const errors: string[] = []
    const range = document.createRange()
    if (!labels.length) errors.push('Keine sichtbare Beschriftung')
    try {
      for (const scale of [1, 1.3]) {
        if (scale > 1) labels.forEach((e, i) => { e.style.fontSize = sizes[i]! * scale + 'px' })
        for (const label of labels) {
          const key = innerWidth + ' px · ' + scale + '× · ' + label.textContent
          if (label.clientWidth && label.scrollWidth > label.clientWidth + 1) errors.push('Überlauf ' + key)
          const texts = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
          for (let node = texts.nextNode(); node; node = texts.nextNode()) {
            const tokens = /\d+\/\d+|\+\s\d+\s(?:Konter|Impuls)|\d+\sPkt\.|\p{L}{4,}/gu
            for (const match of (node.textContent ?? '').matchAll(tokens)) {
              range.setStart(node, match.index)
              range.setEnd(node, match.index + match[0].length)
              const boxes = [...range.getClientRects()].filter(r => r.width > 0)
              if (boxes.some(r => r.top > boxes[0]!.top + 1)) errors.push('Umbruch ' + match[0] + ' · ' + key)
            }
          }
        }
      }
    } finally {
      labels.forEach((e, i) => { e.style.fontSize = original[i]! })
    }
    return errors
  })
  expect(issues, selector).toEqual([])
}
