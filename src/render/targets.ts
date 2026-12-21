export interface Point { x: number, y: number }
export interface Area { right: number, bottom: number }
export const targetSize = 44
export const halfTarget = targetSize / 2

// Squares are disjoint once they are separated along at least one axis.
export const spacing = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))
export const fits = (p: Point, area: Area) => p.x >= halfTarget && p.y >= halfTarget
  && p.x <= area.right - halfTarget && p.y <= area.bottom - halfTarget
export const insideTarget = (p: Point, x: number, y: number) => x >= p.x - halfTarget && x < p.x + halfTarget
  && y >= p.y - halfTarget && y < p.y + halfTarget

export function measure(points: Point[], area: Area) {
  let nearest = Infinity
  for (const [i, p] of points.entries()) {
    for (let j = 0; j < i; j++) nearest = Math.min(nearest, spacing(p, points[j]!))
  }
  const xs = points.map(p => p.x), ys = points.map(p => p.y)
  return {
    left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys), area,
    fits: nearest >= targetSize && points.every(p => fits(p, area)),
    minimum: Math.max(.8, Math.ceil(100 * targetSize / nearest) / 100),
  }
}
export type Layout = ReturnType<typeof measure>

// Search contact edges rather than every pixel. Stable iteration breaks equal-distance ties.
export function flightTarget(p: Point, occupied: Point[], area: Area): Point | undefined {
  const maxX = Math.floor(area.right - halfTarget), maxY = Math.floor(area.bottom - halfTarget)
  if (maxX < halfTarget || maxY < halfTarget) return
  const x = Math.max(halfTarget, Math.min(maxX, Math.round(p.x)))
  const y = Math.max(halfTarget, Math.min(maxY, Math.round(p.y)))
  const clear = (at: Point) => occupied.every(other => spacing(at, other) >= targetSize)
  if (clear({ x, y })) return { x, y }
  const xs = new Set([x, halfTarget, maxX]), ys = new Set([y, halfTarget, maxY])
  for (const other of occupied) {
    xs.add(Math.floor(other.x - targetSize)).add(Math.ceil(other.x + targetSize))
    ys.add(Math.floor(other.y - targetSize)).add(Math.ceil(other.y + targetSize))
  }
  let best: Point | undefined, distance = Infinity
  for (const x of xs) for (const y of ys) {
    if (x < halfTarget || x > maxX || y < halfTarget || y > maxY) continue
    const d = (x - p.x) ** 2 + (y - p.y) ** 2
    if (d < distance && clear({ x, y })) {
      best = { x, y }
      distance = d
    }
  }
  return best
}
