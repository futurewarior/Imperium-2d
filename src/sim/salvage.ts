import { opposing, packs, playerOf, type Army } from '../data/addons/registry'
import type { PlanetId } from '../data/atlas'
import { TICK_MS } from './clock'
import type { Result } from './commands'
import { hostileFort } from './defenses'
import { signal, weather } from './events'
import { simTime } from './objectives'
import { shipsAt } from './orbit'
import type { GameState } from './state'

export interface Field {
  readonly id: string
  readonly planet: PlanetId
  readonly open: number
  readonly end: number
  readonly claim: { readonly side: Army, readonly due: number } | null
}
export interface Receipt { readonly id: string, readonly side: Army, readonly paid: number }
export interface Recover { type: 'recover', id: string }
export const valueOfWreck = (side: Army) => side === 'pack-klans' ? 9 : 6
export const work = 3 * TICK_MS
export const fieldDuration = 20 * TICK_MS
export function cooldown(s: GameState, side: Army) {
  const prior = s.expedition?.receipts.findLast(r => r.side === side)
  return prior ? Math.max(0, prior.paid + 40 * TICK_MS - simTime(s)) : 0
}
function controls(s: GameState, p: PlanetId, side: Army) {
  return shipsAt(s, p, side) > 0 && !shipsAt(s, p, opposing(s, side)) && !hostileFort(s, p, 'orbit', side)
}
export function recoverBlocker(s: GameState, f: Field, side = playerOf(s)): string | null {
  if (!s.expedition?.storms || s.battle) return 'Bergung gesperrt.'
  if (f.claim || s.expedition.fields.some(b => b.claim?.side === side)) return 'Bergung läuft bereits.'
  if (simTime(s) < f.open) return 'Wrackfeld noch nicht erreichbar.'
  if (simTime(s) + work > f.end) return 'Weniger als 3 Ticks verbleiben.'
  if (!controls(s, f.planet, side)) return 'Orbit mit eigenem Schiff sichern.'
  const wait = cooldown(s, side)
  return wait ? 'Nächste Bergung in ' + Math.ceil(wait / TICK_MS) + ' Ticks.' : null
}
export function recover(s: GameState, id: string, side: Army): Result {
  const e = s.expedition
  const field = e?.fields.find(f => f.id === id)
  if (!e || !field) return { ok: false, state: s, reason: 'Wrackfeld abgelaufen.' }
  const reason = recoverBlocker(s, field, side)
  if (reason) return { ok: false, state: s, reason }
  const claim = { side, due: simTime(s) + work }
  const fields = e.fields.map(f => f === field ? { ...f, claim } : f)
  return { ok: true, state: signal({ ...s, expedition: { ...e, fields } }, field.planet,
    packs[side].identity.short + ' · Bergung begonnen') }
}

function create(s: GameState, planet: PlanetId, id: string, delay: number) {
  const e = s.expedition
  if (!e?.storms || e.fields.some(f => f.planet === planet)) return s
  const open = simTime(s) + delay * TICK_MS
  const fields = [...e.fields, { planet, id, open, end: open + fieldDuration, claim: null }]
  const next = { ...s, expedition: { ...e, fields } }
  return delay ? signal(next, planet, 'Wrackwelle in 5 Ticks · 20 Ticks verfügbar') : next
}

export function wreckAfterBattle(s: GameState) {
  const b = s.battle
  return b?.kind === 'orbit' && b.report && b.report.attackerLosses + b.report.defenderLosses
    ? create(s, b.planet, 'b' + b.id, 5) : s
}
export function nextRecovery(s: GameState) {
  let ms = Infinity
  for (const f of s.expedition?.fields ?? []) {
    const at = simTime(s)
    const boundary = f.open > at ? f.open : f.claim?.due ?? f.end
    ms = Math.min(ms, boundary - at)
  }
  return ms
}

export function settleFields(s: GameState, previousTick = s.ticks): GameState {
  if (!s.expedition?.storms) return s
  const now = simTime(s)
  let next = s
  for (const f of s.expedition.fields) {
    const active = f.claim && controls(s, f.planet, f.claim.side)
    const paid = active && f.claim && now >= f.claim.due
    if (!paid && now < f.end && (!f.claim || active)) continue
    const e = next.expedition!
    const fields = paid || now >= f.end ? e.fields.filter(b => b !== f)
      : e.fields.map(b => b === f ? { ...f, claim: null } : b)
    if (paid && f.claim) {
      const side = f.claim.side, amount = valueOfWreck(side)
      const receipts = [...e.receipts, { side, id: f.id, paid: now }]
      const requisition = next.requisition + (playerOf(s) === side ? amount : 0)
      next = signal({ ...next, requisition, expedition: { ...e, fields, receipts } },
        f.planet, packs[side].identity.short + ' · +' + amount + ' Requisition geborgen')
    } else {
      next = signal({ ...next, expedition: { ...e, fields } }, f.planet,
        now >= f.end ? 'Wrackfeld abgetrieben' : 'Bergung abgebrochen · Orbit verloren')
    }
  }
  const w = weather(next)
  return w?.kind === 'drift' && s.ticks !== previousTick && w.start === s.ticks
    ? create(next, w.planet, 'd' + w.start, 0) : next
}
