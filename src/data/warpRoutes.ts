export interface WarpRoute<Planet extends string> {
  readonly id: string
  readonly from: Planet
  readonly to: Planet
  readonly ticks: number
}

// Each link is bidirectional. Keep the original order for deterministic tie breaks.
export const classicRoutes = [
  { id: 'a-h', ticks: 8, from: 'asterion', to: 'helion' },
  { id: 'a-n', ticks: 10, from: 'asterion', to: 'nivis' },
  { id: 'h-n', ticks: 6, from: 'helion', to: 'nivis' },
  { id: 'h-v', ticks: 12, from: 'helion', to: 'varkos' },
  { id: 'n-v', ticks: 8, from: 'nivis', to: 'varkos' },
  { id: 'a-k', ticks: 6, from: 'asterion', to: 'karth' },
  { id: 'k-h', ticks: 7, from: 'karth', to: 'helion' },
  { id: 'k-l', ticks: 10, from: 'karth', to: 'lyra' },
  { id: 'l-v', ticks: 7, from: 'lyra', to: 'varkos' },
  { id: 'a-s', ticks: 7, from: 'asterion', to: 'silex' },
  { id: 's-m', ticks: 10, from: 'silex', to: 'moros' },
  { id: 'm-n', ticks: 6, from: 'moros', to: 'nivis' },
  { id: 'm-v', ticks: 6, from: 'moros', to: 'varkos' },
] as const

export const frontierRoutes = [
  ...classicRoutes,
  { id: 'l-t', ticks: 7, from: 'lyra', to: 'thalass' },
  { id: 't-kv', ticks: 8, from: 'thalass', to: 'kor-vael' },
  { id: 'n-kv', ticks: 8, from: 'nivis', to: 'kor-vael' },
  { id: 'kv-f', ticks: 8, from: 'kor-vael', to: 'ferrum-ix' },
  { id: 'f-s', ticks: 7, from: 'ferrum-ix', to: 'silex' },
] as const
