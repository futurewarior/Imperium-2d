import { byArmy, playerOf, type Army } from '../data/addons/registry'
import { classNames, land, type ClassId } from '../data/classes'
import { quantity, specialists } from '../sim/formations'
import { unitArt } from './arsenal'
import { icon } from './icons'
import { worlds } from '../data/sector'
import { availableTroops, cargoAt, localAt, planLoad, plannedTroops, type MovementCommand } from '../sim/movement'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { troops } from './forces'

export function loadRow(id: ClassId, side: Army, fleet = false) {
  const row = document.createElement('div')
  row.className = 'load-row'
  const name = document.createElement('span')
  const left = document.createElement('small')
  name.append(classNames[id], left)
  const amount = document.createElement('strong')
  function button(sign: 'plus' | 'minus') {
    const control = document.createElement('button')
    control.type = 'button'
    control.dataset[fleet ? 'ship' : 'load'] = id + '-' + sign
    const action = fleet ? (sign === 'plus' ? ' hinzufügen' : ' zurücklassen') : (sign === 'plus' ? ' einladen' : ' ausladen')
    control.setAttribute('aria-label', classNames[id] + action)
    control.append(icon(sign))
    return control
  }
  const plus = button('plus')
  const minus = button('minus')
  row.append(unitArt(side, id), name, minus, amount, plus)
  return { row, left, amount, plus, minus }
}

const rows = byArmy(side => land.map(id => ({ id, ...loadRow(id, side) })))

export function showCargo(state: GameState, issue: (command: MovementCommand) => void) {
  if (!state.plan) return
  const { from, to, troopsToLoad } = state.plan
  const origin = worlds[from].name
  const available = availableTroops(state, from)
  const aboard = plannedTroops(state)
  const stock = localAt(state, from)
  const mixed = specialists(stock) > 0
  const list = byId('load-classes')
  byId('cargo-picker').classList.toggle('mixed', mixed)
  byId('cargo-label').textContent = mixed ? 'Bodentrupps' : 'Infanterie'
  const controls = rows[playerOf(state)]
  if (list.firstElementChild !== controls[0]!.row) list.replaceChildren(...controls.map(c => c.row))
  if (mixed) {
    const selected = planLoad(state.plan)
    for (const { id, row, left, amount, minus, plus } of controls) {
      const count = quantity(selected, id)
      const total = quantity(stock, id)
      row.hidden = !total
      amount.textContent = String(count)
      left.textContent = (total - count) + ' vor Ort'
      minus.disabled = !count
      plus.disabled = count >= total
      minus.onclick = () => issue({ type: 'setLoad', unit: id, count: count - 1 })
      plus.onclick = () => issue({ type: 'setLoad', unit: id, count: count + 1 })
    }
  }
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
