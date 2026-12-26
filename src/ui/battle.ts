import { fortStats } from '../data/defenses'
import { finalBlocker } from '../sim/objectives'
import { capitalOf, objectiveOf, packs, playerOf, rivalOf } from '../data/addons/registry'
import { factions, worlds, type PlanetId } from '../data/sector'
import { outcome } from '../sim/campaign'
import { battleScene } from '../render/battleScene'
import { stationed } from '../render/groundForces'
import { assessment, landingBlocker, type Battle, type BattleCommand } from '../sim/combat'
import { cargoAt, shipsAt } from '../sim/movement'
import type { GameState } from '../sim/state'
import { group as formation } from '../sim/formations'
import { siegeRounds } from '../sim/siege'
import { deploy } from '../sim/volley'
import { fortAt } from '../sim/defenses'
import { landingBalance } from '../sim/support'
import { arenaPanel } from './arena'
import { retreatSummary, showRetreat } from './retreat'
import { showSiege } from './siege'
import { byId } from './dom'
import { combatStats, factionTag, orbitTag, ships, troops, wingStats } from './forces'
import { icon } from './icons'
import { reportDetails, transportLoss, type ReportDetails } from './report'
import { favoredSide, landingAdvice, reportSupport } from './tactics'

type Issue = (command: BattleCommand) => void

