import { recover, settleFields, type Recover } from './salvage'
import { simTime, track } from './objectives'
import { isFort } from '../data/defenses'
import { defensesForStart } from './defenses'
import { DEBIT_COST } from '../data/economy'
import { invasionTick } from '../data/charters'
import { capitalOf, playerOf, rivalOf } from '../data/addons/registry'
import { productFor, type ProductId } from '../data/production'
import { planetIds, type PlanetId } from '../data/sector'
import { advance } from './advance'
import { outcome } from './campaign'
import type { AiAction } from './ai'
import { handleBattle, type BattleCommand } from './combat'
import { land } from '../data/classes'
import { contains, quantity } from './formations'
import { loadAdvice, type ConfirmLoad } from './loadAdvice'
import { planFleet, planLoad, handleMovement, type MovementCommand } from './movement'
import { orderBlocker } from './production'
import { supportRoutes, type SupportPreview } from './support'
import type { GameState, Speed } from './state'

import { quote, enact, type CharterCommand } from './charters'
export { dailyIncome } from './charters'

export type Command =
  | Recover
  | CharterCommand
  | BattleCommand
  | MovementCommand
  | SupportPreview
  | { type: 'acknowledge', start: number }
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

export interface JournalEntry {
  readonly at: number
  readonly command: Exclude<Command, { type: 'advance' | 'speed' | 'pause' }>
}

// Record successful player actions in simulation milliseconds. Time controls
// do not change game rules. The deterministic AI is re-run during import.
export function dispatch(state: GameState, command: Command): Result {
  const result = runPlayerCommand(state, command)
  if (!result.ok || !result.state.expedition || command.type === 'advance'
    || command.type === 'pause' || command.type === 'speed') return result
  const e = result.state.expedition
  const journal = [...e.journal, { at: simTime(state), command }]
  return { ok: true, state: { ...result.state, expedition: { ...e, journal } } }
}

// The preview is ephemeral. Only the same setLoad orders as a manual choice enter the journal.
export function confirmLoad(state: GameState, { plan, suggestion }: ConfirmLoad): Result {
  const stale = 'Lage geändert. Bitte den Vorschlag erneut prüfen.'
  if (state.plan !== plan || !plan.to || state.selected !== plan.from) return reject(state, stale)
  const current = loadAdvice(state, plan.from, plan.to)
  if (current.kind !== 'suggestion' || !contains(current.fleet, planFleet(plan))
    || JSON.stringify(current) !== JSON.stringify(suggestion)) return reject(state, stale)
  const selected = planLoad(plan)
  let next = state
  for (const unit of land) {
    const count = quantity(current.load, unit)
    if (count === quantity(selected, unit)) continue
    const result = dispatch(next, { type: 'setLoad', unit, count })
    if (!result.ok) return reject(state, result.reason)
    next = result.state
  }
  return next === state ? reject(state, 'Diese Ladung ist bereits gewählt.') : { ok: true, state: next }
}

export function runPlayerCommand(state: GameState, command: Command): Result {
  const result = applyCommand(state, { ai: false, command })
  if (!result.ok) return result
  const next = track(result.state)
  return next.expedition?.warning && outcome(next)
    ? { ok: true, state: { ...next, expedition: { ...next.expedition, warning: null } } }
    : { ok: true, state: next }
}

// Actor context is private: a player command cannot impersonate the AI.
type Request = { ai: false, command: Command } | { ai: true, command: AiAction }

function submitAi(state: GameState, command: AiAction): Result {
  if (state.aiRules === 2 && state.ticks < invasionTick && (
    command.type === 'sendFleet' && command.plan.to === capitalOf(state)
    || command.type === 'land' && command.planet === capitalOf(state))) {
    return reject(state, 'Die Hauptwelt ist noch kein zulässiges Angriffsziel.')
  }
  return applyCommand(state, { ai: true, command })
}

export function allowedInBattle(command: Command) {
  return command.type === 'advance' || command.type === 'resolveBattle'
    || command.type === 'retreat' || command.type === 'playRound' || command.type === 'playSiege' || command.type === 'closeBattle'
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
    case 'recover':
      return recover(state, command.id, side)
    case 'advance':
      return advance(state, command.elapsedMs, submitAi)
    case 'land':
    case 'retreat':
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
        const result = runPlayerCommand(next, step)
        if (!result.ok) return reject(state, result.reason)
        next = result.state
      }
      return { ok: true, state: next }
    }
    case 'beginMove':
    case 'previewMove':
    case 'setShips':
    case 'setCargo':
    case 'setLoad':
    case 'changeDestination':
    case 'cancelMove':
    case 'sendFleet':
      {
        const moved = handleMovement(state, command, ai ? command.plan : undefined)
        return moved.ok && command.type === 'sendFleet' ? { ok: true, state: settleFields(moved.state) } : moved
      }
    case 'select':
      if (state.plan) return reject(state, 'Zuerst die Verlegung bestätigen oder abbrechen.')
      if (!planetIds.includes(command.id)) return reject(state, 'Unbekannter Planet.')
      return { ok: true, state: { ...state, selected: command.id } }
    case 'acknowledge':
      if (!state.expedition?.warning || state.expedition.warning !== command.start) return reject(state, 'Warnung abgelaufen.')
      return { ok: true, state: { ...state, paused: true, expedition: { ...state.expedition, warning: null } } }
    case 'pause':
      if (!command.paused && state.expedition?.warning) return reject(state, 'Bitte zuerst die Sturmwarnung bestätigen.')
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
        const snapshot = state.expedition ? { booked: { at: state.ticks, ticks: quote(state, side, product, planet) } } : {}
        const queue = [...site.queue, { id, product, elapsedTicks: 0, ...snapshot }]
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
