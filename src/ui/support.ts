import { playerOf } from '../data/addons/registry'
import { factions, neighbours, worlds, type PlanetId } from '../data/sector'
import { portrait } from '../render/chart'
import { previewLoad } from '../sim/loadAdvice'
import { outcome } from '../sim/campaign'
import { travelSeconds } from '../sim/clock'
import { landingBlocker, type BattleCommand } from '../sim/combat'
import type { GameState } from '../sim/state'
import { holdsOrbit, landingBalance, reinforcement, supportRoutes, type SupportPreview } from '../sim/support'
import { byId } from './dom'
import { factionTag, ships, troops } from './forces'
import { icon } from './icons'
import { landingAdvice, landingForecast, landingPreview, landingSites, shortage } from './tactics'
import { flightStatus, travelTime } from './travel'

function showBalance(state: GameState, id: PlanetId) {
  const { aboard, defenders, missing, points, bunker } = landingBalance(state, id)
  const orbit = byId('support-orbit')
  const ground = byId('support-ground')
  const own = document.createElement('strong')
  const enemy = document.createElement('strong')
  own.textContent = String(aboard)
  enemy.textContent = String(defenders)
  orbit.replaceChildren(factionTag(playerOf(state)), own, 'an Bord')
  ground.replaceChildren(factionTag(state.owners[id]), enemy, 'am Boden')
  const line = byId('support-balance')
  const verdict = missing ? points ? '+' + missing + ' Infanterie nötig' : shortage(missing) + ' zum Vorteil'
    : defenders ? 'Vorteil bei der Landung' : 'Boden unverteidigt'
  const text = bunker ? 'Bunker ' + bunker + ' LP · ' + verdict : points ? points + ' Pkt. · ' + verdict : verdict
  line.classList.toggle('risk', missing > 0)
  if (line.textContent !== text) line.replaceChildren(icon(missing ? 'warning' : 'check'), text)
  const result = byId('support-result')
  const preview = landingPreview(state, id)
  result.hidden = !preview
  if (preview) {
    const force = document.createElement('span')
    const resultText = bunker && !preview.survivors ? 'Angriff abgewehrt'
      : preview.survivors + (preview.survivors === 1 ? ' Trupp' : ' Trupps')
    force.append(factionTag(preview.winner), '· ' + resultText)
    result.replaceChildren('Bei Landung jetzt', force)
  } else result.replaceChildren()
}

function showIncoming(state: GameState, id: PlanetId) {
  const prediction = landingForecast(state, id)
  const { flights, kind, remainingMs } = prediction
  byId('support-incoming').hidden = !flights.length
  const forecast = byId('support-forecast')
  const time = travelSeconds(remainingMs, state.speed) + ' s'
  forecast.dataset.kind = kind
  if (kind === 'contact') forecast.replaceChildren(icon('warning'), 'Feindkontakt in ' + time + ' · Orbit zuerst klären')
  else if (kind === 'unchanged') forecast.replaceChildren()
  else {
    const when = kind === 'advantage' ? 'Nach ' + time : 'Nach Ankunft'
    forecast.replaceChildren(icon(kind === 'advantage' ? 'timer' : 'warning'), when + ' · ' + landingAdvice(prediction.balance))
  }
  byId('support-flights').replaceChildren(...flights.map(flight => {
    const row = document.createElement('div')
    const from = document.createElement('strong')
    from.append(icon(flight.faction), worlds[flight.from].name)
    const eta = document.createElement('b')
    const { seconds, progress } = flightStatus(state, flight)
    eta.textContent = seconds + ' s'
    const cargo = document.createElement('span')
    cargo.textContent = ships(flight.ships) + ' · ' + troops(flight.troops)
    row.className = flight.faction
    row.setAttribute('aria-label', factions[flight.faction].short)
    const track = document.createElement('div')
    track.className = 'flight-track'
    track.setAttribute('aria-hidden', 'true')
    track.style.setProperty('--travelled', (100 * progress / flight.durationMs) + '%')
    track.append(icon('ship'))
    row.append(from, eta, cargo, track)
    return row
  }))
}

function sourceButton(state: GameState, from: PlanetId, to: PlanetId, issue: (command: SupportPreview) => void) {
  const button = document.createElement('button')
  button.type = 'button'
  button.dataset.source = from
  const planet = document.createElement('canvas')
  planet.width = 120
  planet.height = 80
  planet.setAttribute('aria-hidden', 'true')
  portrait(planet, from, true)
  const title = document.createElement('strong')
  title.append(icon(playerOf(state)), worlds[from].name)
  const eta = document.createElement('b')
  const force = document.createElement('small')
  const projection = document.createElement('small')
  projection.className = 'projection'
  const action = document.createElement('span')
  action.append('Route prüfen', icon('right'))
  button.append(planet, title, eta, force, projection, action)
  button.onclick = () => issue({ type: 'previewSupport', from, to })
  return { button, eta, force, projection, preview: previewLoad() }
}

