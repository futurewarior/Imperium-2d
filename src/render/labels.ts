import { byArmy } from '../data/addons/registry'
import { factions, worlds, type Faction, type PlanetId } from '../data/sector'
import { emblems } from './marks'
import { surface } from './texture'

type Layout = 'strip' | 'tiny' | 'compact' | 'full'
const labels = new Map<PlanetId, { key: string, image: HTMLCanvasElement }>()
const seals = {
  ...byArmy(id => new Path2D(emblems[id])),
  neutral: new Path2D(emblems.neutral),
}

function renderLabel(id: PlanetId, owner: Faction, selected: boolean, layout: Layout, scale: number) {
  const small = layout === 'strip'
  const tiny = small || layout === 'tiny'
  const compact = layout !== 'full'
  const world = worlds[id]
  const faction = factions[owner]
  const color = faction.color
  const width = small ? 39 : compact ? 66 : 91
  const ctx = surface(2 * Math.ceil(width * scale), 2 * Math.ceil(width * .42 * scale))
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2)
  ctx.scale(scale, scale)
  const backing = ctx.createRadialGradient(0, 0, 4, 0, 0, width)
  backing.addColorStop(0, '#050911fc')
  backing.addColorStop(0.55, '#050911de')
  backing.addColorStop(1, '#05091100')
  ctx.save()
  ctx.scale(1, 0.42)
  ctx.fillStyle = backing
  ctx.fillRect(-width, -width, width * 2, width * 2)
  ctx.restore()
  ctx.strokeStyle = '#030811'
  ctx.lineWidth = 2.5
  ctx.lineJoin = 'round'
  ctx.fillStyle = selected ? color : '#fff3da'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.font = (small ? '600 11px Arial, sans-serif' : (tiny ? 12 : compact ? 15 : 18) + 'px Georgia, "Times New Roman", serif')
  ctx.letterSpacing = small ? '0px' : tiny ? '.4px' : compact ? '1px' : '1.5px'
  if (tiny) ctx.translate(small ? 7 : 9, 0)
  const label = small ? world.name : world.name.toUpperCase()
  ctx.strokeText(label, 0, 0)
  ctx.fillText(label, 0, 0)
  if (!tiny) {
    ctx.font = '600 ' + (compact ? 9 : 10) + 'px Arial, sans-serif'
    ctx.letterSpacing = '1px'
    const title = faction.short.toUpperCase()
    const size = compact ? 13 : 16
    const textWidth = ctx.measureText(title).width
    ctx.fillStyle = color
    ctx.translate(0, compact ? 16 : 20)
    ctx.fillText(title, (size + 5) / 2, 1)
    ctx.translate(-(textWidth + size + 5) / 2, -size / 2)
    ctx.scale(size / 24, size / 24)
  } else {
    ctx.fillStyle = color
    const size = small ? 12 : 14
    ctx.translate(-ctx.measureText(label).width / 2 - size - 3, -size / 2)
    ctx.scale(size / 24, size / 24)
  }
  ctx.fill(seals[owner], 'evenodd')
  return ctx.canvas
}

// Labels remain constant in screen space while the camera moves. Keep just
// the current variant per planet and blit at whole device pixels for crisp type.
export function paintLabel(
  ctx: CanvasRenderingContext2D, x: number, y: number, id: PlanetId, owner: Faction, selected: boolean, layout: Layout,
) {
  const { a: sx, d: sy } = ctx.getTransform()
  const key = [owner, selected, layout, sx].join('/')
  let entry = labels.get(id)
  if (entry?.key !== key) {
    entry = { key, image: renderLabel(id, owner, selected, layout, sx) }
    labels.set(id, entry)
  }
  const { image } = entry
  ctx.save()
  ctx.resetTransform()
  ctx.drawImage(image, Math.round(x * sx) - image.width / 2, Math.round(y * sy) - image.height / 2)
  ctx.restore()
}
