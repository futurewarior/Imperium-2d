import type { GameState } from '../sim/state'
import { deserialize, maxBytes, serialize } from './format'

export interface StoragePort {
  read(): string | null
  write(serialized: string): void
}

// Pages shares localStorage across paths. Isolate this older build from the live campaign.
const versionedPage = typeof location !== 'undefined' && location.protocol !== 'file:'
  && location.pathname.split('/').includes('v2.0.1')
export const saveKey = versionedPage ? 'imperium-2d:autosave:v2.0.1' : 'imperium-2d:autosave'
const local: StoragePort = {
  read: () => window.localStorage.getItem(saveKey),
  write: value => window.localStorage.setItem(saveKey, value),
}

export type SaveStatus = 'saved' | 'unavailable' | 'invalid' | 'conflict'

export function autosave(fresh: GameState, port: StoragePort = local) {
  let last: string | null | undefined
  let status: SaveStatus = 'unavailable'

  function start(): GameState {
    try {
      last = port.read()
    } catch {
      return fresh
    }
    if (last === null) {
      write(fresh)
      return fresh
    }
    const result = deserialize(last, fresh.build)
    if (!result.ok) {
      status = 'invalid'
      return fresh
    }
    status = 'saved'
    return result.state
  }

  // Never silently replace an unreadable save or another tab's newer progress.
  function unchanged(): boolean {
    if (last === undefined || status === 'invalid' || status === 'conflict') return false
    try {
      if (port.read() === last) return true
      status = 'conflict'
    } catch {
      status = 'unavailable'
    }
    return false
  }

  function write(state: GameState, confirmedReplacement = false): SaveStatus {
    if (!confirmedReplacement && !unchanged()) return status
    const text = serialize(state)
    if (text.length > maxBytes) {
      status = 'unavailable'
      return status
    }
    try {
      port.write(text)
      last = text
      status = 'saved'
    } catch {
      status = 'unavailable'
    }
    return status
  }

  function check(): SaveStatus {
    unchanged()
    return status
  }

  const initial = start()
  return { initial, restored: initial !== fresh, get status() { return status }, write, check }
}
