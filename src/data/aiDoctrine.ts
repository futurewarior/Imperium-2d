import type { Army } from './addons/registry'

// Resolve competing priorities without changing costs, income, damage or build times.
export const doctrines = {
  imperium: { priority: 'supply', maintenance: 'yard' },
  chaos: { priority: 'breakthrough', maintenance: 'capital' },
  'pack-klans': { priority: 'recovery', maintenance: 'cost' },
} as const satisfies Record<Army, {
  priority: 'supply' | 'breakthrough' | 'recovery'
  maintenance: 'yard' | 'capital' | 'cost'
}>
