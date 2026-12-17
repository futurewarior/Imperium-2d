import { modeName } from '../data/scenarios'
import { playerOf, rivalOf, type Session } from '../data/addons/registry'
import { factionTag } from './forces'
import { factionPicker } from './factions'
import { worlds } from '../data/sector'
import { downloadSave, readSave } from '../persistence/files'
import type { SaveStatus } from '../persistence/storage'
import { dayOf } from '../sim/clock'
import { startGame, initialState, type BuildInfo, type GameState } from '../sim/state'
import { byId } from './dom'
import { globe } from './folio'
import { icon } from './icons'

const hints = {
  saved: 'Automatisch in diesem Browser gespeichert. Per JSON überträgst du die Partie auf ein anderes Gerät oder in die Offline-Version.',
  unavailable: 'Automatisches Speichern ist nicht verfügbar. Sichere deinen Spielstand über „JSON exportieren“.',
  invalid: 'Der lokale Spielstand ist ungültig oder inkompatibel. Er bleibt erhalten. Sichere diese Partie per JSON.',
  conflict: 'Der lokale Spielstand wurde in einem anderen Fenster geändert. Sichere diese Partie per JSON.',
} satisfies Record<SaveStatus, string>

export function savePanel(build: BuildInfo, prepareRestart: () => Session | null, snapshot: () => GameState, restore: (state: GameState, restart: boolean) => void) {
  const menu = byId<HTMLDialogElement>('dialog')
  byId('game-title').before(globe('varkos'))
  byId('offline-transfer').hidden = location.protocol !== 'file:'
  const indicator = byId('save-status')
  const hint = byId('save-hint')
  const input = byId<HTMLInputElement>('save-file')
  const pick = byId<HTMLButtonElement>('import-save')
  const result = byId('file-result')
  const review = byId('save-review')
  const title = byId('review-title')
  const confirm = byId<HTMLButtonElement>('confirm-load')
  let pending: { state: GameState, restart: boolean } | null = null
  let request = 0
  const choose = factionPicker((id, rival, mode, storms) => {
    if (!pending?.restart) return
    pending.state = startGame(build, mode, storms, id, rival)
    describe(pending.state)
  })

  function status(value: SaveStatus) {
    if (indicator.dataset.status === value) return
    const saved = value === 'saved'
    indicator.dataset.status = hint.dataset.status = value
    indicator.replaceChildren(icon(saved ? 'check' : 'warning'), saved ? 'Gespeichert' : 'Export nötig')
    indicator.title = hint.textContent = hints[value]
    const help = byId('arena-help')
    help.classList.toggle('export-needed', !saved)
    help.textContent = saved ? '?' : 'JSON!'
    help.setAttribute('aria-label', saved ? 'Rundenregeln und Spielstand' : 'JSON-Export nötig · Rundenregeln und Spielstand')
    byId('arena-save').textContent = saved ? 'Bestätigte Runden werden automatisch gespeichert.' : hints[value]
  }

  function feedback(message = '', error = false) {
    result.classList.toggle('error', error)
    result.textContent = message
  }

  function clear() {
    request++
    pending = null
    menu.removeAttribute('data-picking')
    byId('recruit').hidden = review.hidden = true
    input.value = ''
    feedback()
  }

  function describe(candidate: GameState) {
    const { ticks, selected, requisition } = candidate
    byId('review-summary').replaceChildren(factionTag(playerOf(candidate)), ' gegen ', factionTag(rivalOf(candidate)),
      ' · ' + modeName(candidate.expedition?.mode ?? 'free') + (candidate.expedition?.storms ? ' · Stürme ein' : ' · Stürme aus') + ' · Tag ' + dayOf(ticks) + ' · ' + worlds[selected].name
      + ' · ' + requisition.toLocaleString('de-AT') + ' Requisition')
  }

  function preview(candidate: GameState, restart: boolean) {
    clear()
    pending = { state: candidate, restart }
    title.textContent = restart ? 'Neue Partie beginnen?' : 'Spielstand laden?'
    if (restart) {
      menu.dataset.picking = 'true'
      byId('recruit').hidden = false
      choose(playerOf(candidate), rivalOf(candidate))
    }
    describe(candidate)
    byId('review-warning').textContent = indicator.dataset.status === 'unavailable'
      ? 'Du ersetzt die aktuelle Partie. Das Spiel startet pausiert. Bitte sichere deinen Fortschritt per JSON.'
      : 'Du ersetzt die aktuelle Partie und den lokalen Spielstand. Das Spiel startet pausiert.'
    confirm.textContent = restart ? 'Neu beginnen' : 'Laden'
    review.hidden = false
    title.focus()
    if (restart) menu.scrollTop = 0
    else confirm.scrollIntoView({ block: 'nearest' })
  }

  byId('export-save').onclick = () => {
    const current = snapshot()
    if (!menu.open) return
    try {
      feedback('Download angefordert · ' + downloadSave(current))
    } catch {
      feedback('Der Download konnte nicht gestartet werden. Prüfe die Download-Einstellungen des Browsers.', true)
    }
  }
  byId('arena-export').onclick = () => {
    const current = snapshot()
    if (!current.battle || !byId<HTMLDialogElement>('arena-guide').open) return
    const message = byId('arena-export-status')
    try {
      message.textContent = 'Download angefordert · ' + downloadSave(current)
    } catch {
      message.textContent = 'Export fehlgeschlagen. Prüfe die Download-Einstellungen des Browsers.'
    }
  }
  pick.onclick = () => {
    clear()
    input.click()
  }
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file || !menu.open) return
    clear()
    const token = request
    feedback('Datei wird geprüft …')
    const loaded = await readSave(file, build)
    // An encounter, cancellation or another selection invalidates an in-flight read.
    if (!menu.open || token !== request) return
    if (!loaded.ok) {
      feedback(loaded.reason + ' Die aktuelle Partie bleibt erhalten.', true)
      result.scrollIntoView({ block: 'nearest' })
      return
    }
    preview(loaded.state, false)
  }
  function requestRestart() {
    const current = prepareRestart()
    if (!current) return
    if (!menu.open) menu.showModal()
    preview(initialState(build, playerOf(current), rivalOf(current)), true)
  }
  byId('new-game').onclick = requestRestart
  byId('cancel-load').onclick = () => {
    clear()
    pick.focus()
  }
  confirm.onclick = () => {
    if (!pending || !menu.open) return
    const next = pending
    clear()
    menu.close()
    restore(next.state, next.restart)
  }
  menu.addEventListener('close', clear)
  return { status, requestRestart }
}
