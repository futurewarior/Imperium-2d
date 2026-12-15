import { planetIds, type PlanetId } from '../data/sector'
import { landingBlocker, requiredAttack, type Battle } from '../sim/combat'
import { cargoAt, knownEnemies, plannedTroops, shipsAt } from '../sim/movement'
import type { GameState } from '../sim/state'

export function landingBalance(state: GameState, planet: PlanetId, reinforcements = 0) {
  const aboard = cargoAt(state, planet) + reinforcements
  const defenders = state.production[planet].units.troop
  const missing = Math.max(0, requiredAttack('ground', defenders) - aboard)
  return { aboard, defenders, missing }
}

export function landingAdvice({ aboard, defenders, missing }: ReturnType<typeof landingBalance>) {
  if (!aboard) return 'Ohne Bodentrupps keine Landung'
  if (!defenders) return 'Boden unverteidigt'
  const ratio = aboard + ':' + defenders + ' · '
  if (!missing) return ratio + 'Vorteil'
  return ratio + missing + (missing === 1 ? ' Trupp fehlt' : ' Trupps fehlen')
}

export function landingSites(state: GameState) {
  return planetIds.filter(id => landingBlocker(state, id) === null)
}

export function favoredSide(battle: Battle) {
  return battle.attack >= requiredAttack(battle.kind, battle.defense) ? battle.attacker : battle.defender
}

// A snapshot of the chosen fleet and the current orbit. Other flights may still change the odds.
export function routeAdvice(state: GameState) {
  const plan = state.plan
  if (!plan?.to) return null
  const { to } = plan
  const enemy = knownEnemies(state, to).ship
  const ships = plan.ships + shipsAt(state, to)
  const orbit = enemy ? 'Orbit ' + ships + ':' + enemy : ''
  const missing = requiredAttack('orbit', enemy) - ships
  if (missing > 0) {
    return { orbit: '', risk: true, text: orbit + ' · ' + missing + (missing === 1 ? ' Schiff fehlt' : ' Schiffe fehlen') }
  }
  if (state.owners[to] === 'imperium') {
    return { orbit, risk: false, text: enemy ? 'Orbit zurückerobern' : 'Nachschub landet automatisch' }
  }
  const landing = landingBalance(state, to, plannedTroops(state))
  if (!landing.aboard) {
    return { orbit, risk: true, text: enemy ? 'Keine Landung möglich' : landingAdvice(landing) }
  }
  if (landing.defenders) {
    return { orbit, risk: landing.missing > 0, text: 'Boden ' + landingAdvice(landing) }
  }
  return { orbit, risk: false, text: enemy ? 'Danach Landung starten' : 'Nach Ankunft Landung starten' }
}
