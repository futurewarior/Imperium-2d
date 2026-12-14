export const TICK_MS = 1000
export const TICKS_PER_DAY = 10

export function dayOf(ticks: number): number {
  return 1 + Math.floor(ticks / TICKS_PER_DAY)
}

export function tickOfDay(ticks: number): number {
  return ticks % TICKS_PER_DAY
}
