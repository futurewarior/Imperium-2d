import { phenomena } from '../data/anomalies'
import { weather } from '../sim/events'
import { simTime } from '../sim/objectives'
import type { GameState } from '../sim/state'
import type { Spot } from './chart'

export function stormLane(ctx: CanvasRenderingContext2D, a: Spot, b: Spot, s: GameState) {
  const w = weather(s)
  if (w?.kind !== 'gale' || (w.planet !== a.id && w.planet !== b.id)) return
  ctx.save()
  ctx.setLineDash([6, 8])
  ctx.strokeStyle = phenomena.gale.color
  ctx.lineWidth = 2
  ctx.shadowBlur = 7
  ctx.shadowColor = '#bd71ff'
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.stroke()
  ctx.restore()
}

export function anomalyRing(ctx: CanvasRenderingContext2D, p: Spot, s: GameState) {
  const w = weather(s)
  const f = s.expedition?.fields.find(field => field.planet === p.id)
  const kind = w?.planet === p.id && w.kind !== 'drift' ? w.kind : f ? 'drift' : null
  if (!kind) return
  ctx.save()
  ctx.translate(p.x, p.y)
  const r = p.radius + 3
  ctx.lineWidth = 2
  ctx.strokeStyle = ctx.shadowColor = phenomena[kind].color
  ctx.shadowBlur = 6
  if (kind === 'drift') ctx.setLineDash([3, f && simTime(s) < f.open ? 7 : 3])
  ctx.beginPath()
  ctx.arc(0, 0, r, -.65 * Math.PI, .58 * Math.PI)
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.translate(.77 * r, -.77 * r)
  ctx.fillStyle = '#091221'
  ctx.beginPath()
  ctx.arc(0, 0, 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = phenomena[kind].color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 14px Arial'
  ctx.fillText(phenomena[kind].symbol, 0, 0)
  ctx.restore()
}
