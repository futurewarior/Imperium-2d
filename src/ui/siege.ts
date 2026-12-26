import { playerOf } from '../data/addons/registry'
import { classNames, unitStats, type Army, type ClassId } from '../data/classes'
import { fortStats } from '../data/defenses'
import type { Battle, BattleCommand } from '../sim/combat'
import { roundLimit } from '../sim/rounds'
import { previewSiege, type siegeRounds, type SiegeOrder, type SiegeRound } from '../sim/siege'
import type { GameState } from '../sim/state'
import { boostPower, skills, type Wing } from '../sim/volley'
import { byId } from './dom'
import { el, link } from './folio'
import { combatStats } from './forces'
import { fortCard } from './forts'

type Status = ReturnType<typeof siegeRounds>

function choose<T extends string>(label: string, options: readonly { key: T, title: string }[]) {
  const field = el('label')
  const heading = el('span', 'siege-label', label)
  const select = el('select')
  select.setAttribute('aria-label', label)
  for (const { key, title } of options) select.add(new Option(title, key))
  field.append(heading, select)
  return { field, heading, select, value: () => options[select.selectedIndex]!.key }
}

const options = (wing: Wing) => wing.squads.filter(s => s.count).map(s =>
  ({ key: s.id, title: s.count + ' × ' + classNames[s.id] }))
const skillTitles = { salvo: 'Salve', boost: 'Impuls', guard: 'Schutz' }

function squadStats(side: Army, wing: Wing, id: ClassId) {
  const squad = wing.squads.find(s => s.id === id)!
  return combatStats(squad.count * unitStats(side, id).power, squad.hp)
}

function forecast(battle: Battle, player: Army, hp: number, order?: SiegeOrder) {
  const panel = el('div', 'round-forecast')
  panel.id = 'siege-forecast'
  const round = previewSiege(battle, player, order)
  if (!round) return panel
  const attacking = player === battle.attacker
  const turn = battle.siege!.moves.length + 1
  panel.append(el('div', 'forecast-title', (order ? 'Rundenschaden' : 'Automatik') + ' · Runde ' + turn))
  function row(own: boolean, source: string, target: string, amount: number, detail: string) {
    const line = el('div', own ? 'own-fire' : 'enemy-fire')
    line.append(el('span', '', source + ' → ' + target), el('b', '', amount + ' Schaden'))
    if (detail) line.append(el('small', '', detail))
    panel.append(line)
  }
  function mobile(own: boolean, choice: SiegeOrder, hit: SiegeRound['attackHit']) {
    const target = choice.target === 'fort' ? 'Anlage' : classNames[choice.target]
    const raw = hit.base + hit.extra + hit.boost
    const bunker = battle.kind === 'ground' && own === attacking && hp && choice.target !== 'fort'
    const limit = bunker ? 'Bunkerschutz oder Ziel-LP' : 'Ziel-LP erreicht'
    const detail = hit.base + ' ATK' + (hit.extra ? ' + ' + hit.extra + ' Konter' : '')
      + (hit.boost ? ' + ' + hit.boost + ' Impuls' : '')
      + (!hit.damage ? ' · geblockt' : raw > hit.damage ? ' · ' + limit : '')
    row(own, (own ? 'Du' : 'Gegner') + ' · ' + classNames[choice.source], target, hit.damage, detail)
  }
  if (attacking) mobile(true, round.offense, round.attackHit)
  if (round.defense && round.defenseHit) mobile(!attacking, round.defense, round.defenseHit)
  const fort = battle.defender === player ? 'Eigene Anlage' : battle.defender === 'neutral' ? 'Neutrale Anlage' : 'Feindliche Anlage'
  if (hp) row(battle.defender === player, fort, classNames[round.supportedTarget], round.support,
    round.offense.skill === 'guard' ? 'Durch Schutz geblockt' : !round.support ? 'Ziel bereits zerstört' : '')
  if (!attacking) mobile(false, round.offense, round.attackHit)
  return panel
}

