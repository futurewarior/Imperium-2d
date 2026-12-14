import { discRadius } from '../assets/sprites/planets'
import type { PlanetId } from '../data/sector'
import { planets } from './sprites'

export { drawSpace } from './space'

export function drawPlanet(
  ctx: CanvasRenderingContext2D, id: PlanetId, x: number, y: number, radius: number,
): void {
  const sprite = planets[id]
  const scale = radius / discRadius
  const width = sprite.naturalWidth * scale
  const height = sprite.naturalHeight * scale
  ctx.save()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(sprite, x - width / 2, y - height / 2, width, height)
  ctx.restore()
}
