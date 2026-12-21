import branding from '../data/branding.json' with { type: 'json' }
import { dayOf } from '../sim/clock'
import type { BuildInfo, GameState } from '../sim/state'
import { deserialize, maxBytes, serialize, tooLarge, withinLimit, type LoadResult } from './format'

export async function readSave(file: File, build: BuildInfo): Promise<LoadResult> {
  if (file.size > maxBytes) return { ok: false, reason: tooLarge }
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
  } catch {
    return { ok: false, reason: 'Die Datei konnte nicht als UTF-8 gelesen werden.' }
  }
  return deserialize(text, build)
}

export function downloadSave(state: GameState): string {
  const text = serialize(state)
  if (!withinLimit(text)) throw new RangeError(tooLarge)
  const blob = new Blob([text], { type: 'application/json' })
  const name = branding.fileStem + '-tag-' + dayOf(state.ticks) + '-' + Date.now() + '.json'
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  try {
    link.download = name
    link.setAttribute('href', url)
    document.body.append(link)
    link.click()
    return name
  } finally {
    link.remove()
    // Leave time for mobile browsers to hand the Blob to their download manager.
    window.setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
}
