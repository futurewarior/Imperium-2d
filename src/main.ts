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

let state = initialState({ version: __VERSION__, commit: __COMMIT__ })
let timer: number | undefined
let sampledAt = Math.floor(performance.now())

function apply(command: Command) {
  const result = dispatch(state, command)
  if (!result.ok) {
    if (command.type === 'order') {
      ui.notice(result.reason)
      return
    }
    if (command.type === 'debit') {
      ui.receipt(result.reason)
      return
    }
    throw new Error(result.reason)
  }
  const previous = state
  state = result.state
  if (command.type === 'select') {
    ui.showPlanet(state.selected)
    map.select(state.selected)
  }
  ui.refresh(state, previous)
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
  if (command) apply(command)
  if (!state.paused) {
    const delay = Math.ceil((TICK_MS - state.remainderMs) / state.speed)
    timer = window.setTimeout(update, delay)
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
  reset: () => map.reset(),
  zoomBy: factor => map.zoomBy(factor),
})

const map = mapCanvas(byId('map'), state.selected, {
  select(id) {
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
