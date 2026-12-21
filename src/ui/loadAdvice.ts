import { classNames, land } from '../data/classes'
import { worlds } from '../data/sector'
import { quantity, type Formation } from '../sim/formations'
import { previewLoad, type ConfirmLoad, type LoadSuggestion } from '../sim/loadAdvice'
import { planLoad } from '../sim/movement'
import type { GameState } from '../sim/state'
import { byId } from './dom'

const reasons = {
  ready: 'Die Trupps im Zielorbit reichen bereits für die Landung.',
  empty: 'Keine Bodentrupps für die Verstärkung verfügbar.',
  contact: 'Feindkontakt spätestens bei Ankunft. Erst den Orbit sichern.',
  blocked: 'Das Kampagnenziel ist noch gesperrt. Keine Landung möglich.',
  insufficient: 'Keine verfügbare Ladung gewinnt die Landung bei aktueller Stärke.',
  limit: 'Zu viele Kombinationen für eine sichere Empfehlung. Bitte manuell wählen.',
}

function composition(group: Formation) {
  return land.filter(id => quantity(group, id)).map(id => quantity(group, id) + ' × ' + classNames[id]).join(' · ')
}

function summary(s: LoadSuggestion) {
  return [
    s.load.total ? 'Einladen · ' + composition(s.load) : 'Keine weiteren Trupps einladen',
    s.aboard.total ? 'An Bord · ' + composition(s.aboard) : '',
    s.present.total ? 'Im Zielorbit · ' + composition(s.present) : '',
    'Reserve auf ' + worlds[s.from].name + ' · ' + (composition(s.reserve) || 'keine'),
    'Truppen ' + s.attackPoints + ':' + s.defensePoints + ' Pkt.' + (s.fort ? ' · Bunker ' + s.fort.hp + ' LP' : ''),
    'Auto-Auswertung · ' + s.survivors + (s.survivors === 1 ? ' Trupp überlebt' : ' Trupps überleben'),
    s.enemyIncoming ? 'Feind im Anflug. Vor der Landung erneut prüfen.'
      : s.incoming.length ? 'Weitere Anflüge sind nicht eingerechnet.' : 'Bis zur Landung kann sich die Lage ändern.',
  ].filter(Boolean).join('\n')
}

export function loadPanel(issue: (command: ConfirmLoad) => void) {
  const panel = byId('load-advice'), title = byId('load-title'), text = byId('load-summary')
  const button = byId<HTMLButtonElement>('accept-load')
  const preview = previewLoad()
  let previous: ReturnType<typeof preview> | undefined
  let review = false
  return (state: GameState, before?: GameState) => {
    const plan = state.plan
    if (!plan?.to) {
      panel.hidden = true
      button.onclick = null
      previous = undefined
      return
    }
    const suggestion = preview(state, plan.from, plan.to)
    const sameRoute = plan.from === before?.plan?.from && plan.to === before.plan.to
    if (sameRoute && previous === suggestion && plan === before.plan) return
    if (!sameRoute || previous !== suggestion) review = sameRoute && !!previous
    previous = suggestion
    button.onclick = null
    button.hidden = suggestion.kind !== 'suggestion'
    panel.hidden = suggestion.kind === 'unavailable' || suggestion.kind === 'unknown'
    if (suggestion.kind === 'unknown' || suggestion.kind === 'unavailable') return
    if (suggestion.kind !== 'suggestion') {
      title.textContent = 'Landung'
      text.textContent = reasons[suggestion.kind]
      return
    }
    const chosen = planLoad(plan)
    const matches = land.every(id => quantity(chosen, id) === quantity(suggestion.load, id))
    text.textContent = summary(suggestion)
    button.disabled = matches
    function label() {
      title.textContent = review ? 'Lage geändert · neue Prognose' : 'Kleinste siegreiche Ladung'
      button.textContent = matches ? 'Bereits gewählt' : review ? 'Neue Lage prüfen' : 'Vorschlag übernehmen'
    }
    label()
    button.onclick = () => {
      if (review) {
        review = false
        label()
      } else issue({ type: 'confirmLoad', plan, suggestion })
    }
  }
}
