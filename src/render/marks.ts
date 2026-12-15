import { byArmy, packs } from '../data/addons/registry'
import type { Choice } from '../data/charters'

// The HUD and the Canvas share the same 24-unit heraldic silhouettes.
export const emblems = {
  ...byArmy(id => packs[id].emblem),
  neutral: 'M12 1 22 6.5 22 17.5 12 23 2 17.5 2 6.5ZM12 4 5 8 5 16 12 20 19 16 19 8ZM12 8 16 12 12 16 8 12Z',
}

export const seals: Record<Choice, string> = {
  tithe: 'M10 2H14V10H22V14H14V22H10V14H2V10H10Z',
  industry: 'M10 1H14L15 4L17 5L20 4L22 8L20 10V14L22 16L20 20L17 19L15 20L14 23H10L9 20L7 19L4 20L2 16L4 14V10L2 8L4 4L7 5L9 4ZM8 12A4 4 0 1 0 16 12A4 4 0 1 0 8 12Z',
}
