import type { Faction } from '../data/sector'

// The HUD and the Canvas share the same 24-unit heraldic silhouettes.
export const emblems: Record<Faction, string> = {
  imperium: 'M12 1 14 6 12 8 10 6ZM0 5 9 7 10 10 3 9ZM24 5 15 7 14 10 21 9ZM3 11 10 12 10 15 6 14ZM21 11 14 12 14 15 18 14ZM12 8 15 12 12 22 9 12Z',
  neutral: 'M12 1 22 6.5 22 17.5 12 23 2 17.5 2 6.5ZM12 4 5 8 5 16 12 20 19 16 19 8ZM12 8 16 12 12 16 8 12Z',
  chaos: 'M12 0 15 8 21 3 18 10 24 12 18 14 21 21 15 16 12 24 9 16 3 21 6 14 0 12 6 10 3 3 9 8ZM12 7 8 12 12 17 16 12Z',
}
