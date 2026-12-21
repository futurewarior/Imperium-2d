import type { GameState } from '../sim/state'
import { deserialize, maxBytes, serialize, tooLarge, withinLimit } from './format'

export interface StoragePort {
  read(): string | null
  write(serialized: string): void
}

// Keep the key stable across builds. Even obtaining window.localStorage may throw.
export const saveKey = 'imperium-2d:autosave'
const local: StoragePort = {
  read: () => window.localStorage.getItem(saveKey),
  write: value => window.localStorage.setItem(saveKey, value),
}

export type SaveStatus = 'saved' | 'unavailable' | 'invalid' | 'conflict'

export interface SaveInfo {
  storage: SaveStatus | 'stored-oversize' | 'blocked' | 'quota'
  sizeWarning: number | 'oversize' | null
  lastSavedTick: number | null
}

const warningBytes = Math.ceil(maxBytes * 0.9)
export function sizeWarning(text: string): SaveInfo['sizeWarning'] {
  if (!withinLimit(text)) return 'oversize'
  if (text.length * 3 < warningBytes) return null
  const size = new TextEncoder().encode(text).byteLength
  return size >= warningBytes ? size : null
}

function failure(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'QuotaExceededError') return 'quota'
    if (error.name === 'SecurityError' || error.name === 'NotAllowedError') return 'blocked'
  }
  return 'unavailable'
}

export function autosave(fresh: GameState, port: StoragePort = local) {
  let last: string | null | undefined
  let needsConfirmation = false
  const info: SaveInfo = { storage: 'unavailable', sizeWarning: null, lastSavedTick: null }

  function status(): SaveStatus {
    if (info.storage === 'conflict') return 'conflict'
    if (info.storage === 'invalid' || info.storage === 'stored-oversize') return 'invalid'
    return info.storage === 'saved' && info.sizeWarning !== 'oversize' ? 'saved' : 'unavailable'
  }

  function start(): GameState {
    try {
      last = port.read()
    } catch (error) {
      info.storage = failure(error)
      return fresh
    }
    if (last === null) {
      write(fresh)
      return fresh
    }
    const result = deserialize(last, fresh.build)
    if (!result.ok) {
      info.storage = result.reason === tooLarge ? 'stored-oversize' : 'invalid'
      needsConfirmation = true
      return fresh
    }
    info.storage = 'saved'
    info.lastSavedTick = result.state.ticks
    info.sizeWarning = sizeWarning(last)
    return result.state
  }

  // Even explicit replacement must not destroy an oversized archive or another tab's progress.
  function unchanged(): boolean {
    if (last === undefined || info.storage === 'conflict' || info.storage === 'stored-oversize') return false
    try {
      if (port.read() === last) return true
      info.storage = 'conflict'
    } catch (error) {
      info.storage = failure(error)
    }
    return false
  }

  function write(state: GameState, confirmedReplacement = false) {
    const text = serialize(state)
    info.sizeWarning = sizeWarning(text)
    if (!unchanged() || info.sizeWarning === 'oversize' || needsConfirmation && !confirmedReplacement) return status()
    try {
      port.write(text)
      last = text
      info.lastSavedTick = state.ticks
      info.storage = 'saved'
      needsConfirmation = false
    } catch (error) {
      info.storage = failure(error)
    }
    return status()
  }

  function check() {
    unchanged()
    return status()
  }

  const initial = start()
  return { initial, restored: initial !== fresh, get status() { return status() }, get info() { return { ...info } }, write, check }
}
