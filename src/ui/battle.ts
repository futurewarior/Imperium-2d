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
import { reportDetails, transportLoss, type ReportDetails } from './report'

type Issue = (command: BattleCommand) => void

function forceColumn(battle: Battle, attacking: boolean, result?: ReportDetails['attack'], portrait?: HTMLCanvasElement | null) {
  const { kind } = battle
  const side = attacking ? battle.attacker : battle.defender
  const size = attacking ? battle.attack : battle.defense
  const group = byId(attacking ? 'attack' : 'defense')
  const role = document.createElement('span')
  role.textContent = attacking ? 'Angriff' : 'Verteidigung'
  const units = document.createElement('strong')
  const amount = result?.survivors ?? size
  units.append(icon(kind === 'orbit' ? 'ship' : 'troop'), kind === 'orbit' ? ships(amount) : troops(amount))
  group.replaceChildren(role, factionTag(side), units)
  group.className = side
  group.classList.toggle('victor', !!result?.won)
  if (portrait) {
    portrait.className = 'force-art'
    portrait.setAttribute('aria-hidden', 'true')
    group.append(portrait)
  }
  if (result) {
    if (result.won) role.append(' · Sieg', icon('crown'))
    const label = document.createElement('span')
    label.className = 'survivors'
    label.textContent = kind === 'orbit' ? 'Verblieben' : 'Überlebende'
    units.before(label)
    const losses = document.createElement('small')
    losses.textContent = size ? result.losses + ' von ' + size + ' verloren' : 'Unverteidigt'
    group.append(losses)
    if (size) {
      const bar = document.createElement('span')
      bar.className = 'balance'
      bar.ariaHidden = 'true'
      bar.style.setProperty('--remaining', (100 * amount / size) + '%')
      group.append(bar)
    }
  }
}

function showAftermath(battle: Battle, details: ReportDetails | null) {
  const lost = transportLoss(battle)
  const loss = byId('report-cargo-loss')
  loss.hidden = !lost
  if (lost) loss.replaceChildren(factionTag(lost.side), troops(lost.troops) + ' an Bord verloren')
  const aboard = byId('report-aboard')
  const ground = byId('report-stationed')
  const control = byId('garrison-control')
  aboard.hidden = ground.hidden = byId('report-garrison').hidden = !details
  if (!details) return
  aboard.textContent = details.aboard + (details.aboard === 1 ? ' Trupp' : ' Trupps') + ' an Bord'
  ground.textContent = details.stationed + (details.stationed === 1 ? ' Trupp' : ' Trupps') + ' am Boden'
  const { garrison } = details
  if (!garrison) control.textContent = 'Nicht vorhanden'
  else if (garrison.from === garrison.to) control.replaceChildren('Unverändert · ', factionTag(garrison.to))
  else control.replaceChildren(factionTag(garrison.from), ' → ', factionTag(garrison.to))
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
  if (owner === 'neutral') return name + ' bleibt neutral.'
  if (owner === report.winner) return (owner === 'imperium' ? 'Du hältst' : 'Das Chaos hält')
    + ' den Orbit und den Boden von ' + name + '.'
  if (owner === 'imperium') return 'Du kontrollierst ' + name + ' weiterhin am Boden.'
  const next = cargoAt(state, planet) ? 'Du kannst jetzt die Landung starten.' : 'Zur Landung fehlen Truppen an Bord.'
  return 'Das Chaos hält weiterhin den Boden von ' + name + '. ' + next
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
    byId('battle-phase').textContent = report
      ? (battle.kind === 'orbit' ? 'Orbitbericht' : 'Landungsbericht') + ' · ' + worlds[battle.planet].name
      : battle.kind === 'orbit' ? 'Orbitkontakt' : 'Landungsgefecht'
    byId('battle-paused').hidden = !!report
    byId('remain-paused').hidden = !report
    heading.textContent = title(battle)
    dialog.dataset.phase = report ? 'report' : 'contact'
    dialog.dataset.kind = battle.kind
    const portraits = battleScene(byId('battle-art'), battle, stationed(state, battle.planet))
    const details = reportDetails(state)
    forceColumn(battle, true, details?.attack, portraits?.attack)
    forceColumn(battle, false, details?.defense, portraits?.defense)
    showAftermath(battle, details)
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
