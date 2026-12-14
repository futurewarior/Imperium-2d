import { home, target, worlds } from '../data/sector'
import { outcome } from '../sim/campaign'
import { battleScene } from '../render/battleScene'
import { stationed } from '../render/groundForces'
import { landingBlocker, type Battle, type BattleCommand } from '../sim/combat'
import { cargoAt, shipsAt } from '../sim/movement'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { factionTag, orbitTag, ships, troops } from './forces'
import { icon } from './icons'

type Issue = (command: BattleCommand) => void

function forceColumn(battle: Battle, attacking: boolean, portrait?: HTMLCanvasElement | null) {
  const { kind, report } = battle
  const side = attacking ? battle.attacker : battle.defender
  const size = attacking ? battle.attack : battle.defense
  const group = byId(attacking ? 'attack' : 'defense')
  const role = document.createElement('span')
  role.textContent = attacking ? 'Angriff' : 'Verteidigung'
  const units = document.createElement('strong')
  const remaining = report?.winner === side ? report.survivors : 0
  const amount = report ? remaining : size
  units.append(icon(kind === 'orbit' ? 'ship' : 'troop'), kind === 'orbit' ? ships(amount) : troops(amount))
  group.replaceChildren(role, factionTag(side), units)
  if (portrait) {
    portrait.className = 'force-art'
    portrait.setAttribute('aria-hidden', 'true')
    group.append(portrait)
  }
  if (report) {
    const losses = attacking ? report.attackerLosses : report.defenderLosses
    const result = document.createElement('small')
    result.textContent = 'Zuvor ' + size + ' · ' + (losses === 1 ? '1 Verlust' : losses + ' Verluste')
    group.append(result)
  }
}

function title(battle: Battle) {
  const { report, attacker, kind, planet } = battle
  const name = worlds[planet].name
  if (!report) return kind === 'orbit' ? 'Orbitgefecht über ' + name : 'Landung auf ' + name
  if (kind === 'orbit') return report.winner === 'imperium' ? 'Orbit gesichert' : 'Chaos sichert den Orbit'
  if (report.winner === attacker) return name + (attacker === 'imperium' ? ' erobert' : ' verloren')
  return attacker === 'imperium' ? 'Landung gescheitert' : 'Landung abgewehrt'
}

function summary(state: GameState, battle: Battle) {
  const { report, kind, planet, attacker, attack, defense } = battle
  const name = worlds[planet].name
  if (!report) {
    if (!defense) return kind === 'orbit'
      ? 'Im Orbit gibt es keine Verteidiger. Der Bodenbesitz bleibt unverändert.'
      : 'Der Boden ist unverteidigt. Erst die Auswertung überträgt die Kontrolle.'
    const rule = attack === defense
      ? 'Bei Gleichstand gewinnt ' + (kind === 'orbit' ? 'der Angreifer.' : 'der Verteidiger.')
      : 'Die größere Streitmacht gewinnt.'
    return rule + (kind === 'orbit' ? ' Der Kampf entscheidet nur über den Orbit.'
      : ' Eine erfolgreiche Landung überträgt die Kontrolle über ' + name + '.')
  }
  if (kind === 'ground') {
    if (report.winner === attacker) {
      if (planet === target && attacker === 'imperium') return 'Sieg! Du hältst Asterion und hast Varkos erobert.'
      if (planet === home && attacker === 'chaos') return 'Niederlage. Das Chaos hat deine Hauptwelt Asterion erobert.'
      return attacker === 'imperium' ? 'Deine Truppen halten jetzt den Boden von ' + name + '. Der Ausbau ist freigeschaltet.'
        : 'Das Chaos hält jetzt ' + name + '.'
    }
    return attacker === 'imperium' ? 'Die Verteidiger halten den Boden. Deine Schiffe bleiben im Orbit.'
      : 'Deine Truppen halten den Boden. Die Chaos-Flotte bleibt im Orbit.'
  }
  const owner = state.owners[planet]
  const lost = report.cargoLost ? ' ' + (report.winner === 'imperium' ? 'Das Chaos verliert ' : 'Du verlierst ')
    + 'auch ' + troops(report.cargoLost) + ' an Bord.' : ''
  if (owner === 'neutral') return name + ' bleibt neutral.' + lost
  if (owner === report.winner) return (owner === 'imperium' ? 'Du hältst' : 'Das Chaos hält')
    + ' den Orbit und den Boden von ' + name + '.' + lost
  if (owner === 'imperium') return 'Du kontrollierst ' + name + ' weiterhin am Boden.' + lost
  const next = cargoAt(state, planet) ? 'Du kannst jetzt die Landung starten.' : 'Zur Landung fehlen Truppen an Bord.'
  return 'Das Chaos hält weiterhin den Boden von ' + name + '. ' + next + lost
}

