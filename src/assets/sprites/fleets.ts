import type { Side } from '../../sim/orbit'

interface FleetArt {
  readonly hull: string
  readonly panels: string
  readonly trim: string
  readonly metal: string
  readonly engine: string
}

// Original vector silhouettes. Pivot (0, 0), bow to the right, one unit per CSS pixel.
export const fleets = {
  imperium: {
    hull: 'M17 0 7 -5 1 -5 -7 -11 -12 -11 -10 -5 -13 -4 -13 4 -10 5 -12 11 -7 11 1 5 7 5Z',
    panels: 'M-10 -9 -7 -9 0 -4 -8 -5ZM-10 9 -7 9 0 4 -8 5ZM12 0 4 -3 -10 -3 -8 0 -10 3 4 3Z',
    trim: 'M10 0 0 -1.5 -6 0 0 1.5ZM-11 -4H-9V-1H-11ZM-11 1H-9V4H-11Z',
    metal: '#60381c',
    engine: '#72eeff',
  },
  chaos: {
    hull: 'M17 0 0 -4 10 -13 -6 -10 -13 -6 -10 0 -13 6 -6 10 10 13 0 4Z',
    panels: 'M4 -10 -4 -5 0 -3 10 0 0 3 -4 5 4 10 -10 5 -8 0 -10 -5Z',
    trim: 'M9 0 -3 -2 -7 0 -3 2ZM-8 -5 -1 -7 -5 -4ZM-8 5 -1 7 -5 4Z',
    metal: '#741228',
    engine: '#ff5939',
  },
} as const satisfies Record<Side, FleetArt>
