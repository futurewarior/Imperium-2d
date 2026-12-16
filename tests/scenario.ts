import { dispatch, type Command } from '../src/sim/commands'
import { classicState as initialState, type GameState } from '../src/sim/state'

export function act(state: GameState, ...actions: Command[]) {
  return actions.reduce((before, action) => {
    const next = dispatch(before, action)
    if (!next.ok) throw new Error(action.type + ' · ' + next.reason)
    return next.state
  }, state)
}

export const play = { type: 'pause', paused: false } as const
export const stop = { type: 'pause', paused: true } as const
export const wait = (ms: number) => ({ type: 'advance', elapsedMs: ms } as const)

// A real campaign, replayed through the dispatcher. No hand-edited units or currency.
export function trainingState() {
  const start = initialState({ version: '2.0.0', commit: 'fixture' })
  const defend = act(start,
    { type: 'order', id: 1, planet: 'asterion', product: 'shipyard' }, play, wait(8000),
    { type: 'order', id: 2, planet: 'asterion', product: 'cruiser' }, wait(92000),
    { type: 'resolveBattle', id: 1 }, { type: 'closeBattle', id: 1 })
  return act(defend,
    { type: 'order', id: 3, planet: 'asterion', product: 'garrison' },
    { type: 'order', id: 4, planet: 'asterion', product: 'battleship' }, play, wait(200000), stop,
    { type: 'order', id: 5, planet: 'asterion', product: 'troop' },
    { type: 'order', id: 6, planet: 'asterion', product: 'elite' },
    { type: 'order', id: 7, planet: 'asterion', product: 'walker' },
    { type: 'order', id: 8, planet: 'asterion', product: 'elite' }, play, wait(30000), stop)
}

// Reach Moros at the moment of first contact. The four passengers remain in orbit.
export function morosContact() {
  const first = act(trainingState(), { type: 'beginMove' }, { type: 'previewMove', to: 'silex' },
    { type: 'setLoad', unit: 'troop', count: 1 }, { type: 'setLoad', unit: 'elite', count: 2 },
    { type: 'setLoad', unit: 'walker', count: 1 }, { type: 'sendFleet' }, play, wait(7000), stop)
  return act(first, { type: 'select', id: 'silex' }, { type: 'beginMove' }, { type: 'previewMove', to: 'moros' },
    { type: 'sendFleet' }, play, wait(10000))
}

// Land on Helion with the Karth convoy and let both capital buildings finish.
export function helionEconomy() {
  const start = initialState({ version: '2.2.0', commit: 'fixture' })
  return act(start,
    { type: 'order', id: 1, planet: 'asterion', product: 'shipyard' },
    { type: 'order', id: 2, planet: 'asterion', product: 'garrison' },
    { type: 'select', id: 'karth' }, { type: 'beginMove' }, { type: 'previewMove', to: 'helion' },
    { type: 'setCargo', count: 1 }, { type: 'sendFleet' }, play, wait(7000), stop,
    { type: 'select', id: 'helion' }, { type: 'land', planet: 'helion' },
    { type: 'resolveBattle', id: 1 }, { type: 'closeBattle', id: 1 }, play, wait(33000), stop)
}

// Both Chaos formations reached Helion via a regular landing. The capital is one jump away.
export function chaosAtHelion() {
  const start = initialState({ version: '2.3.0', commit: 'fixture' }, 'chaos')
  const ready = act(start,
    { type: 'charter', planet: 'varkos', choice: 'industry', id: 1 },
    { type: 'order', planet: 'varkos', product: 'shipyard', id: 2 },
    { type: 'order', planet: 'varkos', product: 'elite', id: 3 }, play, wait(40000), stop,
    { type: 'order', planet: 'varkos', product: 'cruiser', id: 4 }, play, wait(10000), stop)
  return act(ready, { type: 'beginMove' }, { type: 'previewMove', to: 'helion' },
    { type: 'setCargo', count: 2 }, { type: 'sendFleet' }, play, wait(12000), stop,
    { type: 'select', id: 'helion' }, { type: 'land', planet: 'helion' },
    { type: 'resolveBattle', id: 1 }, { type: 'closeBattle', id: 1 })
}

// A legal advance from the clan homeworld. The player still has a doctrine to choose on Nivis.
export function clansAtNivis() {
  const start = initialState({ version: '2.4.0', commit: 'fixture' }, 'pack-klans')
  const ready = act(start,
    { type: 'charter', planet: 'varkos', choice: 'industry', id: 1 },
    { type: 'order', planet: 'varkos', product: 'shipyard', id: 2 },
    { type: 'order', planet: 'varkos', product: 'elite', id: 3 }, play, wait(30000), stop,
    { type: 'order', planet: 'varkos', product: 'cruiser', id: 4 }, play, wait(10000), stop)
  return act(ready, { type: 'beginMove' }, { type: 'previewMove', to: 'nivis' },
    { type: 'setCargo', count: 2 }, { type: 'sendFleet' }, play, wait(8000), stop,
    { type: 'select', id: 'nivis' }, { type: 'land', planet: 'nivis' },
    { type: 'resolveBattle', id: 1 }, { type: 'closeBattle', id: 1 })
}