function showControl(state: GameState) {
  const id = state.selected
  const owner = state.owners[id]
  const ready = shipsAt(state, id)
  const enemy = shipsAt(state, id, 'chaos')
  byId('orbit-owner').replaceChildren(orbitTag(state, id))
  byId('ground-owner').replaceChildren(factionTag(owner))
  const landing = byId('landing')
  const canInvade = ready > 0 && owner !== 'imperium'
  const occupied = enemy > 0 && owner === 'imperium'
  landing.hidden = !!outcome(state) || (!canInvade && !occupied)
  if (landing.hidden) return
  const button = byId<HTMLButtonElement>('land')
  button.hidden = !canInvade
  const reason = landingBlocker(state, id)
  button.disabled = !!reason
  byId('landing-status').replaceChildren(icon(canInvade ? 'imperium' : 'chaos'),
    canInvade ? 'Orbit gesichert' : 'Chaos im Orbit')
  byId('landing-reason').textContent = canInvade
    ? reason ?? troops(cargoAt(state, id)) + ' an Bord'
    : ships(enemy) + ' · ' + troops(cargoAt(state, id, 'chaos')) + ' an Bord'
  landing.classList.toggle('hostile', !canInvade)
}

export function battlePanel(issue: Issue) {
  const dialog = byId<HTMLDialogElement>('battle')
  const heading = byId('battle-title')
  const land = byId<HTMLButtonElement>('land')
  const resolve = byId<HTMLButtonElement>('resolve-battle')
  const close = byId<HTMLButtonElement>('close-battle')
  // Only a validated close command may release the modal or reveal the next encounter.
  dialog.oncancel = event => event.preventDefault()

  function refresh(state: GameState, previous?: GameState) {
    const { battle, selected } = state
    if (state.owners !== previous?.owners || state.production !== previous.production || !!state.plan !== !!previous.plan
      || state.cargo !== previous.cargo || selected !== previous.selected || battle !== previous.battle) {
      land.onclick = () => issue({ type: 'land', planet: selected })
      showControl(state)
    }
    if (previous?.battle === battle) return
    if (!battle) {
      if (dialog.open) dialog.close()
      return
    }
    byId<HTMLDialogElement>('dialog').close()
    const { report, id } = battle
    byId('battle-phase').textContent = report ? 'Bericht · ' + worlds[battle.planet].name
      : battle.kind === 'orbit' ? 'Orbitkontakt' : 'Landungsgefecht'
    byId('battle-paused').hidden = !!report
    byId('remain-paused').hidden = !report
    heading.textContent = title(battle)
    dialog.dataset.phase = report ? 'report' : 'contact'
    dialog.dataset.kind = battle.kind
    const portraits = battleScene(byId('battle-art'), battle, stationed(state, battle.planet))
    forceColumn(battle, true, portraits?.attack)
    forceColumn(battle, false, portraits?.defense)
    byId('battle-text').textContent = summary(state, battle)
    byId('battle-orbit').replaceChildren(!report && battle.kind === 'orbit' && !battle.defense
      ? 'Unverteidigt' : orbitTag(state, battle.planet))
    byId('battle-ground').replaceChildren(factionTag(state.owners[battle.planet]))
    resolve.hidden = !!report
    close.hidden = !report
    resolve.onclick = () => issue({ type: 'resolveBattle', id })
    close.onclick = () => issue({ type: 'closeBattle', id })
    if (!dialog.open) dialog.showModal()
    heading.focus({ preventScroll: true })
    dialog.scrollTop = 0
  }
  return { refresh }
}
