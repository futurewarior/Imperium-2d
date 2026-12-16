import type { PlanetId } from '../src/data/sector'
import type { ProductId } from '../src/data/production'
import { initialState, type GameState } from '../src/sim/state'
import { act, play, stop, wait } from './scenario'

// Reproduce the acceptance saves using only public commands.
const fresh = () => initialState({ version: '2.7.0', commit: 'lokal' })
function convoy(state: GameState, from: PlanetId, to: PlanetId, load: number, ticks: number) {
  return act(state, { type: 'select', id: from }, { type: 'beginMove' }, { type: 'previewMove', to },
    { type: 'setCargo', count: load }, { type: 'sendFleet' }, play, wait(ticks * 1000))
}
export function earlyRush() {
  const transit = convoy(fresh(), 'karth', 'lyra', 1, 10)
  return convoy(transit, 'lyra', 'varkos', 0, 7)
}

function order(planet: PlanetId, product: ProductId, id: number) {
  return { type: 'order', planet, product, id } as const
}
export function siegeVarkos() {
  const sector = act(fresh(),
    { type: 'charter', planet: 'asterion', choice: 'tithe', id: 1 },
    { type: 'charter', planet: 'karth', choice: 'tithe', id: 2 },
    order('asterion', 'garrison', 3), order('karth', 'ship', 4), play,
    wait(10000), order('karth', 'ship', 5), wait(10000), order('asterion', 'troop', 6),
    wait(20000), order('karth', 'ship', 7), wait(10000), order('asterion', 'troop', 8), wait(4000))
  const depot = convoy(sector, 'asterion', 'karth', 3, 6)
  const fleet = act(depot, wait(10000), order('karth', 'ship', 9), wait(6000))
  const front = convoy(fleet, 'karth', 'lyra', 4, 10)
  return convoy(front, 'lyra', 'varkos', 0, 7)
}
export function approachAsterion() {
  const sector = act(fresh(), { type: 'charter', planet: 'asterion', choice: 'industry', id: 1 },
    order('karth', 'ship', 2), play, wait(120000), stop)
  return convoy(sector, 'karth', 'asterion', 1, 6)
}
export function defendAsterion() {
  return act(approachAsterion(), wait(20000))
}
export const scenes = {
  'Early-Rush': earlyRush,
  'Belagerung-von-Varkos': siegeVarkos,
  'Verteidigung-von-Asterion': defendAsterion,
}
