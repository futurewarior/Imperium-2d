import type { PlanetId } from './data/sector'
import { autosave } from './persistence/storage'
import { mapCanvas } from './render/mapCanvas'
import { outcome } from './sim/campaign'
import { industryRemaining } from './sim/objectives'
import { nextRecovery } from './sim/salvage'
import { TICK_MS } from './sim/clock'
import { allowedInBattle, dispatch, type Command } from './sim/commands'
import { initialState, type GameState } from './sim/state'
import { byId } from './ui/dom'
import { hud } from './ui/hud'
import { savePanel } from './ui/saves'
import './ui/styles.css'
import './ui/responsive.css'
import './ui/production.css'
import './ui/fleet.css'
import './ui/battle.css'
import './ui/forts.css'
import './ui/saves.css'
import './ui/campaign.css'
import './ui/cargo.css'
import './ui/traffic.css'
import './ui/tactics.css'
import './ui/support.css'
import './ui/classes.css'
import './ui/comparison.css'
import './ui/arena.css'
import './ui/archive.css'
import './ui/factions.css'
import './ui/expedition.css'

const build = { version: __VERSION__, commit: __COMMIT__ }
const storage = autosave(initialState(build))
let state = storage.initial
// Navigation only. A restored plan is always a normal, editable transfer.
let supportTarget: PlanetId | undefined
let timer: number | undefined
let sampledAt = Math.floor(performance.now())

function apply(command: Command) {
  const result = dispatch(state, command)
  if (!result.ok) {
    if (command.type === 'advance') throw new Error(result.reason)
    // A rejected tap must not leave the previous target ready to send.
    if (command.type === 'previewMove' && state.plan?.to) apply({ type: 'changeDestination' })
    if (command.type === 'debit') ui.receipt(result.reason)
    else ui.notice(result.reason)
    return
  }
  const previous = state
  state = result.state
  if (command.type === 'previewSupport') supportTarget = command.to
  const review = command.type === 'sendFleet' || command.type === 'cancelMove' ? supportTarget : undefined
  if (state.plan?.to !== supportTarget) supportTarget = undefined
  if (review) {
    const selection = dispatch(state, { type: 'select', id: review })
    if (!selection.ok) throw new Error(selection.reason)
    state = selection.state
  }
  if (command.type === 'previewMove' || command.type === 'previewSupport' || command.type === 'cancelMove') ui.notice('')
  ui.refresh(state, previous, command.type === 'select')
  map.sync(state, sampledAt)
  if (review || (command.type === 'closeBattle' && !state.battle && !outcome(state))) map.focusSelection()
  if (review) ui.reviewSupport(review)
  if (command.type === 'debit') {
    ui.receipt('Buchung ' + command.id + ' · ' + (previous.requisition - state.requisition)
      + ' Requisition sofort abgezogen.')
  }
}

// Complete elapsed time at the OLD speed before a pause, speed change or order.
// Quantize absolute timestamps only, so frequent interactions never lose fractions.
function update(command?: Exclude<Command, { type: 'advance' }>) {
  window.clearTimeout(timer)
  const before = state
  const now = Math.floor(performance.now())
  const elapsedMs = now - sampledAt
  sampledAt = now
  if (!state.paused && elapsedMs > 0) apply({ type: 'advance', elapsedMs })
  // Contact during catch-up takes precedence over the tap that triggered this update.
  if (command && (!state.expedition?.warning || before.expedition?.warning) && (!state.battle || allowedInBattle(command))) apply(command)
  // Save the completed transition, including any contact, only once per update.
  if (state !== before) saves.status(storage.write(state))
  if (!state.paused) {
    // Ships launched between ticks have their own countdown boundaries.
    let remaining = Math.min(TICK_MS - state.remainderMs, nextRecovery(state), industryRemaining(state))
    for (const flight of state.flights) {
      remaining = Math.min(remaining, flight.remainingMs % TICK_MS || TICK_MS)
    }
    timer = window.setTimeout(update, Math.ceil(remaining / state.speed))
  }
}

function inspect(id: PlanetId) {
  update({ type: 'select', id })
}

const ui = hud(state, {
  select: inspect,
  locate(id) {
    ui.collapse()
    inspect(id)
    // An encounter can interrupt selection during the elapsed-time update.
    if (!state.battle && !state.plan && state.selected === id) map.focusSelection()
  },
  pause: () => update({ type: 'pause', paused: !state.paused }),
  speed: speed => update({ type: 'speed', speed }),
  debit: () => update({ type: 'debit', id: state.lastDebitId + 1 }),
  charter: (planet, choice) => update({ type: 'charter', planet, choice, id: state.lastDebitId + 1 }),
  order: product => update({ type: 'order', id: state.lastDebitId + 1, planet: state.selected, product }),
  move: update,
  battle: update,
  storm: update,
  reset: () => map.reset(),
  highlight: () => map.highlight(),
  restart: () => saves.requestRestart(),
  zoomBy: factor => map.zoomBy(factor),
})

const map = mapCanvas(byId('map'), byId('flight-layer'), state, {
  select(id) {
    if (state.plan) {
      update({ type: 'previewMove', to: id })
      return
    }
    ui.collapse()
    inspect(id)
  },
  scale: ui.scale,
  highlight: ui.highlight,
})

// Loading starts a fresh, paused session. Do not compare its orders or flights
// with the abandoned session, or replay a report as a new combat command.
function restore(next: GameState, restart: boolean) {
  window.clearTimeout(timer)
  sampledAt = Math.floor(performance.now())
  state = next
  supportTarget = undefined
  ui.collapse()
  ui.refresh(state)
  map.reset()
  map.sync(state, sampledAt)
  saves.status(storage.write(state, true))
  const message = restart ? 'Neue Partie · Pausiert' : 'Spielstand geladen · Pausiert'
  ui.notice(state.battle ? '' : message)
}

const saves = savePanel(build, () => {
  // Keep the campaign still during faction selection. A contact at this instant wins.
  if (!state.paused) update({ type: 'pause', paused: true })
  return state.battle || state.expedition?.warning ? null : state
}, () => {
  // Export at the instant of the tap, including fractions between timer callbacks.
  update()
  return state
}, restore)
saves.status(storage.status)
map.sync(state, sampledAt)
if (storage.restored && !state.battle) ui.notice('Spielstand geladen · Pausiert')
// Sprite decoding is asynchronous. Accept the first tap only once all controls are wired.
document.body.inert = false

// Persist fractional travel time before leaving and catch up throttled timers.
function resync() {
  if (!state.paused) update()
}
function checkStorage() { saves.status(storage.check()) }
document.addEventListener('visibilitychange', resync)
window.addEventListener('pagehide', resync)
window.addEventListener('storage', checkStorage)
if (import.meta.hot) import.meta.hot.dispose(() => {
  document.removeEventListener('visibilitychange', resync)
  window.removeEventListener('pagehide', resync)
  window.removeEventListener('storage', checkStorage)
  window.clearTimeout(timer)
  map.dispose()
})
