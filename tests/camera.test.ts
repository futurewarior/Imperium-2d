import { describe, expect, it, vi } from 'vitest'
import { Camera } from '../src/render/camera'

function setup() {
  const captures = new Set<number>()
  const surface = Object.assign(new EventTarget(), {
    clientWidth: 400,
    clientHeight: 300,
    getBoundingClientRect: () => ({ left: 20, top: 50 }),
    setPointerCapture: (id: number) => captures.add(id),
    hasPointerCapture: (id: number) => captures.has(id),
    releasePointerCapture: (id: number) => captures.delete(id),
  })
  const tap = vi.fn()
  const navigate = vi.fn()
  const camera = new Camera(surface as unknown as HTMLCanvasElement, vi.fn(), tap, navigate)
  function pointer(type: string, id: number, x: number, y: number, button = 0) {
    surface.dispatchEvent(Object.assign(new Event(type), {
      pointerId: id, clientX: x + 20, clientY: y + 50, button,
    }))
  }
  return { camera, pointer, captures, tap, surface, navigate }
}

describe('Camera in CSS pixels', () => {
  it('keeps focus for a tap and releases it on deliberate drag or zoom', () => {
    const { camera, pointer, navigate } = setup()
    camera.focus(60, 200)
    pointer('pointerdown', 1, 100, 90)
    pointer('pointerup', 1, 103, 90)
    expect(navigate).not.toHaveBeenCalled()
    pointer('pointerdown', 1, 100, 90)
    pointer('pointerup', 1, 113, 90)
    expect(navigate).toHaveBeenCalledOnce()
    camera.zoomBy(1.2)
    expect(navigate).toHaveBeenCalledTimes(2)
  })

  it('distinguishes taps from cumulative drag and movement on release', () => {
    const { pointer, tap, camera } = setup()
    pointer('pointerdown', 1, 50, 90)
    pointer('pointerup', 1, 53, 91)
    expect(tap).toHaveBeenCalledWith(53, 91)
    pointer('pointerdown', 1, 50, 90)
    pointer('pointermove', 1, 54, 90)
    pointer('pointermove', 1, 56, 90)
    expect(camera.project(50, 90)).toEqual({ x: 56, y: 90 })
    pointer('pointerup', 1, 50, 90)
    pointer('pointerdown', 1, 50, 90)
    pointer('pointerup', 1, 50, 110)
    expect(tap).toHaveBeenCalledTimes(1)
  })

  it('tracks both pinch anchors and continues panning without a residual tap', () => {
    const { pointer, tap, camera } = setup()
    pointer('pointerdown', 1, 100, 100)
    pointer('pointerdown', 2, 200, 100)
    pointer('pointermove', 2, 300, 100)
    expect(camera.zoom).toBe(2)
    expect(camera.project(100, 100)).toEqual({ x: 100, y: 100 })
    expect(camera.project(200, 100)).toEqual({ x: 300, y: 100 })
    pointer('pointerup', 2, 300, 100)
    pointer('pointermove', 1, 98, 102)
    pointer('pointerup', 1, 98, 102)
    expect(camera.project(100, 100)).toEqual({ x: 98, y: 102 })
    expect(tap).not.toHaveBeenCalled()
  })

  it('cancels touches, ignores non-primary buttons and releases captures on disposal', () => {
    const { pointer, tap, captures, camera } = setup()
    pointer('pointerdown', 1, 20, 20, 2)
    expect(captures.size).toBe(0)
    pointer('pointerdown', 1, 20, 20)
    pointer('pointerdown', 2, 100, 100)
    pointer('pointercancel', 1, 20, 20)
    pointer('pointerup', 2, 100, 100)
    pointer('pointerdown', 3, 10, 10)
    pointer('lostpointercapture', 3, 10, 10)
    pointer('pointerup', 3, 10, 10)
    pointer('pointerdown', 4, 10, 10)
    expect([...captures]).toEqual([4])
    camera.dispose()
    pointer('pointerdown', 5, 10, 10)
    expect(captures.size).toBe(0)
    expect(tap).not.toHaveBeenCalled()
  })

  it('anchors wheel zoom, centers button zoom, limits pan and resets', () => {
    const { surface, camera } = setup()
    const wheel = Object.assign(new Event('wheel', { cancelable: true }), {
      clientX: 120, clientY: 130, deltaY: -900, deltaMode: 0,
    })
    surface.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(true)
    expect(camera.zoom).toBe(2.4)
    expect(camera.project(100, 80)).toEqual({ x: 100, y: 80 })
    camera.focus(60, 200)
    camera.zoomBy(0.1)
    expect(camera.zoom).toBe(0.8)
    expect(camera.project(60, 200)).toEqual({ x: 200, y: 150 })
    camera.focus(-500, 3000)
    expect(camera.project(0, 300)).toEqual({ x: 200, y: 150 })
    camera.reset()
    expect(camera.zoom).toBe(1)
    expect(camera.project(60, 200)).toEqual({ x: 60, y: 200 })
  })
})
