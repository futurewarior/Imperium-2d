import { type Army } from '../data/addons/registry'
import { factions, worlds, type Faction } from '../data/sector'
import { settlement, type Battle } from '../sim/combat'
import { drawPlanet, drawSpace } from './celestial'
import { battlePortrait, horizon } from './ground'
import { landingForces, type GroundForce } from './groundForces'
import { emblems } from './marks'
import { drawOrbitShip } from './ship'

type Context = CanvasRenderingContext2D

function banner(ctx: Context, x: number, faction: Faction, scale = 1) {
  const color = factions[faction].color
  ctx.save()
  ctx.translate(x, 0)
  ctx.scale(scale, scale)
  const flag = new Path2D('M-65 -2H65V167L0 202L-65 167Z')
  const silk = ctx.createLinearGradient(-65, 0, 65, 0)
  silk.addColorStop(0, color + '30')
  silk.addColorStop(.14, color + '15')
  silk.addColorStop(.42, color + '29')
  silk.addColorStop(.86, color + '0b')
  silk.addColorStop(1, color + '2d')
  ctx.fillStyle = '#09111d'
  ctx.shadowColor = '#030913'
  ctx.shadowBlur = 20
  ctx.fill(flag)
  ctx.shadowBlur = 0
  ctx.fillStyle = silk
  ctx.fill(flag)
  ctx.strokeStyle = color + '91'
  ctx.lineWidth = 2
  ctx.stroke(flag)
  ctx.stroke(new Path2D('M-56 0V161L0 191L56 161V0'))
  ctx.translate(-38, 53)
  ctx.scale(76 / 24, 76 / 24)
  ctx.shadowColor = color + '80'
  ctx.shadowBlur = 13
  ctx.fillStyle = color
  ctx.fill(new Path2D(emblems[faction]), 'evenodd')
  ctx.restore()
}

// The same planetary textures and faction seals as the sector map.
export function battleScene(canvas: HTMLCanvasElement, battle: Battle, ground: GroundForce | null, player: Army) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Das Gefechtsfenster benötigt Canvas 2D.')
  const { width, height } = canvas
  const orbit = battle.kind === 'orbit'
  const { kind } = worlds[battle.planet]
  drawSpace(ctx, width, height)
  ctx.save()
  ctx.translate(width / 2, height / 2)
  if (orbit) {
    drawPlanet(ctx, battle.planet, 0, 0, kind === 'gas' ? 70 : 83)
    for (let i = 0; i < 2; i++) {
      ctx.rotate(Math.PI)
      ctx.strokeStyle = factions[i ? battle.defender : battle.attacker].color
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(0, 0, 100, -.98, .98)
      ctx.stroke()
      ctx.setLineDash([2, 8])
      ctx.beginPath()
      ctx.arc(0, 0, 110, -1.32, 1.32)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.stroke(new Path2D('M117 -9L108 0L117 9M113 0H146'))
    }
  } else {
    drawPlanet(ctx, battle.planet, 0, 479, 476)
    ctx.resetTransform()
    horizon(ctx, '#d4a36a')
    ctx.translate(width / 2, height / 2)
    ctx.lineWidth = 5
    ctx.strokeStyle = '#fff1bb'
    ctx.shadowColor = '#fff1bb'
    ctx.shadowBlur = 12
    ctx.stroke(new Path2D('M-22 -80L0 -66L22 -80M-22 -58L0 -44L22 -58M-22 -36L0 -22L22 -36'))
  }
  ctx.restore()
  const fade = ctx.createLinearGradient(0, 0, 0, height)
  fade.addColorStop(.58, '#0c131d00')
  fade.addColorStop(1, '#0c131d')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, width, height)
  banner(ctx, 62, battle.attacker, .67)
  banner(ctx, width - 62, battle.defender, .67)
  if (orbit) {
    const remaining = (battle.orders || battle.siege) && battle.report ? settlement(battle, player).remaining : null
    if ((!battle.lineup && !remaining) || !battle.report || battle.report.winner === battle.attacker) {
      drawOrbitShip(ctx, battle.attacker, 214, 129, 342, false, remaining ?? battle.lineup?.offense)
    }
    if (battle.defender !== 'neutral' && battle.defense > 0 && (!battle.retreat || remaining?.total !== 0) && ((!battle.lineup && !remaining) || !battle.report || battle.report.winner === battle.defender)) {
      drawOrbitShip(ctx, battle.defender, width - 214, 129, 342, true, remaining ?? battle.lineup?.defense)
    }
    return null
  }
  const forces = landingForces(battle, ground)
  const attack = battlePortrait(forces.attack)
  const defense = battlePortrait(forces.defense, true)
  if (attack) ctx.drawImage(attack, 272 - attack.width / 2, 0)
  if (defense) ctx.drawImage(defense, width - 272 - defense.width / 2, 0)
  return { attack, defense }
}
