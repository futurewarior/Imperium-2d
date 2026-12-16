import { phenomena } from '../data/anomalies'
import { playerOf } from '../data/addons/registry'
import { worlds, type PlanetId } from '../data/atlas'
import { outcome } from '../sim/campaign'
import { TICK_MS } from '../sim/clock'
import type { Command } from '../sim/commands'
import { forecast, weather, type Weather } from '../sim/events'
import { simTime } from '../sim/objectives'
import { recoverBlocker, valueOfWreck } from '../sim/salvage'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { el, link } from './folio'

type EventCommand = Extract<Command, { type: 'acknowledge' | 'recover' }>
const left = (end: number, s: GameState) => Math.ceil((end - simTime(s)) / TICK_MS)

function bulletin(w: Weather, s: GameState) {
  const data = phenomena[w.kind]
  const card = el('article', 'bulletin')
  card.style.setProperty('--tone', data.color)
  const time = w.start > s.ticks ? 'In ' + (w.start - s.ticks) + ' Ticks · ' + (w.end - w.start) + ' Ticks Dauer'
    : 'Noch ' + (w.end - s.ticks) + ' Ticks'
  card.append(el('strong', '', data.symbol + ' ' + data.name), el('p', '', worlds[w.planet].name + ' · ' + time),
    el('span', '', data.effect))
  return card
}

export function stormPanel(issue: (c: EventCommand) => void, locate: (p: PlanetId) => void) {
  const warning = byId<HTMLDialogElement>('warning-dialog')
  const book = byId<HTMLDialogElement>('orders-dialog')
  const log = byId<HTMLDialogElement>('log-dialog')
  const alert = byId('warning-effect')
  const list = byId('live-events')
  const history = byId('event-history')
  const show = byId<HTMLButtonElement>('warning-show')
  let current: GameState
  function go(p: PlanetId) {
    book.close()
    locate(p)
  }
  function ack(jump: boolean) {
    const next = forecast(current)
    if (!next || current.battle) return
    issue({ type: 'acknowledge', start: next.start })
    if (jump && !current.plan) locate(next.planet)
  }
  byId('warning-accept').onclick = () => ack(false)
  warning.oncancel = event => event.preventDefault()
  show.onclick = () => ack(true)

  function details(s: GameState) {
    list.replaceChildren()
    history.replaceChildren()
    const e = s.expedition
    if (!e?.storms) {
      list.append(el('p', 'order-note', 'Ätherstürme und Ereignisse aus'))
      return
    }
    const now = weather(s), next = forecast(s)
    if (now) list.append(bulletin(now, s))
    if (next) list.append(bulletin(next, s))
    if (!now && !next) list.append(el('p', 'order-note', 'Ruhiger Äther · erste Warnung bei Tick 20'))
    for (const f of e.fields) {
      const field = el('article', 'bulletin wreck')
      const ready = simTime(s) >= f.open
      const title = '◇ ' + (f.id.startsWith('b') ? 'Wrackwelle' : 'Treibgut') + ' · ' + worlds[f.planet].name
      const claim = f.claim
      const state = claim ? (claim.side === playerOf(s) ? 'Bergung' : 'Gegner birgt') + ' · noch ' + left(claim.due, s) + ' T.'
        : 'Bergung · +' + valueOfWreck(playerOf(s)) + ' Req. in 3 Ticks'
      field.append(el('strong', '', title), el('p', '', state),
        el('span', '', ready ? 'Feld noch ' + left(f.end, s) + ' Ticks verfügbar' : 'Verfügbar in ' + left(f.open, s) + ' Ticks'))
      const reason = outcome(s) ? 'Partie beendet' : recoverBlocker(s, f)
      if (!reason) {
        const button = link('Wracks bergen', () => issue({ type: 'recover', id: f.id }), 'brass')
        button.dataset.recover = f.id
        field.append(button)
      } else if (!claim) field.append(el('p', 'order-note', reason))
      if (!s.plan) field.append(link('Auf Karte zeigen', () => go(f.planet), 'show-wreck'))
      list.append(field)
    }
    const notes = el('details', 'signals')
    notes.append(el('summary', '', 'Ereignisprotokoll · ' + e.signals.length))
    for (const mark of e.signals.slice().reverse()) {
      notes.append(el('p', '', 'T' + mark.tick + ' · ' + worlds[mark.planet].name + ' · ' + mark.text))
    }
    history.append(notes)
  }

  function refresh(s: GameState) {
    current = s
    const e = s.expedition
    byId('signals-open').hidden = !e?.storms
    if (book.open) details(s)
    if (!e?.storms || s.battle || outcome(s)) {
      warning.close()
      return
    }
    const now = weather(s), next = forecast(s)
    const w = next && next.kind !== 'drift' ? next : now ?? next
    const count = e.fields.length
    const line = byId('orders-summary').querySelector<HTMLElement>('small')!
    const name = w?.kind === 'gale' ? 'Böe' : w?.kind === 'pressure' ? 'Druck' : 'Drift'
    const text = w ? name + ' · ' + worlds[w.planet].name + (w.start > s.ticks
      ? ' in ' + (w.start - s.ticks) : ' · ' + (w.end - s.ticks)) + ' T.' : 'Äther ruhig'
    line.textContent = text + (count ? '  ◇' + count : '')
    line.style.color = w ? phenomena[w.kind].color : '#bcd3ec'
    if (!next || e.warning !== next.start) {
      warning.close()
      return
    }
    if (warning.open) return
    if (log.open) log.close()
    show.disabled = !!s.plan
    show.textContent = s.plan ? 'Verlegung läuft' : 'Auf Karte zeigen'
    alert.replaceChildren(bulletin(next, s))
    warning.showModal()
  }
  return { details, refresh }
}
