import { activeArmies, playerOf } from '../data/addons/registry'
import { classIds, classNames, type ClassId } from '../data/classes'
import { factions, planetIds, worlds, type Faction, type PlanetId } from '../data/sector'
import { codex, type CodexEntry } from '../data/codex'
import { dailyIncome } from '../sim/charters'
import type { GameState } from '../sim/state'
import { classPage, factionPage, sectorPage } from './archivePages'
import { codexReader, readingLink } from './codexReader'
import { byId } from './dom'
import { worldPage, worldRole, type Enact } from './economy'
import { factionTag } from './forces'
import { el, link } from './folio'

const groups = { library: 'Archiv', sector: 'Sektor', worlds: 'Welten', factions: 'Fraktionen', classes: 'Einheiten' }
type Section = keyof typeof groups

export function archivePanel(initial: GameState, pause: () => void, enact: Enact) {
  let state = initial
  let section: Section = 'sector'
  let world = state.selected
  let faction: Faction = playerOf(initial)
  let unit: ClassId = 'ship'
  const dialog = byId<HTMLDialogElement>('archive')
  const list = byId('archive-index')
  const body = byId('archive-body')
  const selector = byId<HTMLSelectElement>('archive-entry')
  const tabs = byId('archive-tabs')
  const status = byId('archive-receipt')

  const reader = codexReader(dialog, list, body, browse)

  function read(entry: CodexEntry) {
    reader.select(entry)
    show('library')
    body.focus({ preventScroll: true })
  }

  function browse(id: PlanetId) {
    world = id
    show('worlds')
  }

  function index<T extends string>(keys: readonly T[], active: T, title: (id: T) => string, pick: (id: T) => void,
    badge?: (id: T) => HTMLElement) {
    const rows = keys.map(id => {
      const row = link(title(id), () => pick(id))
      if (badge) row.replaceChildren(badge(id))
      row.setAttribute('aria-pressed', String(id === active))
      row.dataset.entry = id
      return row
    })
    list.replaceChildren(...rows)
    selector.replaceChildren(...keys.map(id => new Option(title(id), id, false, id === active)))
    const offset = (delta: number) => pick(keys[(keys.indexOf(active) + delta + keys.length) % keys.length]!)
    byId('archive-previous').onclick = () => offset(-1)
    byId('archive-next').onclick = () => offset(1)
    selector.onchange = () => pick(keys[selector.selectedIndex]!)
    const chosen = rows[keys.indexOf(active)]!
    if (chosen.offsetTop < list.scrollTop || chosen.offsetTop + chosen.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = chosen.offsetTop
    }
  }

  function show(next: Section, restoreScroll = false) {
    const scroll = body.scrollTop
    section = next
    dialog.dataset.section = next
    status.textContent = ''
    selector.style.removeProperty('color')
    for (const tab of tabs.querySelectorAll('button')) tab.ariaPressed = String(tab.dataset.section === next)
    byId('archive-bank').textContent = state.requisition.toLocaleString('de-AT') + ' Req.'
    byId('archive-income').textContent = '+' + dailyIncome(state) + ' / Tag'
    switch (next) {
      case 'library':
        reader.show()
        break
      case 'sector':
        list.replaceChildren()
        selector.replaceChildren()
        body.replaceChildren(sectorPage(state, browse, read))
        break
      case 'worlds': {
        index(planetIds, world, id => worlds[id].name, browse)
        const page = worldPage(state, world, enact, browse)
        const entry = codex.find(e => e.category === 'Planet' && e.planet === world)
        if (entry) page.append(readingLink(entry, read))
        body.replaceChildren(page)
        break
      }
      case 'factions':
        index<Faction>([...activeArmies(state), 'neutral'], faction, id => '[' + factions[id].short[0] + '] ' + factions[id].short,
          id => { faction = id; show('factions') }, factionTag)
        selector.style.color = factions[faction].color
        body.replaceChildren(factionPage(state, faction, browse))
        break
      case 'classes':
        index(classIds, unit, id => classNames[id], id => { unit = id; show('classes') })
        body.replaceChildren(classPage(state, unit, read))
        break
    }
    body.scrollTop = restoreScroll ? scroll : 0
  }

  for (const key of Object.keys(groups) as Section[]) {
    const tab = link(groups[key], () => show(key))
    tab.dataset.section = key
    tabs.append(tab)
  }
  function open(first: Section) {
    if (!state.paused) pause()
    // A contact can win the race with a tap and take over the screen.
    if (!state.paused || state.battle) return
    byId<HTMLDialogElement>('dialog').close()
    world = state.selected
    dialog.showModal()
    show(first)
  }

  byId('archive-open').onclick = () => open('library')
  byId('ledger-open').onclick = () => open('sector')
  byId('world-open').onclick = () => open('worlds')
  byId('archive-close').onclick = () => dialog.close()

  return (next: GameState, previous?: GameState) => {
    state = next
    if (!previous || previous.player !== state.player || previous.rival !== state.rival) faction = playerOf(state)
    if (!previous || previous.selected !== state.selected || state.owners !== previous.owners
      || state.charters !== previous.charters) {
      const label = worldRole(state, state.selected)
      byId('site-role').textContent = label
      if (dialog.open) {
        show(section, true)
        const entry = state.charters?.at(-1)
        if (entry) {
          status.replaceChildren(el('strong', '', worlds[entry.planet].name + ' · ' + worldRole(state, entry.planet)),
            ' · −' + ((previous?.requisition ?? state.requisition) - state.requisition) + ' Req.')
        }
      }
    }
  }
}
