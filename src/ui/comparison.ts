import { shadow } from '../sim/intel'
import { activeArmies, playerOf, rivalOf, seatOf } from '../data/addons/registry'
import { bonus, classes, classNames, unitStats, type Army, type Theatre } from '../data/classes'
import { worlds, type Faction } from '../data/sector'
import { siegeResult } from '../sim/siege'
import { forces } from '../sim/combat'
import { hostileFort } from '../sim/defenses'
import { compare, group, join, matchup, quantity, type Formation } from '../sim/formations'
import { embarked, planFleet } from '../sim/movement'
import { aboardAt, fleetAt, groundAt } from '../sim/orbit'
import type { GameState } from '../sim/state'
import { replay } from '../sim/rounds'
import { formation, type Withdrawal } from '../sim/volley'
import { showRecord } from './strikes'
import { holdsOrbit } from '../sim/support'
import { unitArt } from './arsenal'
import { byId } from './dom'
import { factionTag, troops } from './forces'

type Mode = 'route' | 'support' | 'battle'
type Points = ReturnType<typeof compare>['left']

interface Contest {
  kind: Theatre
  attacker: Army
  defender: Faction
  attack: Formation
  defense: Formation
  notice?: string | undefined
  siege?: { won: boolean, remaining: Formation, hp: number, escaped?: Withdrawal }
}

// Reports must keep using the pre-battle lineup, including defeated units.
function snapshot(state: GameState, mode: Mode, kind: Theatre): Contest {
  const { battle, plan } = state
  if (mode === 'battle' && battle) {
    return {
      kind: battle.kind, attacker: battle.attacker, defender: battle.defender,
      attack: group(battle.attack, battle.lineup?.offense), defense: group(battle.defense, battle.lineup?.defense),
    }
  }
  const transfer = mode === 'route' && plan?.to ? plan : null
  const to = transfer?.to ?? state.selected
  const fleet = join(fleetAt(state, to), transfer ? planFleet(transfer) : group(0))
  const enemy = fleetAt(state, to, rivalOf(state))
  if (kind === 'orbit') {
    return { kind, attacker: playerOf(state), defender: enemy.total || state.owners[to] === rivalOf(state) ? rivalOf(state) : 'neutral',
      attack: fleet, defense: enemy }
  }
  const attack = join(aboardAt(state, to), transfer ? embarked(state, transfer) : group(0))
  const defender = state.owners[to]
  const notice = !compare('orbit', fleet, enemy).won ? 'Landung blockiert · Orbit unterlegen'
    : defender === playerOf(state) ? 'Eigene Welt · ' + troops(groundAt(state, to).total + attack.total) + ' nach Ankunft'
    : !attack.total ? 'Keine Truppen an Bord' : undefined
  return { kind, attacker: playerOf(state), defender, attack, defense: groundAt(state, to), notice }
}

function label(tag: 'span' | 'small' | 'strong' | 'p', text: string) {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}

function score(side: Faction, points: Points, role: string) {
  const node = document.createElement('div')
  node.className = 'counter-score ' + side
  node.append(factionTag(side), label('span', role), label('strong', String(points.score)),
    label('small', points.base + ' Basis + ' + points.extra + ' Konter'))
  return node
}

function units(kind: Theatre, side: Faction, force: Formation, points: Points, remaining: Formation | null) {
  const column = document.createElement('div')
  column.className = 'counter-column ' + side
  if (!force.total || side === 'neutral') {
    column.append(label('p', 'Keine Einheiten'))
    return column
  }
  for (const id of classes[kind]) {
    const n = quantity(force, id)
    if (!n) continue
    const { power, weapon, strong, weak } = unitStats(side, id)
    const extra = (points.counters.find(entry => entry.id === id)?.count ?? 0) * bonus
    const card = document.createElement('article')
    card.className = 'counter-unit'
    card.dataset.unit = id
    const advantage = label('span', (extra ? '+' + extra : 'Stark') + ' gegen ' + classNames[strong])
    advantage.className = extra ? 'active-counter' : 'potential'
    const risk = label('span', 'Schwach gegen ' + classNames[weak])
    risk.className = 'vulnerable'
    card.append(unitArt(side, id), label('strong', n + ' × ' + classNames[id]),
      label('small', weapon + ' · ' + power + '\u00a0Pkt.'), advantage, risk)
    if (remaining) {
      const after = quantity(remaining, id)
      card.append(label('p', after + ' übrig · ' + (n - after) + ' verloren'))
    }
    column.append(card)
  }
  return column
}

