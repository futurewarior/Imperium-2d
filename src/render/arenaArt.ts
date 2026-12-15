import { bowPointsLeft, exhaustHeight, fleets } from '../assets/sprites/fleets'
import { activeArmies, opposing, packs, seatOf } from '../data/addons/registry'
import { rankOf, type Army, type ClassId, type Theatre } from '../data/classes'
import type { PlanetId } from '../data/sector'
import type { Board, Round } from '../sim/rounds'
import type { Squad } from '../sim/volley'
import { arenaBackdrop } from './arenaBackdrop'
import { sprites } from './sprites'
import { drawSalvo } from './volleyArt'

export interface Position {
  side: Army
  own: boolean
  squad: Squad
  x: number
  y: number
  w: number
  h: number
}

export function positions(board: Board, width: number, height: number) {
  const result: Position[] = []
  for (const side of activeArmies(board)) {
    // A fallen squad keeps its slot. Touch targets do not jump between rounds.
    const squads = board[seatOf(side, board)].squads.filter(s => s.maximum)
    const lane = height / squads.length
    const h = Math.max(44, Math.min(height * .76, lane - 4))
    const w = Math.min(210, width * .425)
    for (const [index, squad] of squads.entries()) {
      const centre = index === 1 && squads.length === 3
      const inset = width * (centre ? .265 : .235)
      const own = side === board.player
      const x = own ? inset : width - inset
      result.push({ side, squad, own, x, y: (index + .5) * lane - 10, w, h })
    }
  }
  return result
}

function drawSquad(ctx: CanvasRenderingContext2D, pos: Position, kind: Theatre, selected: boolean, t: number | null) {
  const { side, squad, x, y, w, h } = pos
  const forward = pos.own ? 1 : -1
  const images = sprites[side]
  const id = squad.id === 'troop' ? 'infantry' : squad.id === 'ship' ? 'frigate' : squad.id
  const img = images[id]
  const space = kind === 'orbit'
  const { art, identity: { color } } = packs[side]
  const rank = rankOf[squad.id]
  const ratio = img.naturalWidth / img.naturalHeight
  const height = Math.min(h - 18, (w - 8) / ratio) * (.8 + .1 * rank)
  const width = height * ratio
  const recoil = t === null || t > .4 ? 0 : -Math.sin(t * Math.PI / .4) * 7
  ctx.save()
  ctx.translate(x + forward * recoil, y)
  ctx.scale(forward, 1)
  if (selected) {
    const radius = Math.max(height, width) * .68
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, radius)
    glow.addColorStop(0, color + '64')
    glow.addColorStop(1, color + '00')
    ctx.fillStyle = glow
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
  }
  if (!squad.count) ctx.globalAlpha = .18
  const exhaust = exhaustHeight[art][squad.id]
  if (space && exhaust !== undefined) {
    const jet = ctx.createLinearGradient(-width * .71, 0, -width * .22, 0)
    jet.addColorStop(0, fleets[art].engine + '00')
    jet.addColorStop(1, fleets[art].engine)
    ctx.fillStyle = jet
    ctx.beginPath()
    ctx.ellipse(-width * .45, (exhaust - .5) * height, width * .26, height * .062, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (!space) {
    ctx.beginPath()
    ctx.ellipse(0, height * .37, width * .57, height * .12, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#090f1cbf'
    ctx.fill()
    ctx.strokeStyle = color + (selected ? 'd9' : '5c')
    ctx.stroke()
  }
  ctx.shadowColor = '#050918'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 3
  // Mirror the portrait only. Recoil and targeting stay in battlefield coordinates.
  if (bowPointsLeft(art, squad.id)) ctx.scale(-1, 1)
  ctx.drawImage(img, -width / 2, -height / 2, width, height)
  ctx.restore()
}

export interface FieldFrame {
  kind: Theatre
  planet: PlanetId
  slots: Position[]
  round: Round
  phase: number | null
}

export function arenaPainter(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Das Gefechtsfeld benötigt Canvas 2D.')
  let cache: { key: string, sky: HTMLCanvasElement } | undefined
  return ({ kind, planet, slots, round, phase }: FieldFrame) => {
    const scale = Math.min(window.devicePixelRatio || 1, 2)
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!width || !height) return
    const key = [width, height, scale, planet, kind].join('-')
    if (cache?.key !== key) {
      cache = { key, sky: arenaBackdrop(kind, planet, width, height, scale) }
      canvas.width = cache.sky.width
      canvas.height = cache.sky.height
    }
    const ctx = context
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(cache.sky, 0, 0, width, height)
    const find = (side: Army, id: ClassId) => slots.find(s => s.side === side && s.squad.id === id)!
    function paths() {
      for (const side of activeArmies(round.after)) {
        const hit = round[seatOf(side, round.after)]
        const other = opposing(round.after, side)
        drawSalvo(ctx, side, hit, find(side, hit.order.source), find(other, hit.order.target), phase)
      }
    }
    if (phase === null) paths()
    for (const slot of slots) {
      const order = round[seatOf(round.after.player, round.after)].order
      const selected = (slot.own ? order.source : order.target) === slot.squad.id
      drawSquad(ctx, slot, kind, selected, slot.squad.id === round[seatOf(slot.side, round.after)].order.source ? phase : null)
    }
    if (phase !== null) paths()
  }
}
