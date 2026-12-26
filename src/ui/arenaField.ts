import { packs, seatOf } from '../data/addons/registry'
import { classNames, unitStats, type Army, type ClassId } from '../data/classes'
import { arenaPainter, positions, type FieldFrame, type Position } from '../render/arenaArt'
import type { Battle } from '../sim/combat'
import type { Board, Round } from '../sim/rounds'
import { byId } from './dom'

function control({ side, squad, own }: Position, pick: (side: Army, unit: ClassId) => void) {
  const tile = document.createElement('button')
  tile.type = 'button'
  tile.className = 'squad ' + side
  tile.dataset.side = side
  tile.dataset.unit = squad.id
  tile.disabled = !squad.count
  const name = document.createElement('strong')
  const hp = document.createElement('span')
  name.textContent = squad.count + ' × ' + classNames[squad.id]
  const attack = squad.count * unitStats(side, squad.id).power
  hp.textContent = attack + ' ATK · ' + squad.hp + '/' + squad.maximum + ' LP'
  const status = document.createElement('div')
  status.append(name, hp)
  tile.style.setProperty('--health', 100 * squad.hp / squad.maximum + '%')
  tile.setAttribute('aria-label', (own ? '' : 'Ziel ') + packs[side].identity.short + ' · '
    + name.textContent + ' · ' + attack + ' ATK · ' + squad.hp + ' von ' + squad.maximum + ' LP')
  tile.append(status)
  tile.onclick = () => pick(side, squad.id)
  return tile
}

export function arenaField(pick: (side: Army, unit: ClassId) => void) {
  const canvas = byId<HTMLCanvasElement>('arena-art')
  const layer = byId('arena-picks')
  const paint = arenaPainter(canvas)
  let frame: FieldFrame | null = null
  let board: Board | null = null
  let buttons: HTMLButtonElement[] = []

  function render() {
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!frame || !board || !width || !height) return
    const { source, target } = frame.round[seatOf(board.player, board)].order
    frame.slots = positions(board, width, height)
    if (!buttons.length) {
      buttons = frame.slots.map(slot => control(slot, pick))
      layer.replaceChildren(...buttons)
    }
    for (const [i, pos] of frame.slots.entries()) {
      const tile = buttons[i]!
      // Percentage anchors keep the touch layer aligned during viewport rotation.
      tile.style.left = 100 * pos.x / width + '%'
      tile.style.top = 100 * (pos.y + 10) / height + '%'
      tile.style.width = 100 * pos.w / width + '%'
      tile.style.height = 100 * pos.h / height + '%'
      tile.setAttribute('aria-pressed', String(pos.squad.id === (pos.own ? source : target)))
    }
    paint(frame)
  }
  new ResizeObserver(render).observe(canvas)
  function show(battle: Battle, state: Board, round: Round) {
    if (board !== state) buttons = []
    board = state
    frame = { kind: battle.kind, planet: battle.planet, round, slots: [], phase: null }
    render()
  }
  function animate(phase: number) {
    if (!frame) return
    frame.phase = phase
    paint(frame)
  }
  function clear() {
    board = frame = null
    buttons = []
    layer.replaceChildren()
  }
  return { show, animate, clear }
}
