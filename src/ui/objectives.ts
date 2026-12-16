import { capitalOf, objectiveOf, playerOf } from '../data/addons/registry'
import { worlds, type PlanetId } from '../data/atlas'
import { modeName, scenarios } from '../data/scenarios'
import { outcome } from '../sim/campaign'
import { finalBlocker, focusWorld, held, industryGoals, medals, secured } from '../sim/objectives'
import type { GameState } from '../sim/state'
import { byId } from './dom'
import { el } from './folio'

export function distinctions(s: GameState) {
  const mode = s.expedition?.mode ?? 'free'
  if (mode === 'free') return []
  return medals(s).map((earned, i) => el('p', earned ? 'secured' : 'pending',
    (earned ? '✓ ' : '○ ') + scenarios[mode].medals[i]))
}

function progress(s: GameState) {
  const mode = s.expedition?.mode ?? 'free'
  const take = 'Lande auf ' + worlds[objectiveOf(s)].name
  if (outcome(s)) return outcome(s) === 'victory' ? 'Sieg' : 'Niederlage'
  if (mode === 'salvage') {
    const g = industryGoals(s)
    if (g.ready) return 'Dominanz ' + held(s, 'industry') + '/20'
    if (g.area.length < 3) return 'Bergungszonen ' + g.area.length + '/3'
    if (!g.local) return 'Werft in der Zone bauen'
    return g.yards.length < 2 ? 'Werften 1/2' : 'Einkommen ' + g.income + '/19'
  }
  if (!finalBlocker(s)) return take
  if (mode === 'fire') return 'Karth oder beide Flanken'
  if (!secured(s, 'karth')) return 'Karth sichern'
  if (!secured(s, 'asterion')) return 'Asterion sichern'
  return 'Nachschub ' + Math.max(held(s, 'helion'), held(s, 'nivis')) + '/10'
}

function goals(s: GameState) {
  const mode = s.expedition?.mode ?? 'free'
  const box = byId('objectives')
  byId('orders-name').textContent = modeName(mode)
  box.replaceChildren()
  const check = (text: string, yes: boolean) => box.append(el('p', yes ? 'secured' : 'pending', (yes ? '✓ ' : '○ ') + text))
  const home = capitalOf(s)
  box.append(el('h3', 'kicker', 'Einsatzbefehl'))
  if (mode !== 'free') box.append(el('p', '', scenarios[mode].objective))
  check('Halte ' + worlds[home].name, s.owners[home] === playerOf(s))
  if (mode === 'heart') {
    check('Asterion und Karth gesichert', secured(s, home) && secured(s, 'karth'))
    for (const id of ['helion', 'nivis'] as const) {
      const n = Math.min(held(s, id), 10)
      check('Über ' + worlds[id].name + ' · ' + n + '/10 Ticks', n === 10)
    }
  } else if (mode === 'fire') {
    check('Werftschlag · Karth', secured(s, 'karth'))
    check('Zange · Helion und Silex', secured(s, 'helion') && secured(s, 'silex'))
  } else if (mode === 'salvage') {
    const g = industryGoals(s)
    for (const p of scenarios.salvage.focus) check(worlds[p].name, secured(s, p))
    check('Werften · ' + g.yards.length + '/2', g.yards.length >= 2)
    check('Werft im Bergungsgebiet', g.local)
    check('Einkommen · ' + g.income + '/19 pro Tag', g.income >= 19)
    check('Dominanz · ' + held(s, 'industry') + '/20 Ticks', held(s, 'industry') >= 20)
  }
  const target = objectiveOf(s)
  check((mode === 'salvage' ? 'Alternativ · ' : '') + 'Landung auf ' + worlds[target].name, s.owners[target] === playerOf(s))
  if (mode !== 'free') {
    box.append(el('p', 'order-note', 'Gesichert bedeutet eigener Boden und kein feindliches Schiff im Orbit. Eine Unterbrechung setzt die Haltezeit zurück.'),
      el('h3', 'kicker', 'Nebenziele bei Sieg'), ...distinctions(s))
  }
}

export function objectivePanel(pause: () => void, locate: (id: PlanetId) => void, events: (s: GameState) => void) {
  const dialog = byId<HTMLDialogElement>('orders-dialog')
  const summary = byId('orders-summary')
  const action = byId<HTMLButtonElement>('orders-locate')
  let current: GameState
  byId('orders-close').onclick = () => dialog.close()
  function open() {
    if (!current.paused) pause()
    if (current.battle || current.expedition?.warning) return
    goals(current)
    events(current)
    action.disabled = !!current.plan
    action.textContent = current.plan ? 'Verlegung läuft' : worlds[focusWorld(current)].name + ' zeigen'
    action.onclick = () => { dialog.close(); locate(focusWorld(current)) }
    dialog.showModal()
    dialog.scrollTop = 0
  }
  function refresh(s: GameState) {
    current = s
    document.body.classList.toggle('expedition', !!s.expedition)
    summary.hidden = !s.expedition
    if (!s.expedition) return
    summary.replaceChildren(el('b', '', progress(s)), el('small', 'weather-brief', 'Einsatzakte öffnen'))
    byId('focus-target').title = 'Einsatzakte öffnen'
    if (dialog.open) goals(s)
  }
  return { open, refresh }
}
