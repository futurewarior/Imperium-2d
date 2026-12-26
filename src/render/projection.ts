import { planetIds, worlds, type PlanetId } from '../data/atlas'
import { measure, targetSize, type Area } from './targets'

// Keep all eight touch targets separated when a preview leaves only a low strip of map.
const strip: Record<PlanetId, readonly [number, number]> = {
  karth: [.23, 0], lyra: [.72, 0],
  asterion: [.14, .53], helion: [.41, .35], nivis: [.60, .65], varkos: [.87, .47],
  silex: [.28, 1], moros: [.78, 1],
}

// Two rows leave room for both the landing order and the list of incoming fleets.
const rows: Record<PlanetId, readonly [number, number]> = {
  karth: [0, 0], helion: [1, 0], lyra: [2, 0], varkos: [3, 0],
  asterion: [0, 1], silex: [1, 1], nivis: [2, 1], moros: [3, 1],
}

function normal(width: number, height: number) {
  // On very short maps the camera controls occupy a rail along the right edge.
  const rail = height < 260
  const w = rail ? width - (height < 144 ? 102 : 58) : width
  const flat = height < 170 && w >= 440
  const short = rail && !flat && w < 475
  const tall = !rail && (height > w * 1.05 || (w < 475 && height >= w * 0.79))
  const tiny = width < 610 || height < 505
  const compact = width < 820 || height < 660
  const radius = Math.max(10, Math.min(64, w * (tall ? .066 : .053), (height - (rail ? 0 : 68)) * (tall ? .051 : .072)))
  const top = radius + (rail ? 10 : tiny ? 14 : 23)
  const bottom = radius + (rail ? 28 : tiny ? 85 : 130)
  function location(id: PlanetId) {
    if (flat) {
      const [column, row] = rows[id]
      const inset = Math.min(height / 4, 33)
      return { x: 32 + column * (w / 4), y: row === 0 ? inset : height - inset }
    }
    if (short) {
      const [u, v] = strip[id]
      return { x: u * w, y: 24 + v * (height - 60) }
    }
    const [u, v] = tall ? worlds[id].tall : worlds[id].wide
    const inset = tall ? 0 : Math.max(0, 51 - .09 * w)
    return { x: inset + u * (w - inset * 2), y: top + v * (height - top - bottom) }
  }
  return { location, radius: short || flat ? Math.min(12, radius) : radius, compact, tiny, flat }
}

// Keep the published coordinates whenever the actual map area fits all eight targets.
export function projection(width: number, height: number, area: Area) {
  const view = normal(width, height)
  const layout = measure(planetIds.map(view.location), area)
  if (layout.fits) return { ...view, width, height, layout }
  const singleRow = area.bottom < 2 * targetSize
  const gap = Math.max(48, area.right / (singleRow ? 8 : 4))
  const inset = Math.min(area.bottom / 4, 32)
  function location(id: PlanetId) {
    const [column, row] = rows[id]
    return singleRow ? { x: (2 * column + row + .5) * gap, y: area.bottom / 2 }
      : { x: (column + .5) * gap, y: row ? area.bottom - inset : inset }
  }
  return { ...view, width, height, location, flat: false, radius: 10, layout: measure(planetIds.map(location), area) }
}
