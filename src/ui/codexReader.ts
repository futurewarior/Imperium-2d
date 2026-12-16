import { codex, codexCategories, codexFactions, filterCodex, type CodexEntry } from '../data/codex'
import type { Browse } from './economy'
import { codexBadge, codexPage } from './codexPage'
import { byId } from './dom'
import { el, link } from './folio'
import { icon } from './icons'

export function readingLink(entry: CodexEntry, read: (entry: CodexEntry) => void) {
  const button = link('Im Archiv lesen', () => read(entry), 'codex-link')
  button.prepend(icon('book'))
  button.setAttribute('aria-label', entry.title + ' im Archiv lesen')
  return button
}

// Selection, filters and list position belong only to the open reader, never to a save.
export function codexReader(dialog: HTMLDialogElement, list: HTMLElement, body: HTMLElement, browse: Browse) {
  const faction = byId<HTMLSelectElement>('codex-faction')
  const category = byId<HTMLSelectElement>('codex-category')
  const previous = byId<HTMLButtonElement>('codex-previous')
  const next = byId<HTMLButtonElement>('codex-next')
  const directory = byId<HTMLButtonElement>('codex-directory')
  const count = byId('codex-count')
  faction.replaceChildren(...codexFactions.map(name => new Option(name, name)))
  category.replaceChildren(...codexCategories.map(name => new Option(name, name)))
  let matches = codex
  let selected = codex[0]!

  function toggleList(open: boolean) {
    dialog.toggleAttribute('data-directory', open)
    directory.setAttribute('aria-expanded', String(open))
    directory.querySelector('span')!.textContent = open ? 'Zum Text' : 'Verzeichnis'
    if (open) reveal()
  }

  function reveal() {
    const chosen = list.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    if (!chosen) return
    if (chosen.offsetTop < list.scrollTop) list.scrollTop = chosen.offsetTop
    else if (chosen.offsetTop + chosen.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = chosen.offsetTop + chosen.offsetHeight - list.clientHeight
    }
  }

  function present(entry: CodexEntry) {
    selected = entry
    toggleList(false)
    for (const row of list.querySelectorAll('button')) row.ariaPressed = String(row.dataset.entry === entry.id)
    count.textContent = (matches.indexOf(entry) + 1) + ' von ' + matches.length
    body.replaceChildren(codexPage(entry, browse))
    body.scrollTop = 0
    reveal()
  }

  function rowFor(entry: CodexEntry) {
    const row = link('', () => {
      present(entry)
      if (!list.clientWidth) body.focus({ preventScroll: true })
    })
    row.dataset.entry = entry.id
    row.append(el('span', 'codex-number', entry.id.slice(-2)), codexBadge(entry), el('span', 'codex-name', entry.title))
    return row
  }

  function reset() {
    faction.selectedIndex = category.selectedIndex = 0
  }

  function show() {
    matches = filterCodex(codexFactions[faction.selectedIndex]!, codexCategories[category.selectedIndex]!)
    const empty = !matches.length
    dialog.toggleAttribute('data-no-matches', empty)
    next.disabled = previous.disabled = matches.length <= 1
    directory.disabled = empty
    list.replaceChildren(...matches.map(rowFor))
    if (empty) {
      toggleList(false)
      count.textContent = '0 Treffer'
      const note = el('div', 'codex-empty')
      note.append(icon('book'), el('h3', '', 'Kein Eintrag gefunden'),
        el('p', '', 'Für diese Kombination aus Fraktion und Kategorie gibt es keinen Eintrag.'),
        link('Filter zurücksetzen', () => {
          reset()
          show()
          faction.focus()
        }, 'brass'))
      body.replaceChildren(note)
      body.scrollTop = 0
      return
    }
    present(matches.includes(selected) ? selected : matches[0]!)
  }

  function turn(delta: number) {
    if (matches.length < 2) return
    present(matches[(matches.indexOf(selected) + delta + matches.length) % matches.length]!)
  }

  faction.onchange = category.onchange = show
  previous.onclick = () => turn(-1)
  next.onclick = () => turn(1)
  directory.onclick = () => toggleList(!dialog.hasAttribute('data-directory'))
  return {
    show,
    select(entry: CodexEntry) {
      reset()
      selected = entry
    },
  }
}