function forceColumn(battle: Battle, attacking: boolean, siege: ReturnType<typeof siegeRounds> | undefined, result?: ReportDetails['attack'], portrait?: HTMLCanvasElement | null) {
  const { kind } = battle
  const side = attacking ? battle.attacker : battle.defender
  const size = attacking ? battle.attack : battle.defense
  const group = byId(attacking ? 'attack' : 'defense')
  const role = document.createElement('span')
  role.textContent = attacking ? 'Angriff' : 'Verteidigung'
  const units = document.createElement('strong')
  const live = attacking ? siege?.offense : siege?.defense
  const amount = result?.survivors ?? live?.squads.reduce((n, s) => n + s.count, 0) ?? size
  units.append(icon(kind === 'orbit' ? 'ship' : 'troop'), kind === 'orbit' ? ships(amount) : troops(amount))
  group.replaceChildren(role, factionTag(side), units)
  group.className = side
  group.classList.toggle('victor', !!result?.won)
  if (!result && amount && side !== 'neutral') {
    const ranks = attacking ? battle.lineup?.offense : battle.lineup?.defense
    group.append(wingStats(side, live ?? deploy(kind, side, formation(size, ranks))))
  } else if (!result && !attacking && !amount && siege?.hp && battle.siege) {
    units.textContent = kind === 'orbit' ? 'Orbitalanlage' : 'Bunker'
    group.append(combatStats(fortStats[kind][battle.siege.fort.tier].damage, siege.hp))
  }
  if (portrait) {
    portrait.className = 'force-art'
    portrait.setAttribute('aria-hidden', 'true')
    group.append(portrait)
  }
  if (result) {
    if (result.won) role.append(' · Sieg', icon('crown'))
    const label = document.createElement('span')
    label.className = 'survivors'
    label.textContent = result.withdrawing ? 'Im Rückzug' : kind === 'orbit' ? 'Verblieben' : 'Überlebende'
    units.before(label)
    const losses = document.createElement('small')
    losses.textContent = size ? result.losses + ' von ' + size + ' verloren' : battle.siege ? 'Feste Stellung' : 'Unverteidigt'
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

function title(state: GameState, battle: Battle) {
  const { report, attacker, kind, planet } = battle
  const name = worlds[planet].name
  if (!report) return kind === 'orbit' ? 'Orbitgefecht über ' + name : 'Landung auf ' + name
  if (battle.retreat) return 'Rückzug nach ' + worlds[battle.retreat.to].name
  if (kind === 'orbit' && !battle.siege && state.owners[planet] === 'neutral' && fortAt(state, planet, kind)) return 'Orbitalanlage noch aktiv'
  if (kind === 'orbit' && report.winner === 'neutral') return 'Angriff abgewehrt'
  if (kind === 'orbit') return report.winner === playerOf(state) ? 'Orbit gesichert' : factions[report.winner].short + ' sichert den Orbit'
  if (report.winner === attacker) return name + (attacker === playerOf(state) ? ' erobert' : ' verloren')
  return attacker === playerOf(state) ? 'Landung gescheitert' : 'Landung abgewehrt'
}

function summary(state: GameState, battle: Battle) {
  const { report, kind, planet, attacker, defense } = battle
  const enemy = packs[rivalOf(state)]
  const home = capitalOf(state), target = objectiveOf(state)
  const name = worlds[planet].name
  if (!report) {
    if (battle.siege) return kind === 'orbit' ? 'Orbit nicht gesichert – Orbitalverteidigung und feindliche Schiffe ausschalten.'
      : 'Die Garnison ist an den Bunker gebunden. Nach acht Runden hält die Verteidigung bei verbleibendem Widerstand.'
    if (!defense) return kind === 'orbit'
      ? 'Im Orbit gibt es keine Verteidiger. Der Bodenbesitz bleibt unverändert.'
      : 'Der Boden ist unverteidigt. Erst die Auswertung überträgt die Kontrolle.'
    const { left, right } = assessment(battle, playerOf(state))
    const rule = left.score === right.score
      ? 'Bei Gleichstand gewinnt ' + (kind === 'orbit' ? 'der Angreifer.' : 'der Verteidiger.')
      : 'Die höhere Punktzahl gewinnt.'
    return 'Automatik · ' + rule + (kind === 'orbit' ? ' Der Kampf entscheidet nur über den Orbit.'
      : ' Eine erfolgreiche Landung überträgt die Kontrolle über ' + name + '.')
  }
  if (battle.retreat) return retreatSummary(state, battle)
  if (kind === 'ground') {
    if (report.winner === attacker) {
      if (planet === target && attacker === playerOf(state)) return 'Sieg! Du hältst ' + worlds[home].name + ' und hast ' + name + ' erobert.'
      if (planet === home && attacker === rivalOf(state)) return 'Niederlage. ' + enemy.article + ' hat deine Hauptwelt ' + name + ' erobert.'
      return attacker === playerOf(state) ? 'Deine Truppen halten jetzt den Boden von ' + name + '. Der Ausbau ist freigeschaltet.'
        : enemy.article + ' hält jetzt ' + name + '.'
    }
    return attacker === playerOf(state) ? 'Die Verteidiger halten den Boden. Deine Schiffe bleiben im Orbit.'
      : 'Deine Truppen halten den Boden. Die feindliche Flotte bleibt im Orbit.'
  }
  const owner = state.owners[planet]
  if (owner === 'neutral') return name + ' bleibt neutral.'
  if (owner === report.winner) return (owner === playerOf(state) ? 'Du hältst' : enemy.article + ' hält')
    + ' den Orbit und den Boden von ' + name + '.'
  if (owner === playerOf(state)) return 'Du kontrollierst ' + name + ' weiterhin am Boden.'
  return enemy.identity.short + ' hält den Boden von ' + name + '.'
}

function showLandingAdvice(element: HTMLElement, state: GameState, id: Battle['planet'], inReport = false) {
  const barrier = id === objectiveOf(state) && finalBlocker(state)
  if (barrier) {
    element.classList.add('risk')
    element.replaceChildren(icon('warning'), barrier)
    return true
  }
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
  const rival = rivalOf(state)
  const enemy = shipsAt(state, id, rival)
  const occupiedLabel = factions[rival].short + ' im Orbit'
  byId('orbit-owner').replaceChildren(orbitTag(state, id))
  byId('ground-owner').replaceChildren(factionTag(owner))
  const landing = byId('landing')
  const canInvade = ready > 0 && owner !== playerOf(state)
  const occupied = enemy > 0 && owner === playerOf(state)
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
  review.setAttribute('aria-label', canInvade ? 'Verstärkung für ' + worlds[id].name + ' prüfen' : occupiedLabel)
  const status = byId('landing-status')
  if (canInvade) status.replaceChildren(icon(playerOf(state)), 'Verstärkung', icon('right'))
  else status.replaceChildren(icon(rival), occupiedLabel)
  byId('landing-reason').textContent = canInvade
    ? reason ?? troops(cargoAt(state, id)) + ' an Bord'
    : ships(enemy) + ' · ' + troops(cargoAt(state, id, rival)) + ' an Bord'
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
    if (state.expedition || state.owners !== previous?.owners || state.production !== previous.production || !!state.plan !== !!previous.plan
      || state.visitingShips !== previous.visitingShips || state.chaosVisitors !== previous.chaosVisitors
      || state.cargo !== previous.cargo || selected !== previous.selected || battle !== previous.battle) {
      land.onclick = () => issue({ type: 'land', planet: selected })
      showControl(state)
    }
    if (previous?.battle === battle) return
    if (!battle) {
      arena.refresh(null, playerOf(state))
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
    if (!report) byId('favored-side').replaceChildren(factionTag(favoredSide(battle, playerOf(state))))
    const pause = byId('remain-paused')
    pause.hidden = !report
    const next = state.pendingBattles[0]
    const landing = byId('report-landing')
    landing.hidden = !report || battle.kind !== 'orbit' || report.winner !== playerOf(state)
      || state.owners[battle.planet] === playerOf(state) || !!next || !!fortAt(state, battle.planet, 'orbit')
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
    heading.textContent = title(state, battle)
    dialog.dataset.phase = report ? 'report' : 'contact'
    dialog.dataset.kind = battle.kind
    const portraits = battleScene(byId('battle-art'), battle, stationed(state, battle.planet), playerOf(state))
    const details = reportDetails(state)
    const siege = battle.siege && siegeRounds(battle, playerOf(state), !!report)
    forceColumn(battle, true, siege, details?.attack, portraits?.attack)
    forceColumn(battle, false, siege, details?.defense, portraits?.defense)
    showAftermath(battle, details)
    const { left, right } = assessment(battle, playerOf(state))
    const turns = battle.orders?.length
    byId('battle-tactics').textContent = turns && report ? 'Verlauf' : 'Konter'
    const points = turns ? turns + (turns === 1 ? ' Runde · ' : ' Runden · ')
      : battle.lineup && !battle.siege ? left.score + ':' + right.score + ' Pkt. · ' : ''
    byId('battle-text').textContent = points + summary(state, battle)
    byId('battle-orbit').replaceChildren(!report && battle.kind === 'orbit' && !battle.defense && !battle.siege
      ? 'Unverteidigt' : orbitTag(state, battle.planet))
    byId('battle-ground').replaceChildren(factionTag(state.owners[battle.planet]))
    resolve.hidden = !!report
    close.hidden = !report
    resolve.onclick = () => issue({ type: 'resolveBattle', id })
    close.onclick = () => issue({ type: 'closeBattle', id })
    if (!dialog.open) dialog.showModal()
    arena.refresh(battle, playerOf(state))
    const automaticOnly = showSiege(state, battle, siege, issue)
    showRetreat(state, issue)
    byId<HTMLButtonElement>('battle-tactics').disabled = automaticOnly
    if (battle.siege && (report || !battle.siege.moves.length)) byId('battle-title').parentElement!.scrollTop = 0
    if (battle.siege && !report) {
      const label = battle.siege.moves.length || automaticOnly ? 'Rest automatisch' : 'Automatisch'
      byId('resolve-label').textContent = label
      resolve.setAttribute('aria-label', label)
    }
  }
  return { refresh }
}