export function supportPanel(issue: (command: SupportPreview) => void, pause: () => void,
  battle: (command: BattleCommand) => void, locate: (id: PlanetId) => void) {
  const dialog = byId<HTMLDialogElement>('support')
  const clock = byId('support-pause')
  const options = byId('support-options')
  const actions = byId('support-actions')
  let current: GameState | undefined
  const rows = new Map<PlanetId, ReturnType<typeof sourceButton>>()
  const previousOrbit = byId('support-previous')
  const nextOrbit = byId('support-next')
  const position = byId('support-position')
  clock.onclick = pause
  byId('support-return').onclick = () => dialog.close()
  byId('support-close').onclick = () => dialog.close()
  byId('support-land').onclick = () => {
    if (dialog.open && current && !actions.hidden) battle({ type: 'land', planet: current.selected })
  }

  function showNavigation(state: GameState) {
    const sites = landingSites(state)
    const index = sites.indexOf(state.selected)
    previousOrbit.hidden = nextOrbit.hidden = position.hidden = sites.length < 2
    if (sites.length < 2) {
      previousOrbit.onclick = nextOrbit.onclick = null
      return
    }
    position.textContent = (index + 1) + ' / ' + sites.length
    previousOrbit.onclick = () => locate(sites[(index + sites.length - 1) % sites.length]!)
    nextOrbit.onclick = () => locate(sites[(index + 1) % sites.length]!)
  }

  // Update existing controls in place so travel ticks cannot steal a tap or keyboard focus.
  function showRoutes(state: GameState, to: PlanetId) {
    const routes = supportRoutes(state, to)
    for (const [from, row] of rows) {
      if (!routes.some(route => route.from === from)) {
        row.button.remove()
        rows.delete(from)
      }
    }
    for (const [index, route] of routes.entries()) {
      const { from, aboard, load } = route
      const row = rows.get(from) ?? sourceButton(state, from, to, issue)
      if (!rows.has(from)) {
        rows.set(from, row)
        options.insertBefore(row.button, options.children[index] ?? null)
      }
      row.eta.textContent = travelTime(from, to, state.speed, state).time
      const amount = aboard + load
      row.force.textContent = route.ships + (route.ships === 1 ? ' Schiff' : ' Schiffe') + ' · '
        + amount + (amount === 1 ? ' Trupp' : ' Trupps') + (aboard ? ' an Bord' : ' einladen')
      const projection = landingBalance(state, to, reinforcement(state, from, load))
      const advice = row.preview(state, from, to)
      const alternative = projection.missing > 0 && advice.kind === 'suggestion'
      const warning = advice.kind === 'contact' ? 'Feind im Anflug' : advice.kind === 'blocked' ? 'Landung gesperrt' : ''
      const risk = !!warning || (projection.missing > 0 && !alternative)
      const text = warning || (alternative ? 'Sieg mit anderer Ladung möglich' : landingAdvice(projection))
      row.projection.classList.toggle('risk', risk)
      row.projection.replaceChildren(icon(risk ? 'warning' : 'check'), text)
    }
    byId('support-hint').textContent = routes.length
      ? '„Route prüfen“ zeigt die Vorauswahl und mögliche Alternativen. Erst „Flotte senden“ startet den Flug.'
      : 'Keine eigene Flotte mit Trupps auf den Nachbarwelten ' + neighbours(to).map(id => worlds[id].name).join(', ') + '.'
  }

  function display(state: GameState, before?: GameState) {
    const { selected, speed, paused } = state
    if (paused !== before?.paused || speed !== before.speed) {
      clock.replaceChildren(icon(paused ? 'play' : 'pause'), (paused ? 'Pausiert' : 'Läuft') + ' · ' + speed + '×')
      clock.setAttribute('aria-label', paused ? 'Partie fortsetzen' : 'Partie pausieren')
    }
    const forcesChanged = !before || (!!state.expedition && state.ticks !== before.ticks) || state.production !== before.production || state.owners !== before.owners
      || state.rosters !== before.rosters || state.defenses !== before.defenses
      || state.cargo !== before.cargo || state.visitingShips !== before.visitingShips || state.chaosVisitors !== before.chaosVisitors
    if (forcesChanged) {
      showNavigation(state)
      showBalance(state, selected)
      actions.hidden = landingBalance(state, selected).missing > 0 || !!landingBlocker(state, selected)
    }
    if (forcesChanged || state.flights !== before.flights || speed !== before.speed) showRoutes(state, selected)
    if (forcesChanged || state.flights !== before?.flights || speed !== before.speed) showIncoming(state, selected)
    const supplied = state.flights.some(f => f.to === selected && f.faction === playerOf(state) && f.troops > 0)
    byId('support-available').hidden = !rows.size && (!actions.hidden || supplied)
  }

  function showWorld(state: GameState) {
    const id = state.selected
    byId('support-world').textContent = worlds[id].name
    portrait(byId('support-art'), id, true)
    // A neighbouring source can serve both worlds. Its order must use the new destination.
    rows.clear()
    options.replaceChildren()
    display(state)
    byId('support-body').scrollTop = 0
  }

  function open(id: PlanetId) {
    if (dialog.open || !current || id !== current.selected) return
    showWorld(current)
    dialog.showModal()
  }

  function refresh(state: GameState, previous?: GameState) {
    const { selected } = state
    const available = !state.battle && !state.plan && !outcome(state) && holdsOrbit(state, selected)
    current = available ? state : undefined
    if (dialog.open) {
      if (!available) dialog.close()
      else if (selected !== previous?.selected) showWorld(state)
      else display(state, previous)
    }
    byId('review-support').onclick = available ? () => open(selected) : null
  }
  return { refresh, open }
}
