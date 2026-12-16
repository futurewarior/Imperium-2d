import { isFort } from '../data/defenses'
import { defensesForStart } from './defenses'
import { DEBIT_COST } from '../data/economy'
import { playerOf, rivalOf } from '../data/addons/registry'
import { productFor, type ProductId } from '../data/production'
import { planetIds, type PlanetId } from '../data/sector'
import { advance } from './advance'
import { outcome } from './campaign'
import type { AiAction } from './ai'
import { handleBattle, type BattleCommand } from './combat'
import { handleMovement, type MovementCommand } from './movement'
import { orderBlocker } from './production'
import { supportRoutes, type SupportPreview } from './support'
import type { GameState, Speed } from './state'

import { enact, type CharterCommand } from './charters'
export { dailyIncome } from './charters'

export type Command =
  | CharterCommand
  | BattleCommand
  | MovementCommand
  | SupportPreview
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

export function debitBlocker(state: GameState): string | null {
  if (outcome(state)) return 'Die Kampagne ist beendet.'
  return state.requisition < DEBIT_COST
    ? 'Es fehlen ' + (DEBIT_COST - state.requisition) + ' Requisition.'
    : null
}

export function dispatch(state: GameState, command: Command): Result {
  return applyCommand(state, { ai: false, command })
}

// Actor context is private: a player command cannot impersonate the AI.
type Request = { ai: false, command: Command } | { ai: true, command: AiAction }

function submitAi(state: GameState, command: AiAction): Result {
  return applyCommand(state, { ai: true, command })
}

export function allowedInBattle(command: Command) {
  return command.type === 'advance' || command.type === 'resolveBattle'
    || command.type === 'playRound' || command.type === 'playSiege' || command.type === 'closeBattle'
}

function applyCommand(state: GameState, { command, ai }: Request): Result {
  const side = ai ? rivalOf(state) : playerOf(state)
  if (!command || typeof command !== 'object') return reject(state, 'Ungültiger Befehl.')
  if (outcome(state) && !state.battle) {
    if (command.type === 'advance') return { ok: true, state }
    if (command.type !== 'select') return reject(state, 'Die Kampagne ist beendet.')
  }
  if (state.battle && !allowedInBattle(command)) {
    return reject(state, 'Zuerst das laufende Gefecht abschließen.')
  }
  switch (command.type) {
    case 'advance':
      return advance(state, command.elapsedMs, submitAi)
    case 'land':
    case 'playSiege':
    case 'playRound':
    case 'resolveBattle':
    case 'closeBattle':
      return handleBattle(state, command, side)
    case 'previewSupport': {
      if (state.selected !== command.to || state.plan) return reject(state, 'Die Auswahl hat sich geändert.')
      const option = supportRoutes(state, command.to).find(route => route.from === command.from)
      if (!option) return reject(state, 'Keine direkte Verstärkung von dort verfügbar.')
      // Reuse the normal command checks. Publish only the complete preview, never a partial selection.
      const steps: Command[] = [
        { type: 'select', id: option.from }, { type: 'beginMove' },
        { type: 'previewMove', to: command.to }, { type: 'setCargo', count: option.load },
      ]
      let next = state
      for (const step of steps) {
        const result = dispatch(next, step)
        if (!result.ok) return reject(state, result.reason)
        next = result.state
      }
      return { ok: true, state: next }
    }
    case 'beginMove':
    case 'previewMove':
    case 'setCargo':
    case 'setLoad':
    case 'changeDestination':
    case 'cancelMove':
    case 'sendFleet':
      return handleMovement(state, command, ai ? command.plan : undefined)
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
    case 'charter':
    case 'order':
    case 'debit': {
      if (!Number.isSafeInteger(command.id) || command.id <= 0) {
        return reject(state, 'Die Buchungsnummer muss eine positive ganze Zahl sein.')
      }
      if (command.id <= (ai ? state.chaosOrders : state.lastDebitId)) {
        return reject(state, 'Diese Buchungsnummer ist bereits verwendet oder veraltet.')
      }
      if (command.type === 'charter') return enact(state, command)
      if (command.type === 'order') {
        const { planet, product, id } = command
        const reason = orderBlocker(state, planet, product, side)
        if (reason) return reject(state, reason)
        const site = state.production[planet]
        const queue = [...site.queue, { id, product, elapsedTicks: 0 }]
        return {
          ok: true,
          state: {
            ...state, ...(isFort(product) && !state.defenses ? { defenses: defensesForStart(state) } : {}),
            ...(ai ? { chaosOrders: id, ...(state.defenses && {
              defenses: { ...state.defenses, spent: state.defenses.spent + productFor(side, product).cost },
            }) }
              : { lastDebitId: id, requisition: state.requisition - productFor(side, product).cost }),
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
