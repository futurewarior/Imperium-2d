import type { Theatre } from '../data/archetypes'
import { factions, type Faction } from '../data/sector'

// Engraved icons share the map palette. All paths are local canvas geometry.
export function fortArt(side: Faction, layer: Theatre) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 156
  tile.ariaHidden = 'true'
  const ctx = tile.getContext('2d')
  if (!ctx) throw new Error('Festungssiegel benötigt Canvas 2D')
  ctx.scale(3, 3)
  ctx.translate(26, 26)
  const ink = factions[side].color
  const metal = ctx.createLinearGradient(-18, -16, 12, 16)
  metal.addColorStop(0, ink)
  metal.addColorStop(.38, '#475060')
  metal.addColorStop(.45, '#202d3f')
  metal.addColorStop(1, '#080d15')
  function relief(d: string, fill: CanvasGradient | string = metal) {
    const path = new Path2D(d)
    ctx!.fillStyle = fill
    ctx!.fill(path)
    ctx!.strokeStyle = ink
    ctx!.lineWidth = 1.1
    ctx!.stroke(path)
  }
  ctx.strokeStyle = ink
  ctx.globalAlpha = .45
  ctx.beginPath()
  ctx.arc(0, 0, 22, 0, Math.PI * 2)
  ctx.stroke()
  ctx.globalAlpha = 1
  if (layer === 'orbit') {
    ctx.rotate(-.29)
    relief('M-21 -5H21V5H-21Z M-5 -14H5V12L0 21L-5 12Z')
    for (const x of [-18, 18]) {
      ctx.save()
      ctx.translate(x, 0)
      relief('M-4 -9H4V7L0 11L-4 7Z')
      ctx.restore()
    }
  } else {
    relief('M-22 16L-17 -4L-9 -7H9L17 -4L22 16Z')
    relief('M-20 11H20V17H-20Z M-16 0H16V4H-16Z', '#0b111c')
  }
  if (side === 'imperium') relief('M-10 10V-13L-7 -8L-5 -10L0 -22L5 -10L7 -8L10 -13V10Z')
  else if (side === 'chaos') relief('M-9 10L-15 -16L-5 -7L0 -19L5 -7L15 -16L9 10Z')
  else if (side === 'neutral') relief('M-9 10L-10 -4L0 -15L10 -4L9 10Z')
  else relief('M-10 9L-13 -6L-7 -17L-6 -6L1 -10L8 -8L12 -16L11 9Z')
  relief('M-6 10V-1L0 -6L6 -1V10Z', '#0c1118')
  ctx.fillStyle = ink
  ctx.shadowColor = ink
  ctx.shadowBlur = 10
  ctx.fillRect(-3, 0, 6, 2)
  ctx.fillRect(-1, 4, 2, 4)
  return tile
}
