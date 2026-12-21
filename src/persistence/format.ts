import branding from '../data/branding.json' with { type: 'json' }
import { replaySave } from './expedition'
import type { BuildInfo, GameState } from '../sim/state'
import { outcome } from '../sim/campaign'
import { simTime } from '../sim/objectives'
import { migrate } from './legacy'
import { format, isSaveFile, record, version, type SaveFile } from './schema'
import { invalidReason } from './validate'

export const maxBytes = 4 * 1024 * 1024
const encoder = new TextEncoder()
// UTF-8 needs at most three bytes per UTF-16 code unit. Avoid allocating on common small saves.
export function withinLimit(text: string) {
  return text.length * 3 <= maxBytes || text.length <= maxBytes && encoder.encode(text).byteLength <= maxBytes
}

export const tooLarge = 'Der Spielstand ist größer als 4 MiB.'
export type LoadResult = { ok: true, state: GameState } | { ok: false, reason: string }

export function serialize(game: GameState): string {
  const { build: _build, ...state } = game
  // At the original import point the old save already identifies its own history.
  // Persist the handover only once the player has actually advanced past it.
  if (state.expedition?.priorAiTiming?.untilMs === simTime(game)) {
    const { priorAiTiming: _timing, ...expedition } = state.expedition
    state.expedition = expedition
  }
  return JSON.stringify({ format, version, state } satisfies SaveFile)
}

// Parse a detached candidate. No current state, storage or UI is touched here.
export function deserialize(text: string, build: BuildInfo): LoadResult {
  const invalid = (reason: string): LoadResult => ({ ok: false, reason })
  if (!withinLimit(text)) return invalid(tooLarge)
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    return invalid('Die Datei enthält kein gültiges JSON.')
  }
  if (!record(value) || value.format !== format) {
    return invalid('Kein Spielstand für „' + branding.name + ': ' + branding.subtitle + '“.')
  }
  if (value.version !== version && value.version !== 1 && value.version !== 2 && value.version !== 3) {
    return invalid('Unbekannte Speicherversion. Erwartet wird Version ' + version + '.')
  }
  if (value.version !== version && record(value.state)
    && (Object.hasOwn(value.state, 'aiRules') || Object.hasOwn(value.state, 'neutralRules'))) {
    return invalid('Diese Speicherversion unterstützt keine Regelkennungen.')
  }
  if (value.version === version && record(value.state) && Object.hasOwn(value.state, 'expedition')) {
    const state = Object.keys(value).length === 3 ? replaySave(value.state, build) : null
    return state ? { ok: true, state } : invalid('Szenario, Befehle oder Ereignisverlauf sind widersprüchlich.')
  }
  const candidate = value.version === version ? value : migrate(value, build)
  if (!isSaveFile(candidate)) return invalid('Der Spielstand enthält fehlende, unbekannte oder ungültige Daten.')
  const state = { ...candidate.state, build }
  const reason = invalidReason(state)
  if (reason) return invalid(reason)
  return { ok: true, state: { ...state, paused: true, plan: outcome(state) ? null : state.plan } }
}
