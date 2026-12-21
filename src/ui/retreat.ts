import { playerOf } from '../data/addons/registry'
import { routeBetween, worlds } from '../data/atlas'
import { settlement, type Battle, type BattleCommand } from '../sim/combat'
import { travelTicks } from '../sim/intel'
import { cargoAt } from '../sim/orbit'
import { regroupTicks, retreatOptions } from '../sim/retreat'
import { canDirect } from '../sim/rounds'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { el } from './folio'
import { ships, troops } from './forces'

const cost = (lost: number) => lost ? 'Die Nachhut verliert 1 Schiff der leichtesten verbliebenen Klasse.'
  : 'Das letzte Schiff bleibt erhalten.'

export function retreatSummary(state: GameState, battle: Battle) {
  const { fleet, lost } = settlement(battle, playerOf(state)).escaped!
  const cargo = battle.retreat!.cargo.total
  return ships(fleet.total) + (cargo ? ' · ' + troops(cargo) + ' an Bord' : '') + ' im Rückflug. '
    + cost(lost) + ' Nach Ankunft ' + regroupTicks + ' Ticks gesperrt.'
}

export function showRetreat(state: GameState, issue: (command: BattleCommand) => void) {
  document.getElementById('retreat')?.remove()
  const { battle } = state
  if (!battle || battle.report || battle.kind !== 'orbit' || !battle.siege && !canDirect(battle)) return
  const button = el('button', '', 'Rückzug')
  button.id = 'retreat'
  button.type = 'button'
  button.setAttribute('aria-haspopup', 'dialog')
  if (battle.siege) {
    const panel = byId('siege-panel')
    const controls = panel.querySelector('.siege-controls') ?? panel
    controls.append(button)
  } else byId('play-round').before(button)
  const options = retreatOptions(state)
  if (options.reason !== null) {
    button.disabled = true
    button.title = options.reason
    button.setAttribute('aria-label', 'Rückzug · ' + options.reason)
    button.append(el('small', '', battle.siege ? options.reason : options.hint))
    return
  }
  const { turn, targets, fleet, lost } = options
  const { planet, id } = battle
  button.append(el('small', '', targets.length === 1 ? worlds[targets[0]!].name : targets.length + ' Ziele'))
  button.onclick = () => {
    if (button.closest('[inert]')) return
    const dialog = byId<HTMLDialogElement>('retreat-dialog')
    const select = byId<HTMLSelectElement>('retreat-target')
    byId('retreat-cost').textContent = cost(lost) + ' ' + ships(fleet.total) + ' im Rückflug.'
      + (cargoAt(state, planet) ? ' Alle Trupps bleiben an Bord.' : '')
      + (battle.siege && battle.defender === playerOf(state) ? ' Die Anlage kämpft automatisch weiter.' : '')
    select.replaceChildren(...targets.map(p => new Option(worlds[p].name, p)))
    function update() {
      const ticks = travelTicks(state, routeBetween(planet, targets[select.selectedIndex]!)!)
      byId('retreat-time').textContent = ticks + ' Ticks Flug + ' + regroupTicks + ' Ticks Sperre für diese Flotte.'
    }
    select.onchange = update
    update()
    byId('retreat-cancel').onclick = () => dialog.close()
    byId('retreat-confirm').onclick = () => {
      const to = targets[select.selectedIndex]
      if (!dialog.open || !to) return
      dialog.close()
      issue({ type: 'retreat', id, turn, to })
    }
    dialog.showModal()
  }
}