function display(contest: Contest, report: boolean) {
  const { kind, attacker, defender, attack, defense, notice } = contest
  const friendly = defender === attacker
  const resultPoints = compare(kind, attack, friendly ? group(0) : defense)
  const { left } = resultPoints
  const { won, remaining } = contest.siege ?? resultPoints
  const right = friendly ? matchup(kind, defense, group(0)) : resultPoints.right
  const result = document.createElement('div')
  result.className = 'counter-result'
  const text = notice ?? (contest.siege ? 'Anlage · ' + contest.siege.hp + ' LP · ' + (won ? 'Angriff gewinnt' : 'Verteidigung hält') : !defense.total ? 'Unverteidigt' : (left.score === right.score ? 'Gleichstand · ' : '')
    + (won ? 'Angriff gewinnt' : 'Verteidigung hält'))
  result.append(label('strong', text))
  if (!notice) {
    const count = remaining.total
    result.append(label('span', count + (kind === 'orbit' ? count === 1 ? ' Schiff' : ' Schiffe' : count === 1 ? ' Trupp' : ' Trupps')
      + (report ? ' verblieben' : ' erwartet')))
  }
  const meter = document.createElement('div')
  meter.className = 'counter-meter'
  meter.ariaHidden = 'true'
  const share = document.createElement('i')
  share.className = attacker
  share.style.width = 100 * left.score / (left.score + right.score || 1) + '%'
  const rest = document.createElement('i')
  rest.className = defender
  meter.append(share, rest)
  byId('compare-score').replaceChildren(score(attacker, left, friendly ? 'An Bord' : 'Angriff'),
    score(defender, right, friendly ? 'Am Boden' : 'Verteidigung'), meter, result)
  byId('compare-units').replaceChildren(
    units(kind, attacker, attack, left, report ? contest.siege?.escaped?.side === attacker ? contest.siege.escaped.fleet : won ? remaining : group(0) : null),
    units(kind, defender, defense, right, report ? contest.siege?.escaped?.side === defender ? contest.siege.escaped.fleet : won ? group(0) : remaining : null))
}

export function comparisonPanel() {
  const dialog = byId<HTMLDialogElement>('comparison')
  const body = byId('compare-body')
  let current: GameState
  let mode: Mode = 'route'
  let kind: Theatre = 'orbit'

  function render() {
    const target = current.battle?.planet ?? current.plan?.to ?? current.selected
    const report = !!current.battle?.report
    const scene = kind === 'orbit' ? 'Orbit' : 'Boden'
    const phase = mode === 'route' ? 'Route' : report ? 'Bericht' : 'Kräftevergleich'
    byId('compare-phase').textContent = phase + ' · ' + scene
    byId('compare-title').textContent = worlds[target].name + ' · Konter'
    byId('compare-tabs').hidden = mode !== 'route'
    for (const id of ['orbit', 'ground']) byId('compare-' + id).setAttribute('aria-pressed', String(kind === id))
    const rule = kind === 'orbit' ? 'Im Orbit gewinnt bei Gleichstand der Angriff.' : 'Am Boden hält bei Gleichstand die Verteidigung.'
    const match = report && mode === 'battle' && current.battle?.orders ? replay(current.battle, playerOf(current)) : null
    byId('round-record').hidden = !match
    if (match?.verdict) {
      const { winner, remaining, escaped } = match.verdict
      byId('compare-title').textContent = worlds[target].name + ' · Verlauf'
      showRecord(match)
      if (match.verdict.reason === 'tie') byId('compare-score').append(label('p', rule))
      const columns = activeArmies(current).map(side => {
        const force = formation(match.initial[seatOf(side, match.initial)])
        return units(kind, side, force, matchup(kind, force, group(0)), escaped?.side === side ? escaped.fleet : winner === side ? remaining : group(0))
      })
      byId('compare-units').replaceChildren(...columns)
      byId('compare-rule').textContent = 'Beide Seiten handeln gleichzeitig. Treffer sind auf die LP des Ziels begrenzt. ' + rule
      return
    }
    const view = snapshot(current, mode, kind)
    const fort = mode === 'battle' ? current.battle?.siege?.fort : hostileFort(current, target, kind, playerOf(current))
    if (fort && view.attack.total) {
      const data = mode === 'battle' && current.battle ? current.battle
        : { ...view, ...forces(view.attack, view.defense), siege: { fort, moves: [] } }
      const result = siegeResult(data, playerOf(current))
      const hp = current.battle?.retreat ? result.fortHp : fort.hp
      view.siege = { ...result, hp }
    }
    if (kind === 'ground' && mode === 'route' && hostileFort(current, target, 'orbit', playerOf(current))) {
      view.notice = 'Landung erst nach Ausschalten der Orbitalverteidigung'
    }
    display(view, report)
    byId('compare-rule').textContent = fort ? 'Punkte zeigen nur mobile Einheiten. Die Prognose berücksichtigt die Anlage und bis zu acht Runden.' : 'Automatik · +' + bonus + ' pro Konterpaar. Jede Einheit zählt nur einmal. ' + rule
      + (mode === 'route' ? ' Die Vorschau berücksichtigt keine weiteren Ankünfte oder Bauabschlüsse.' : '')
  }

  for (const source of ['route', 'support', 'battle'] as const) {
    byId(source + '-tactics').onclick = () => {
      mode = source
      kind = current.battle?.kind ?? (mode === 'support' ? 'ground' : 'orbit')
      render()
      dialog.showModal()
      body.scrollTop = 0
    }
  }
  for (const id of ['orbit', 'ground'] as const) {
    byId('compare-' + id).onclick = () => {
      kind = id
      render()
      body.scrollTop = 0
    }
  }
  byId('compare-close').onclick = () => dialog.close()
  function refresh(state: GameState, previous?: GameState) {
    current = state
    if (!dialog.open) return
    if (state.battle !== previous?.battle || (mode === 'route' && (!state.plan?.to || shadow(state, state.plan.to)))
      || (mode === 'support' && !holdsOrbit(state, state.selected))) {
      dialog.close()
    } else if (state.production !== previous?.production || state.rosters !== previous.rosters
      || state.plan !== previous.plan || state.owners !== previous.owners) {
      render()
    }
  }
  return { refresh }
}
