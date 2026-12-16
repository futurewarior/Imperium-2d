import { codex, codexCategories, codexFactions, filterCodex, originalCategories, topics, type CodexEntry } from '../data/codex'
import { relatedEntries } from '../data/codexRelations'
import type { Browse } from './economy'
import { codexBadge, codexPage } from './codexPage'
import { byId } from './dom'
import { el, link } from './folio'
import { icon } from './icons'

export function readingLink(entry: CodexEntry, read: (entry: CodexEntry) => void, label = 'Im Archiv lesen') {
  const button = link(label, () => read(entry), 'codex-link')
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
  const group = el('optgroup')
  group.label = 'Themen'
  group.append(...topics.map(name => new Option(name, name)))
  category.replaceChildren(...originalCategories.map(name => new Option(name, name)), group)
  let matches = codex
  let selected = codex[0]!
  const trail: { entry: CodexEntry, faction: string, category: string, scroll: number }[] = []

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

  function follow(entry: CodexEntry) {
    trail.push({ entry: selected, faction: faction.value, category: category.value, scroll: body.scrollTop })
    if (trail.length > codex.length) trail.shift()
    if (!matches.includes(entry)) reset()
    selected = entry
    refresh()
    body.focus({ preventScroll: true })
  }

  function back() {
    const origin = trail.pop()!
    selected = origin.entry
    faction.value = origin.faction
    category.value = origin.category
    refresh()
    body.scrollTop = origin.scroll
    body.focus({ preventScroll: true })
  }

  function present(entry: CodexEntry) {
    selected = entry
    toggleList(false)
    for (const row of list.querySelectorAll('button')) row.ariaPressed = String(row.dataset.entry === entry.id)
    count.textContent = (matches.indexOf(entry) + 1) + ' von ' + matches.length
    const page = codexPage(entry, browse)
    const origin = trail.at(-1)
    if (origin) {
      const returnLink = link('Zurück zu ' + origin.entry.id, back, 'codex-back')
      returnLink.prepend(icon('left'))
      page.prepend(returnLink)
    }
    const references = el('nav', 'codex-links')
    references.setAttribute('aria-label', 'Verwandte Einträge')
    references.append(el('h4', 'kicker', 'Weiterlesen'))
    for (const target of relatedEntries(entry)) {
      const button = link('', () => follow(target), 'codex-related')
      button.dataset.target = target.id
      button.append(el('span', 'codex-number', target.id.slice(-2)), el('span', '', target.title), icon('right'))
      references.append(button)
    }
    page.append(references)
    body.replaceChildren(page)
    body.scrollTop = 0
    reveal()
  }

  function rowFor(entry: CodexEntry) {
    const row = link('', () => {
      trail.length = 0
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
    trail.length = 0
    refresh()
  }

  function refresh() {
    matches = filterCodex(codexFactions[faction.selectedIndex]!, codexCategories[category.selectedIndex]!)
    const empty = !matches.length
    dialog.toggleAttribute('data-no-matches', empty)
    next.disabled = previous.disabled = matches.length <= 1
    directory.disabled = empty
    const directoryRows = document.createDocumentFragment()
    for (const [i, entry] of matches.entries()) {
      if (matches[i - 1]?.chapter !== entry.chapter) {
        directoryRows.append(el('h3', 'codex-chapter', entry.chapter.number + ' · ' + entry.chapter.title))
      }
      directoryRows.append(rowFor(entry))
    }
    list.replaceChildren(directoryRows)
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
    trail.length = 0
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
