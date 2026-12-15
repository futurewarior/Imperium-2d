import { packs } from '../data/addons/registry'
import { rankOf, type Army } from '../data/classes'
import type { Hit } from '../sim/volley'
import { clamp } from './texture'

export interface Point { x: number, y: number }
type Pen = CanvasRenderingContext2D

function impact(ctx: Pen, hit: Hit, color: string, t: number) {
  ctx.globalAlpha = Math.min(1, (1 - t) * 3)
  ctx.strokeStyle = hit.blocked ? '#82eaff' : color
  ctx.shadowColor = ctx.strokeStyle
  ctx.shadowBlur = 10
  ctx.lineWidth = hit.blocked ? 3 : 1.5
  ctx.beginPath()
  ctx.arc(0, 0, (hit.blocked ? 26 : 4) + t * 26, 0, Math.PI * 2)
  ctx.stroke()
  if (!hit.blocked) {
    ctx.fillStyle = '#fff8c4'
    for (let i = 0; i < 14; i++) {
      const radius = (i % 3 + 1) * 12 * Math.sqrt(t)
      ctx.fillRect(radius * Math.cos(i * 3.9), radius * Math.sin(i * 3.9), 2, 2)
    }
  }
  ctx.font = 'bold 17px Arial'
  ctx.textAlign = 'center'
  ctx.lineWidth = 4
  ctx.strokeStyle = '#050a14'
  ctx.fillStyle = hit.blocked ? '#a1edff' : '#fff1be'
  const text = hit.blocked ? 'Schutz' : '−' + hit.damage
  const y = -5 - 15 * t
  ctx.strokeText(text, 0, y)
  ctx.fillText(text, 0, y)
}

// Gold and red paths bend to opposite sides, even if the same two units exchange fire.
export function drawSalvo(ctx: Pen, side: Army, hit: Hit, from: Point, to: Point, phase: number | null) {
  const dir = from.x < to.x ? 1 : -1
  const color = packs[side].identity.color
  const dx = to.x - from.x, dy = to.y - from.y
  const offset = Math.min(48, Math.abs(dx) * .18, Math.max(12, Math.min(from.y, to.y) * 1.2))
  const x = (t: number) => from.x + t * dx
  const y = (t: number) => from.y + t * dy - dir * (4 + 2 * t * (1 - t) * offset)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.shadowColor = '#040811'
  ctx.shadowBlur = 4
  ctx.beginPath()
  ctx.moveTo(x(0), y(0))
  ctx.quadraticCurveTo(x(.5), y(0) + dy / 2 - dir * offset, x(1), y(1))
  ctx.setLineDash([5, 4])
  ctx.globalAlpha = phase === null ? .95 : .35
  ctx.stroke()
  ctx.setLineDash([])
  ctx.globalAlpha = 1
  if (phase === null) {
    // Keep arrowheads in the gap between formations, clear of the sprites.
    const t = .535
    ctx.translate(x(t), y(t))
    ctx.rotate(Math.atan2(y(t + .01) - y(t), dx * .01))
    ctx.fillStyle = color
    const arrow = new Path2D('M7 0L-6 -5L-3 0L-6 5Z')
    ctx.strokeStyle = '#171122'
    ctx.stroke(arrow)
    ctx.fill(arrow)
  } else {
    ctx.shadowColor = color
    ctx.shadowBlur = 8
    ctx.lineCap = 'round'
    const rank = rankOf[hit.order.source]
    const bursts = rank === 1 ? 3 : 1
    for (let i = 0; i < bursts; i++) {
      const t = (phase - i * .07) / .48
      if (t <= 0 || t >= 1.2) continue
      const length = [.16, .08, .55][rank]!
      ctx.beginPath()
      for (let j = 0; j <= 10; j++) {
        const sample = clamp(t - length * (1 - j / 10))
        ctx.lineTo(x(sample), y(sample) + (i - 1) * (bursts - 1) * 2)
      }
      ctx.lineWidth = (rank === 2 ? 6 : 3) + (hit.boost ? 2 : 0)
      ctx.strokeStyle = color
      ctx.stroke()
      ctx.lineWidth = 1.7
      ctx.strokeStyle = '#fffaee'
      ctx.stroke()
    }
    if (phase > .46) {
      ctx.translate(to.x, to.y)
      impact(ctx, hit, color, (phase - .46) / .54)
    }
  }
  ctx.restore()
}
