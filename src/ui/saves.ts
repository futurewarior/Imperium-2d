import { modeName } from '../data/scenarios'
import { playerOf, rivalOf, type Session } from '../data/addons/registry'
import { factionTag } from './forces'
import { factionPicker } from './factions'
import { worlds } from '../data/sector'
import { downloadSave, readSave } from '../persistence/files'
import { maxBytes, tooLarge } from '../persistence/format'
import type { SaveInfo } from '../persistence/storage'
import { dayOf } from '../sim/clock'
import { freshGame, type BuildInfo, type GameState } from '../sim/state'
import { byId } from './dom'
import { globe } from './folio'
import { icon } from './icons'

const hints = {
  saved: 'Automatisch in diesem Browser gespeichert. Per JSON überträgst du die Partie auf ein anderes Gerät oder in die Offline-Version.',
  unavailable: 'Automatisches Speichern ist nicht verfügbar.',
  invalid: 'Der lokale Spielstand ist ungültig oder inkompatibel. Er bleibt erhalten.',
  conflict: 'Ein anderer Tab hat den lokalen Spielstand geändert. Dieser Tab überschreibt ihn nicht.',
  blocked: 'Der Zugriff auf den Browserspeicher ist gesperrt.',
  quota: 'Der Browserspeicher ist voll. Die Partie konnte nicht gespeichert werden.',
  'stored-oversize': 'Die alte Sicherung überschreitet 4 MiB. Sie bleibt zur Rettung unangetastet. Autosave ist aus.',
} satisfies Record<SaveInfo['storage'], string>

const labels = {
  saved: 'Gespeichert', unavailable: 'Export nötig', blocked: 'Export nötig', invalid: 'Export nötig',
  conflict: 'Tab-Konflikt', quota: 'Speicher voll', oversize: 'Über 4 MiB', 'stored-oversize': 'Altdaten',
}

function replacementHint(storage: SaveInfo['storage'], oversized: boolean) {
  switch (storage) {
    case 'conflict': return 'Du ersetzt nur die aktuelle Partie. Der Spielstand im anderen Tab bleibt erhalten.'
    case 'stored-oversize': return 'Du ersetzt nur die aktuelle Partie. Die zu große lokale Sicherung bleibt zur Rettung erhalten.'
    case 'blocked': case 'unavailable': return 'Du ersetzt die aktuelle Partie. Automatisches Speichern ist derzeit nicht verfügbar.'
    case 'quota': return 'Du ersetzt die aktuelle Partie. Bei vollem Browserspeicher bleibt der bisherige lokale Stand erhalten.'
    default: return oversized ? 'Du ersetzt die aktuelle Partie und die letzte lokale Sicherung. Ungesicherter Fortschritt geht verloren.'
      : 'Du ersetzt die aktuelle Partie und den lokalen Spielstand. Das Spiel startet pausiert.'
  }
}

export function savePanel(build: BuildInfo, prepareRestart: () => Session | null, snapshot: () => GameState, restore: (state: GameState, restart: boolean) => void) {
  const menu = byId<HTMLDialogElement>('dialog')
  byId('game-title').before(globe('varkos'))
  const transfer = byId('offline-transfer')
  transfer.hidden = location.protocol !== 'file:'
  transfer.append(' Alte Partien behalten ihre Regeln. Ältere Versionen können v4-Spielstände mit KI-Regel 2 oder neutralem Widerstand ablehnen.')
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
    pending.state = freshGame(build, mode, storms, id, rival)
    describe(pending.state)
  })

  function status({ storage, sizeWarning: size, lastSavedTick }: SaveInfo) {
    const oversized = size === 'oversize'
    const value = oversized ? 'oversize' : storage === 'saved' && size !== null ? 'warning' : storage
    const saved = value === 'saved'
    const percent = typeof size === 'number' ? Math.floor(size * 100 / maxBytes) + ' %' : ''
    const label = value === 'warning' ? percent + ' voll' : labels[value]
    const notes = []
    if (storage !== 'saved' || saved) notes.push(hints[storage])
    if (oversized) notes.push(tooLarge, 'Autosave und JSON-Export sind für diese Partie nicht möglich.')
    if (typeof size === 'number') {
      if (storage === 'saved') notes.push('Automatisch gespeichert.')
      notes.push(size.toLocaleString('de-DE') + ' Byte von 4 MiB (' + percent + ').')
    }
    if (lastSavedTick !== null && (storage !== 'saved' || oversized)) {
      notes.push('Zuletzt in diesem Tab gesichert bei Tick ' + lastSavedTick + '.')
    }
    if (!saved && !oversized) notes.push(storage === 'stored-oversize'
      ? '„JSON exportieren“ sichert nur die laufende Partie.' : 'Sichere die laufende Partie jetzt über „JSON exportieren“.')
    const message = notes.join(' ')
    if (indicator.dataset.status === value && indicator.title === message) return
    indicator.dataset.status = hint.dataset.status = value
    indicator.replaceChildren(icon(saved ? 'check' : 'warning'), label)
    indicator.title = hint.textContent = message
    byId('review-warning').textContent = replacementHint(storage, oversized)
    const help = byId('arena-help')
    help.classList.toggle('export-needed', !saved)
    help.textContent = saved ? '?' : oversized ? '!' : 'JSON!'
    const action = value === 'warning' ? 'JSON-Export empfohlen' : oversized ? label : 'JSON-Export nötig'
    help.setAttribute('aria-label', (saved ? '' : action + ' · ') + 'Rundenregeln und Spielstand')
    byId('arena-save').textContent = saved ? 'Bestätigte Runden werden automatisch gespeichert.' : message
    for (const id of ['export-save', 'arena-export']) {
      const text = byId(id).lastChild
      if (text?.nodeType === Node.TEXT_NODE) text.textContent = oversized ? 'Exportgrenze prüfen' : 'JSON exportieren'
    }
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
    } catch (error) {
      feedback(error instanceof RangeError ? tooLarge : 'Der Download konnte nicht gestartet werden. Prüfe die Download-Einstellungen des Browsers.', true)
    }
  }
  byId('arena-export').onclick = () => {
    const current = snapshot()
    if (!current.battle || !byId<HTMLDialogElement>('arena-guide').open) return
    const message = byId('arena-export-status')
    try {
      message.textContent = 'Download angefordert · ' + downloadSave(current)
    } catch (error) {
      message.textContent = error instanceof RangeError ? tooLarge : 'Export fehlgeschlagen. Prüfe die Download-Einstellungen des Browsers.'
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
    preview(freshGame(build, 'free', false, playerOf(current), rivalOf(current)), true)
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
