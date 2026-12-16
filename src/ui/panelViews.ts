import { controlBlocker } from '../sim/production'
import type { GameState } from '../sim/state'
import { byId } from './dom'

export function panelViews() {
  const tabs = ['manage', 'overview', 'roster'] as const
  const flights = byId('journeys')
  const board = byId('flight-board')
  const details = byId('details')
  let planetView: 'manage' | 'overview' = 'overview'

  function view(tab: typeof tabs[number]) {
    for (const id of tabs) byId(id).setAttribute('aria-pressed', String(id === tab))
    byId('production').hidden = tab !== 'manage'
    byId('planet-info').hidden = tab !== 'overview'
    board.hidden = tab !== 'roster'
    details.setAttribute('aria-labelledby', board.hidden ? 'name' : 'roster-title')
    // Keep a single set of live rows, including their progress and inspection handlers.
    if (tab === 'roster') byId('landing-choices').before(flights)
    else {
      planetView = tab
      if (board.contains(flights)) byId('transfer').before(flights)
    }
    details.scrollTop = 0
  }

  byId('fort-jump').onclick = () => {
    view('manage')
    const panel = byId('fort-panel')
    panel.focus({ preventScroll: true })
    panel.scrollIntoView({ block: 'start' })
  }
  for (const tab of tabs) byId(tab).onclick = () => view(tab)
  return {
    select(state: GameState) { view(controlBlocker(state, state.selected) ? 'overview' : 'manage') },
    leaveRoster() { if (!board.hidden) view(planetView) },
  }
}
