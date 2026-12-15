import { worlds } from '../data/sector'
import { availableTroops, cargoAt, plannedTroops, type MovementCommand } from '../sim/movement'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { troops } from './forces'

export function showCargo(state: GameState, issue: (command: MovementCommand) => void) {
  if (!state.plan) return
  const { from, to, troopsToLoad } = state.plan
  const origin = worlds[from].name
  const available = availableTroops(state, from)
  const aboard = plannedTroops(state)
  byId('cargo-picker').hidden = !available
  byId('cargo-empty').hidden = !!available
  if (!available) {
    const present = to && cargoAt(state, to)
    byId('cargo-reason').textContent = to && present
      ? present + (present === 1 ? ' Trupp' : ' Trupps') + ' bereits im Orbit von ' + worlds[to].name
      : 'Keine eigenen Bodentrupps auf ' + origin
    byId('cargo-info').textContent = aboard ? troops(aboard) + ' an Bord' : 'Keine Bodentruppen an Bord'
    return
  }

  const remaining = available - troopsToLoad
  const less = byId<HTMLButtonElement>('cargo-less')
  const more = byId<HTMLButtonElement>('cargo-more')
  const all = byId<HTMLButtonElement>('load-troops')
  const choose = (count: number) => issue({ type: 'setCargo', count })
  less.disabled = troopsToLoad === 0
  more.disabled = remaining === 0
  less.onclick = () => choose(troopsToLoad - 1)
  more.onclick = () => choose(troopsToLoad + 1)
  all.textContent = remaining ? 'Alle' : 'Keine'
  all.setAttribute('aria-label', all.textContent + ' Bodentrupps mitnehmen')
  all.onclick = () => choose(remaining ? available : 0)
  byId('cargo-available').textContent = available + ' verfügbar'
  byId('cargo-amount').textContent = String(troopsToLoad)
  byId('cargo-ground').textContent = remaining + (remaining === 1 ? ' bleibt auf ' : ' bleiben auf ') + origin
  byId('cargo-count').textContent = aboard + ' an Bord'
}
