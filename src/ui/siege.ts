import { playerOf } from '../data/addons/registry'
import { classNames } from '../data/classes'
import type { Battle, BattleCommand } from '../sim/combat'
import { roundLimit } from '../sim/rounds'
import { siegeRounds } from '../sim/siege'
import type { GameState } from '../sim/state'
import { skills, type Wing } from '../sim/volley'
import { byId } from './dom'
import { el, link } from './folio'
import { fortCard } from './forts'

function choose<T extends string>(label: string, options: readonly { key: T, title: string }[]) {
  const field = el('label', '', label)
  const select = el('select')
  for (const { key, title } of options) select.add(new Option(title, key))
  field.append(select)
  return { field, value: () => options[select.selectedIndex]!.key }
}

const options = (wing: Wing) => wing.squads.filter(s => s.count).map(s =>
  ({ key: s.id, title: s.count + ' × ' + classNames[s.id] + ' · ' + s.hp + ' LP' }))
const skillTitles = { salvo: 'Salve', boost: 'Impuls · +2 pro Einheit', guard: 'Schutz · Treffer abwehren' }

export function showSiege(state: GameState, battle: Battle, issue: (command: BattleCommand) => void) {
  const panel = byId('siege-panel')
  const toggle = byId<HTMLButtonElement>('direct-siege')
  toggle.hidden = true
  toggle.onclick = null
  panel.hidden = !battle.siege
  panel.replaceChildren()
  if (!battle.siege) return false
  const player = playerOf(state)
  const attack = player === battle.attacker
  const result = siegeRounds(battle, player, !!battle.report)!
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
  const active = options(own)
  if (!active.length || (!attack && player !== battle.defender)) {
    panel.append(el('p', '', 'Keine eigenen mobilen Einheiten im Einsatz. Die Anlage kämpft automatisch.'))
    return true
  }
  const commands = el('div', 'siege-controls')
  const source = choose('Verband', active)
  const targets = options(attack ? result.defense : result.offense)
  const target = choose('Ziel', attack && hp ? [...targets, { key: 'fort' as const, title: 'Anlage · ' + hp + ' LP' }] : targets)
  const skill = choose('Einsatz', skills.filter(s => own.reserve || s === 'salvo').map(key => ({ key, title: skillTitles[key] })))
  const play = link('Runde ' + (rounds.length + 1) + ' spielen', () => issue({
    type: 'playSiege', id: battle.id, turn: rounds.length + 1,
    order: { source: source.value(), target: target.value(), skill: skill.value() },
  }), 'brass')
  play.id = 'play-siege'
  commands.append(source.field, target.field, skill.field,
    el('small', '', own.reserve ? 'Eine Reserve für Impuls oder Schutz. Anlagen feuern selbstständig.' : 'Reserve verbraucht.'), play)
  toggle.onclick = () => {
    toggle.hidden = true
    commands.hidden = false
    commands.querySelector('select')?.focus({ preventScroll: true })
    commands.scrollIntoView({ block: 'center' })
  }
  toggle.hidden = !!rounds.length
  commands.hidden = !toggle.hidden
  panel.append(commands)
  if (rounds.length) play.focus({ preventScroll: true })
  return false
}
