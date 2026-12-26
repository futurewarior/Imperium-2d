import { playerOf } from '../data/addons/registry'
import type { Theatre } from '../data/classes'
import { fortStats, fortProducts, layers, nextFort, numerals, type FortProduct, type Installation } from '../data/defenses'
import { factions, type Faction, type PlanetId } from '../data/sector'
import { fortArt } from '../render/fort'
import { quote } from '../sim/charters'
import { fortAt, fortName } from '../sim/defenses'
import { orderBlocker } from '../sim/production'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { el, link } from './folio'
import { combatStats, factionTag } from './forces'

export function fortCard(side: Faction, layer: Theatre, fort: Installation | null, planet: PlanetId) {
  const card = el('article', 'fort-card')
  card.style.setProperty('--seal', factions[side].color)
  const header = el('div', 'fort-title')
  const label = el('div')
  label.append(el('strong', '', fortName(side, layer, fort ? planet : undefined)))
  const name = layer === 'orbit' ? 'Orbit' : 'Boden'
  const level = fort ? 'Stufe ' + numerals[fort.tier] : 'Unbebaut'
  label.append(el('span', '', name + ' · ' + level))
  header.append(fortArt(side, layer), label)
  card.append(header)
  if (fort) {
    const rule = fortStats[layer][fort.tier]
    const hp = el('div', 'fort-hp')
    const bar = el('meter')
    bar.max = rule.hp
    bar.value = fort.hp
    bar.ariaLabel = 'Anlagenstärke'
    hp.append(bar, fort.hp ? combatStats(rule.damage, fort.hp, rule.hp) : el('b', '', 'Zerstört'))
    card.append(hp)
    if (fort.hp) {
      const effect = layer === 'orbit' ? 'Sperrt feindliche Landungen'
        : 'Feste Garnison ' + fort.tier + ' · −' + rule.protection + ' % Schaden für Trupps'
      card.append(el('span', 'fort-effect', effect + ' · bis zu ' + rule.damage + ' Schaden je Runde'))
    }
  }
  return card
}

export function showForts(state: GameState, order: (id: FortProduct) => void) {
  const id = state.selected, side = state.owners[id]
  const panel = byId('fort-panel')
  const info = byId('fort-intel')
  const title = el('h3', 'kicker', 'Verteidigung')
  title.append(factionTag(side))
  panel.replaceChildren(title)
  info.replaceChildren()
  for (const layer of layers) {
    const fort = fortAt(state, id, layer)
    const card = fortCard(side, layer, fort, id)
    panel.append(card)
    if (fort) info.append(fortCard(side, layer, fort, id))
    if (side !== playerOf(state)) continue
    const key = nextFort(layer, fort)
    if (!key) {
      card.append(el('span', 'fort-max', 'Maximal ausgebaut'))
      continue
    }
    const job = fortProducts[key]
    const label = job.repair ? 'Reparieren' : (fort ? 'Ausbauen auf ' : 'Errichten · ') + numerals[job.tier]
    const button = link(label, () => order(key), 'fort-order')
    button.id = 'order-defense-' + layer
    const ticks = quote(state, side, key, id)
    const stats = fortStats[layer][job.tier]
    if (!job.repair) {
      const bonus = stats.protection ? ' · ' + stats.protection + ' % Schutz' : ''
      card.append(el('small', '', 'Ziel · ' + stats.hp + ' LP · ' + stats.damage + ' Schaden' + bonus))
    }
    button.append(el('span', '', job.cost + ' Req. · ' + ticks + ' Ticks'))
    const blocker = orderBlocker(state, id, key)
    button.disabled = !!blocker
    button.setAttribute('aria-label', fortName(side, layer) + ' · ' + label + ' · ' + job.cost + ' Req. · ' + ticks + ' Ticks')
    card.append(button)
    if (blocker) card.append(el('span', 'fort-block', blocker))
  }
  if (!info.childElementCount) info.append(el('span', 'fort-effect', 'Keine Verteidigungsanlagen'))
}
