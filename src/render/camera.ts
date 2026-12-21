import { halfTarget, type Layout, type Point } from './targets'

const dragThreshold = 6

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

// The mean distance from the centroid is half the span for two fingers.
function gesture(points: Map<number, Point>): { center: Point, span: number } {
  const center = { x: 0, y: 0 }
  for (const point of points.values()) {
    center.x += point.x / points.size
    center.y += point.y / points.size
  }
  let span = 0
  for (const point of points.values()) span += distance(point, center) / points.size
  return { center, span }
}

export class Camera {
  private readonly surface: HTMLCanvasElement
  private readonly repaint: () => void
  private readonly onTap: (x: number, y: number) => void
  private readonly listeners = new AbortController()
  private readonly pointers = new Map<number, Point>()
  private tapOrigin: Point | undefined
  private layout?: Layout
  private scale = 1
  private shift = { x: 0, y: 0 }

  constructor(surface: HTMLCanvasElement, repaint: () => void, onTap: (x: number, y: number) => void,
    private readonly onNavigate: () => void) {
    this.surface = surface
    this.repaint = repaint
    this.onTap = onTap
    const options = { signal: this.listeners.signal }
    surface.addEventListener('pointerdown', this.down, options)
    surface.addEventListener('pointermove', this.move, options)
    surface.addEventListener('pointerup', this.up, options)
    surface.addEventListener('pointercancel', this.cancel, options)
    surface.addEventListener('lostpointercapture', this.cancel, options)
    surface.addEventListener('wheel', this.wheel, { ...options, passive: false })
  }

  get zoom(): number {
    return this.scale
  }

  get minimum() { return this.layout?.minimum ?? 0.8 }

  configure(layout: Layout) {
    this.layout = layout
    this.scale = Math.max(this.minimum, this.scale)
    this.tapOrigin = undefined
    this.constrain(this.center())
  }

  private center(): Point {
    return { x: this.surface.clientWidth / 2, y: this.surface.clientHeight / 2 }
  }

  // The viewport center stays on the map, including after a resize.
  private constrain(center: Point): void {
    const layout = this.layout
    if (layout) {
      const limit = (mid: number, shift: number, low: number, high: number, edge: number) => {
        if (this.scale > 1) return Math.max((mid - high) * this.scale, Math.min((mid - low) * this.scale, shift))
        const start = halfTarget - (mid + (low - mid) * this.scale)
        const end = edge - halfTarget - (mid + (high - mid) * this.scale)
        return Math.min(Math.max(start, end), Math.max(Math.min(start, end), shift))
      }
      this.shift.x = limit(center.x, this.shift.x, layout.left, layout.right, layout.area.right)
      this.shift.y = limit(center.y, this.shift.y, layout.top, layout.bottom, layout.area.bottom)
      return
    }
    const limitX = center.x * this.scale
    const limitY = center.y * this.scale
    this.shift.x = Math.min(limitX, Math.max(-limitX, this.shift.x))
    this.shift.y = Math.min(limitY, Math.max(-limitY, this.shift.y))
  }

  project(x: number, y: number): Point {
    const center = this.center()
    return {
      x: center.x + (x - center.x) * this.scale + this.shift.x,
      y: center.y + (y - center.y) * this.scale + this.shift.y,
    }
  }

  private transform(from: Point, to: Point, factor: number): void {
    this.onNavigate()
    const center = this.center()
    const next = Math.max(this.minimum, Math.min(2.4, this.scale * factor))
    const ratio = next / this.scale
    this.shift.x = to.x - center.x - (from.x - center.x - this.shift.x) * ratio
    this.shift.y = to.y - center.y - (from.y - center.y - this.shift.y) * ratio
    this.scale = next
    this.constrain(center)
    this.tapOrigin = undefined
    this.repaint()
  }

  zoomBy(factor: number): void {
    const center = this.center()
    this.transform(center, center, factor)
  }

  reset(): void {
    this.scale = Math.max(1, this.minimum)
    this.shift = { x: 0, y: 0 }
    this.constrain(this.center())
    this.tapOrigin = undefined
    this.repaint()
  }

  focus(x: number, y: number): void {
    const center = this.center()
    this.shift = { x: (center.x - x) * this.scale, y: (center.y - y) * this.scale }
    this.constrain(center)
    this.tapOrigin = undefined
    this.repaint()
  }

  private local(event: MouseEvent): Point {
    const rect = this.surface.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  private wheel = (event: WheelEvent): void => {
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.surface.clientHeight : 1
    const at = this.local(event)
    this.transform(at, at, Math.exp(-event.deltaY * unit * 0.002))
  }

  private down = (event: PointerEvent): void => {
    if (event.button !== 0) return
    this.surface.setPointerCapture(event.pointerId)
    const point = this.local(event)
    this.tapOrigin = this.pointers.size === 0 ? point : undefined
    this.pointers.set(event.pointerId, point)
  }

  private move = (event: PointerEvent): void => {
    const previous = this.pointers.get(event.pointerId)
    if (!previous) return
    const point = this.local(event)
    if (this.tapOrigin) {
      // Track small motion for a potential second finger, but measure drag from down.
      this.pointers.set(event.pointerId, point)
      if (distance(this.tapOrigin, point) >= dragThreshold) this.transform(this.tapOrigin, point, 1)
      return
    }
    if (distance(previous, point) === 0) return
    const before = gesture(this.pointers)
    this.pointers.set(event.pointerId, point)
    const after = gesture(this.pointers)
    const factor = before.span > 0 && after.span > 0 ? after.span / before.span : 1
    this.transform(before.center, after.center, factor)
  }

  private up = (event: PointerEvent): void => {
    if (!this.pointers.has(event.pointerId)) return
    this.move(event)
    const tap = this.tapOrigin !== undefined && event.button === 0
    this.cancel(event)
    if (tap) {
      const point = this.local(event)
      this.onTap(point.x, point.y)
    }
  }

  private cancel = (event: PointerEvent): void => {
    if (!this.pointers.delete(event.pointerId)) return
    this.tapOrigin = undefined
    if (this.surface.hasPointerCapture(event.pointerId)) {
      this.surface.releasePointerCapture(event.pointerId)
    }
  }

  dispose(): void {
    this.listeners.abort()
    for (const id of this.pointers.keys()) {
      if (this.surface.hasPointerCapture(id)) this.surface.releasePointerCapture(id)
    }
    this.pointers.clear()
  }
}
