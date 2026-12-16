import { phenomena, firstStorm, galeSites, phaseLength, pressureSites, warningLead, type Phenomenon } from '../data/anomalies'
import type { PlanetId } from '../data/atlas'
import type { GameState } from './state'

export interface Weather {
  readonly kind: Phenomenon
  readonly planet: PlanetId
  readonly start: number
  readonly end: number
}
export interface Signal {
  readonly tick: number
  readonly planet: PlanetId
  readonly text: string
}
export function signal(s: GameState, planet: PlanetId, text: string): GameState {
  const e = s.expedition
  if (!e?.storms) return s
  const signals = [...e.signals.slice(-63), { tick: s.ticks, planet, text }]
  return { ...s, expedition: { ...e, signals } }
}

// Pure calendar. No random state, timers, or editable event duration in the save.
function phase(n: number): Weather {
  const cycle = Math.floor(n / 4)
  const gale = n % 4 < 2
  const drift = n % 2 !== 0
  const base = gale ? galeSites[cycle % galeSites.length]! : pressureSites[cycle % pressureSites.length]!
  const start = firstStorm + n * phaseLength
  return { kind: drift ? 'drift' : gale ? 'gale' : 'pressure',
    planet: drift && base === 'moros' ? 'silex' : base, start, end: start + phaseLength }
}

export function weather(s: GameState, tick = s.ticks): Weather | null {
  if (!s.expedition?.storms || tick < firstStorm) return null
  return phase(Math.floor((tick - firstStorm) / phaseLength))
}

export function forecast(s: GameState): Weather | null {
  if (!s.expedition?.storms || s.ticks < firstStorm - warningLead) return null
  const event = phase(Math.floor((s.ticks + warningLead - firstStorm) / phaseLength))
  return event.start > s.ticks ? event : null
}

export function calendarBoundary(s: GameState, previousTick: number): GameState {
  if (!s.expedition?.storms || previousTick === s.ticks) return s
  const active = weather(s)
  const next = forecast(s)
  if (active && active.start === s.ticks) {
    return signal(s, active.planet, phenomena[active.kind].name + ' · 20 Ticks')
  }
  if (!next || next.start - warningLead !== s.ticks) return s
  const alerted = signal(s, next.planet, phenomena[next.kind].name + ' in 10 Ticks')
  if (next.kind === 'drift') return alerted
  return { ...alerted, paused: true, expedition: { ...alerted.expedition!, warning: next.start } }
}
