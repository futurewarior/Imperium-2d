import { activeArmies, packs, seatOf } from '../data/addons/registry'
import { classNames, unitStats, type Army } from '../data/classes'
import type { Engagement } from '../sim/rounds'
import { strength, type Hit } from '../sim/volley'
import { byId } from './dom'
import { factionTag } from './forces'
import { icon } from './icons'

export function strike(node: HTMLElement, side: Army, hit: Hit) {
  const { order, base, extra, boost, blocked, damage, losses } = hit
  const { weapon } = unitStats(side, order.source)
  const route = document.createElement('strong')
  route.append(icon(side), classNames[order.source] + ' → ' + classNames[order.target])
  route.setAttribute('aria-label', packs[side].identity.short + ' · '
    + classNames[order.source] + ' gegen ' + classNames[order.target])
  const result = document.createElement('b')
  result.textContent = blocked ? 'Geblockt' : '−' + damage + ' LP'
  const detail = document.createElement('span')
  // Each bonus can move to the next line as a single readable amount.
  detail.textContent = weapon + ' ' + base
    + (extra ? ' +\u00a0' + extra + '\u00a0Konter' : '')
    + (boost ? ' +\u00a0' + boost + '\u00a0Impuls' : '')
  const down = document.createElement('small')
  down.textContent = losses ? '−' + losses + (losses === 1 ? ' Einheit' : ' Einh.') : ''
  node.className = 'strike ' + side
  node.replaceChildren(route, result, detail, down)
}

export function showRecord({ rounds, verdict, board }: Engagement) {
  if (!verdict) return
  const score = document.createElement('div')
  score.className = 'counter-result'
  const reason = verdict.escaped ? 'Rückzug' : verdict.reason === 'limit' ? 'LP-Vorsprung' : verdict.reason === 'tie' ? 'Gleichstand' : 'Gegenseite besiegt'
  score.append(factionTag(verdict.winner), 'gewinnt · ' + reason)
  byId('compare-score').replaceChildren(score)
  const sides = activeArmies(board)
  const record = byId('round-record')
  record.replaceChildren()
  for (const [i, round] of rounds.entries()) {
    const row = document.createElement('article')
    const title = document.createElement('h3')
    title.textContent = 'Runde ' + (i + 1) + (round.automatic ? ' · Auto' : ' · Manuell')
    const hp = document.createElement('span')
    hp.textContent = sides.map(side => strength(round.after[seatOf(side, board)])).join(' : ') + ' LP'
    title.append(hp)
    row.append(title)
    for (const side of sides) {
      const line = document.createElement('div')
      strike(line, side, round[seatOf(side, board)])
      row.append(line)
    }
    record.append(row)
  }
  const end = document.createElement('p')
  end.textContent = verdict.escaped ? 'Rückzug nach Runde ' + rounds.length + ' · Nachhutverlust ' + verdict.escaped.lost
    : !strength(board[seatOf(verdict.winner, board)]) ? 'Beide Seiten bei 0 LP. Eine Einheit überlebt gemäß Gleichstandsregel.'
    : verdict.reason === 'eliminated' ? 'Die unterlegene Seite hat alle Einheiten verloren.'
    : 'Nach Runde acht scheidet die unterlegene Seite mit allen verbliebenen Einheiten aus.'
  record.append(end)
}