export function showSiege(state: GameState, battle: Battle, result: Status | undefined, issue: (command: BattleCommand) => void) {
  const panel = byId('siege-panel')
  const toggle = byId<HTMLButtonElement>('direct-siege')
  toggle.hidden = true
  toggle.onclick = null
  panel.hidden = !battle.siege
  panel.replaceChildren()
  if (!battle.siege || !result) return false
  const player = playerOf(state)
  const attack = player === battle.attacker
  const { hp, rounds } = result
  const card = fortCard(battle.defender, battle.kind, { ...battle.siege.fort, hp }, battle.planet)
  panel.append(card)
  const last = rounds.at(-1)
  if (last) {
    const note = el('p', 'salvo-note', 'Runde ' + rounds.length + '/' + roundLimit + ' · Angriff ' + last.dealt
      + ' · Abwehr ' + last.received + ' · Anlage ' + last.support + ' Schaden')
    note.setAttribute('aria-live', 'polite')
    panel.append(note)
  }
  if (battle.report) return false
  const own = attack ? result.offense : result.defense
  const other = attack ? result.defense : result.offense
  const active = options(own)
  const automatic = forecast(battle, player, hp)
  panel.append(automatic)
  if (!active.length || (!attack && player !== battle.defender)) {
    panel.append(el('p', '', 'Keine eigenen mobilen Einheiten im Einsatz. Die Anlage kämpft automatisch.'))
    return true
  }
  const commands = el('div', 'siege-controls')
  const source = choose('Verband', active)
  const targets = options(other)
  const target = choose('Ziel', attack && hp ? [...targets, { key: 'fort' as const, title: 'Anlage' }] : targets)
  const skill = choose('Einsatz', skills.filter(s => own.reserve || s === 'salvo').map(key => ({ key, title: skillTitles[key] })))
  const order = (): SiegeOrder => ({ source: source.value(), target: target.value(), skill: skill.value() })
  const help = el('small', 'skill-note')
  const preview = el('div', 'siege-preview')
  preview.setAttribute('aria-live', 'polite')
  function refresh() {
    const choice = order()
    source.heading.replaceChildren('Verband', squadStats(player, own, choice.source))
    const enemy = attack ? battle.defender : battle.attacker
    if (choice.target === 'fort') {
      target.heading.replaceChildren('Ziel', combatStats(fortStats[battle.kind][battle.siege!.fort.tier].damage, hp))
    } else if (enemy !== 'neutral') target.heading.replaceChildren('Ziel', squadStats(enemy, other, choice.target))
    help.textContent = !own.reserve ? 'Reserve verbraucht.'
      : choice.skill === 'boost' ? 'Impuls gibt +' + boostPower + ' Schaden je Einheit im Verband. Verbraucht die Reserve.'
      : choice.skill === 'guard' ? 'Schutz blockiert das Gegenfeuer dieser Runde. Verbraucht die Reserve.'
      : 'Eine Reserve für Impuls (+' + boostPower + ' je Einheit) oder Schutz. Anlagen feuern selbstständig.'
    preview.replaceChildren(forecast(battle, player, hp, choice))
  }
  const play = link('Runde ' + (rounds.length + 1) + ' spielen', () => issue({
    type: 'playSiege', id: battle.id, turn: rounds.length + 1, order: order(),
  }), 'brass')
  play.id = 'play-siege'
  commands.append(source.field, target.field, skill.field, help, preview, play)
  commands.onchange = refresh
  function direct() {
    toggle.hidden = true
    automatic.remove()
    commands.hidden = false
    refresh()
  }
  toggle.onclick = () => {
    direct()
    source.select.focus({ preventScroll: true })
    commands.scrollIntoView({ block: 'center' })
  }
  commands.hidden = !rounds.length
  toggle.hidden = !!rounds.length
  panel.append(commands)
  if (rounds.length) {
    direct()
    play.focus({ preventScroll: true })
  }
  return false
}
