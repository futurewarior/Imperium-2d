import { DAILY_INCOME, DEBIT_COST } from '../data/economy'
import { products, type ProductId } from '../data/production'
import { planetIds, type PlanetId } from '../data/sector'
import { dayOf, TICK_MS } from './clock'
import { advanceFlights, handleMovement, type MovementCommand } from './movement'
import { advanceProduction, orderBlocker } from './production'
import type { GameState, Speed } from './state'

export type Command =
  | MovementCommand
  | { type: 'advance', elapsedMs: number }
  | { type: 'select', id: PlanetId }
  | { type: 'pause', paused: boolean }
  | { type: 'speed', speed: Speed }
  | { type: 'debit', id: number }
  | { type: 'order', id: number, planet: PlanetId, product: ProductId }

export type Result =
  | { ok: true, state: GameState }
  | { ok: false, state: GameState, reason: string }

function reject(state: GameState, reason: string): Result {
  return { ok: false, state, reason }
}

function advance(state: GameState, elapsedMs: number): Result {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0) {
    return reject(state, 'Die Zeitspanne muss in ganzen, nicht negativen Millisekunden angegeben werden.')
  }
  if (state.paused || elapsedMs === 0) return { ok: true, state }

  // The remainder is already in simulation time, independent of the current speed.
  const simulatedMs = elapsedMs * state.speed
  const totalMs = state.remainderMs + simulatedMs
  const ticks = state.ticks + Math.floor(totalMs / TICK_MS)
  if (!Number.isSafeInteger(totalMs) || !Number.isSafeInteger(ticks)) {
    return reject(state, 'Die Zeitspanne überschreitet den sicheren Zahlenbereich.')
  }

  // Every crossed day boundary pays exactly once, including delayed frames.
  const income = (dayOf(ticks) - dayOf(state.ticks)) * DAILY_INCOME
  const requisition = state.requisition + income
  if (!Number.isSafeInteger(requisition)) {
    return reject(state, 'Der Requisitionsbestand würde den sicheren Zahlenbereich überschreiten.')
  }
  const production = advanceProduction(state.production, ticks - state.ticks)
  const next = { ...state, ticks, remainderMs: totalMs % TICK_MS, requisition, production }
  return { ok: true, state: advanceFlights(next, simulatedMs) }
}

export function debitBlocker(state: GameState): string | null {
  return state.requisition < DEBIT_COST
    ? 'Es fehlen ' + (DEBIT_COST - state.requisition) + ' Requisition.'
    : null
}

export function dispatch(state: GameState, command: Command): Result {
  if (!command || typeof command !== 'object') return reject(state, 'Ungültiger Befehl.')
  switch (command.type) {
    case 'advance':
      return advance(state, command.elapsedMs)
    case 'beginMove':
    case 'previewMove':
    case 'changeDestination':
    case 'cancelMove':
    case 'sendFleet':
      return handleMovement(state, command)
    case 'select':
      if (state.plan) return reject(state, 'Zuerst die Verlegung bestätigen oder abbrechen.')
      if (!planetIds.includes(command.id)) return reject(state, 'Unbekannter Planet.')
      return { ok: true, state: { ...state, selected: command.id } }
    case 'pause':
      if (typeof command.paused !== 'boolean') return reject(state, 'Ungültiger Pausenstatus.')
      return { ok: true, state: { ...state, paused: command.paused } }
    case 'speed':
      if (command.speed !== 1 && command.speed !== 2) {
        return reject(state, 'Nur die Geschwindigkeiten 1× und 2× sind verfügbar.')
      }
      return { ok: true, state: { ...state, speed: command.speed } }
    case 'order':
    case 'debit': {
      if (!Number.isSafeInteger(command.id) || command.id <= 0) {
        return reject(state, 'Die Buchungsnummer muss eine positive ganze Zahl sein.')
      }
      if (command.id <= state.lastDebitId) {
        return reject(state, 'Diese Buchungsnummer ist bereits verwendet oder veraltet.')
      }
      if (command.type === 'order') {
        const { planet, product, id } = command
        const reason = orderBlocker(state, planet, product)
        if (reason) return reject(state, reason)
        const site = state.production[planet]
        const queue = [...site.queue, { id, product, elapsedTicks: 0 }]
        return {
          ok: true,
          state: {
            ...state, lastDebitId: id, requisition: state.requisition - products[product].cost,
            production: { ...state.production, [planet]: { ...site, queue } },
          },
        }
      }
      const reason = debitBlocker(state)
      if (reason) return reject(state, reason)
      return {
        ok: true,
        state: { ...state, lastDebitId: command.id, requisition: state.requisition - DEBIT_COST },
      }
    }
    default:
      return reject(state, 'Unbekannter Befehl.')
  }
}
