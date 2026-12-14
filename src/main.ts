import type { PlanetId } from './data/sector'
import { mapCanvas } from './render/mapCanvas'
import { TICK_MS } from './sim/clock'
import { dispatch, type Command } from './sim/commands'
import { initialState } from './sim/state'
import { byId } from './ui/dom'
import { hud } from './ui/hud'
import './ui/styles.css'
import './ui/responsive.css'
import './ui/production.css'
import './ui/fleet.css'
import './ui/battle.css'

let state = initialState({ version: __VERSION__, commit: __COMMIT__ })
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
  if (command.type === 'previewMove' || command.type === 'cancelMove') ui.notice('')
  ui.refresh(state, previous, command.type === 'select')
  map.sync(state, sampledAt)
  if (command.type === 'debit') {
    ui.receipt('Buchung ' + command.id + ' · ' + (previous.requisition - state.requisition)
      + ' Requisition sofort abgezogen.')
  }
}

// Complete elapsed time at the OLD speed before a pause, speed change or order.
// Quantize absolute timestamps only, so frequent interactions never lose fractions.
function update(command?: Exclude<Command, { type: 'advance' }>) {
  window.clearTimeout(timer)
  const now = Math.floor(performance.now())
  const elapsedMs = now - sampledAt
  sampledAt = now
  if (!state.paused && elapsedMs > 0) apply({ type: 'advance', elapsedMs })
  // Contact during catch-up takes precedence over the tap that triggered this update.
  if (command && (!state.battle || command.type === 'resolveBattle' || command.type === 'closeBattle')) apply(command)
  if (!state.paused) {
    // Ships launched between ticks have their own countdown boundaries.
    let remaining = TICK_MS - state.remainderMs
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
  pause: () => update({ type: 'pause', paused: !state.paused }),
  speed: speed => update({ type: 'speed', speed }),
  debit: () => update({ type: 'debit', id: state.lastDebitId + 1 }),
  order: product => update({ type: 'order', id: state.lastDebitId + 1, planet: state.selected, product }),
  move: update,
  battle: update,
  reset: () => map.reset(),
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
})

// A background tab can throttle timers. Catch up only when the game was running.
function resync() {
  if (!document.hidden && !state.paused) update()
}
document.addEventListener('visibilitychange', resync)
if (import.meta.hot) import.meta.hot.dispose(() => {
  document.removeEventListener('visibilitychange', resync)
  window.clearTimeout(timer)
  map.dispose()
})
