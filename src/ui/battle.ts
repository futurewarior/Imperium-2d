import { home, target, worlds, type PlanetId } from '../data/sector'
import { outcome } from '../sim/campaign'
import { battleScene } from '../render/battleScene'
import { stationed } from '../render/groundForces'
import { assessment, landingBlocker, type Battle, type BattleCommand } from '../sim/combat'
import { cargoAt, shipsAt } from '../sim/movement'
import type { GameState } from '../sim/state'
import { landingBalance } from '../sim/support'
import { arenaPanel } from './arena'
import { byId } from './dom'
import { factionTag, orbitTag, ships, troops } from './forces'
import { icon } from './icons'
import { reportDetails, transportLoss, type ReportDetails } from './report'
import { favoredSide, landingAdvice, reportSupport } from './tactics'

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
  const { report, kind, planet, attacker, defense } = battle
  const name = worlds[planet].name
  if (!report) {
    if (!defense) return kind === 'orbit'
      ? 'Im Orbit gibt es keine Verteidiger. Der Bodenbesitz bleibt unverändert.'
      : 'Der Boden ist unverteidigt. Erst die Auswertung überträgt die Kontrolle.'
    const { left, right } = assessment(battle)
    const rule = left.score === right.score
      ? 'Bei Gleichstand gewinnt ' + (kind === 'orbit' ? 'der Angreifer.' : 'der Verteidiger.')
      : 'Die höhere Punktzahl gewinnt.'
    return 'Automatik · ' + rule + (kind === 'orbit' ? ' Der Kampf entscheidet nur über den Orbit.'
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
  return 'Chaos hält den Boden von ' + name + '.'
}

function showLandingAdvice(element: HTMLElement, state: GameState, id: Battle['planet'], inReport = false) {
  const balance = landingBalance(state, id)
  element.classList.toggle('risk', balance.missing > 0)
  const prefix = balance.aboard && balance.defenders && inReport ? 'Landung ' : ''
  element.replaceChildren(icon(balance.missing ? 'warning' : 'check'), prefix + landingAdvice(balance))
  return balance.missing > 0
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
  const odds = byId('landing-odds')
  odds.hidden = !!reason
  if (reason) odds.replaceChildren()
  const risk = !reason && showLandingAdvice(odds, state, id)
  landing.classList.toggle('risk', risk)
  const review = byId<HTMLButtonElement>('review-support')
  review.disabled = !canInvade
  review.setAttribute('aria-label', canInvade ? 'Verstärkung für ' + worlds[id].name + ' prüfen' : 'Chaos im Orbit')
  const status = byId('landing-status')
  if (canInvade) status.replaceChildren(icon('imperium'), 'Verstärkung', icon('right'))
  else status.replaceChildren(icon('chaos'), 'Chaos im Orbit')
  byId('landing-reason').textContent = canInvade
    ? reason ?? troops(cargoAt(state, id)) + ' an Bord'
    : ships(enemy) + ' · ' + troops(cargoAt(state, id, 'chaos')) + ' an Bord'
  landing.classList.toggle('hostile', !canInvade)
}

export function battlePanel(issue: Issue, reviewSupport: (planet: PlanetId) => void) {
  const arena = arenaPanel(issue)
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
      || state.visitingShips !== previous.visitingShips || state.chaosVisitors !== previous.chaosVisitors
      || state.cargo !== previous.cargo || selected !== previous.selected || battle !== previous.battle) {
      land.onclick = () => issue({ type: 'land', planet: selected })
      showControl(state)
    }
    if (previous?.battle === battle) return
    if (!battle) {
      arena.refresh(null)
      if (dialog.open) dialog.close()
      return
    }
    byId<HTMLDialogElement>('dialog').close()
    const { report, id } = battle
    byId('battle-phase').textContent = report
      ? (battle.kind === 'orbit' ? 'Orbitbericht' : 'Landungsbericht') + ' · ' + worlds[battle.planet].name
      : battle.kind === 'orbit' ? 'Orbitkontakt' : 'Landungsgefecht'
    byId('battle-paused').hidden = !!report
    byId('battle-edge').hidden = !!report
    if (!report) byId('favored-side').replaceChildren(factionTag(favoredSide(battle)))
    const pause = byId('remain-paused')
    pause.hidden = !report
    const next = state.pendingBattles[0]
    const landing = byId('report-landing')
    landing.hidden = !report || battle.kind !== 'orbit' || report.winner !== 'imperium'
      || state.owners[battle.planet] === 'imperium' || !!next
    if (!landing.hidden) showLandingAdvice(landing, state, battle.planet, true)
    else landing.replaceChildren()
    const hint = reportSupport(state)
    const support = byId('report-support')
    support.hidden = !hint
    byId('report-source').textContent = hint ?? ''
    support.onclick = hint ? () => {
      issue({ type: 'closeBattle', id })
      if (!dialog.open) reviewSupport(battle.planet)
    } : null
    if (report) {
      const finished = outcome(state)
      const label = next ? 'Weiter' : finished ? 'Schließen' : 'Zur Karte'
      const message = next ? 'Pausiert · Nächster Kontakt bei ' + worlds[next.planet].name
        : 'Die Partie bleibt nach dem Schließen pausiert.'
      pause.replaceChildren(icon('pause'), message)
      close.replaceChildren(label, icon(next ? 'right' : finished ? 'close' : 'target'))
      const destination = next ? worlds[next.planet].name : finished ? 'Kampagnenergebnis' : worlds[battle.planet].name
      close.setAttribute('aria-label', label + ' · Bericht schließen · ' + destination)
    }
    heading.textContent = title(battle)
    dialog.dataset.phase = report ? 'report' : 'contact'
    dialog.dataset.kind = battle.kind
    const portraits = battleScene(byId('battle-art'), battle, stationed(state, battle.planet))
    const details = reportDetails(state)
    forceColumn(battle, true, details?.attack, portraits?.attack)
    forceColumn(battle, false, details?.defense, portraits?.defense)
    showAftermath(battle, details)
    const { left, right } = assessment(battle)
    const turns = battle.orders?.length
    byId('battle-tactics').textContent = turns && report ? 'Verlauf' : 'Konter'
    const points = turns ? turns + (turns === 1 ? ' Runde · ' : ' Runden · ')
      : battle.lineup ? left.score + ':' + right.score + ' Pkt. · ' : ''
    byId('battle-text').textContent = points + summary(state, battle)
    byId('battle-orbit').replaceChildren(!report && battle.kind === 'orbit' && !battle.defense
      ? 'Unverteidigt' : orbitTag(state, battle.planet))
    byId('battle-ground').replaceChildren(factionTag(state.owners[battle.planet]))
    resolve.hidden = !!report
    close.hidden = !report
    resolve.onclick = () => issue({ type: 'resolveBattle', id })
    close.onclick = () => issue({ type: 'closeBattle', id })
    if (!dialog.open) dialog.showModal()
    arena.refresh(battle)
  }
  return { refresh }
}
