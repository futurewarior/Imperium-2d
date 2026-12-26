import { defaultPlayer, seatOf, type Army } from '../data/addons/registry'
import { worlds } from '../data/sector'
import type { Battle, BattleCommand } from '../sim/combat'
import { canDirect, exchange, replay, roundLimit, type Board } from '../sim/rounds'
import { boostPower, chooseShot, skills, strength, type Order } from '../sim/volley'
import { arenaField } from './arenaField'
import { byId } from './dom'
import { strike } from './strikes'

export function arenaPanel(issue: (command: BattleCommand) => void) {
  const dialog = byId<HTMLDialogElement>('battle')
  const arena = byId('arena')
  const enter = byId('direct-battle')
  const secondary = byId('arena-secondary')
  const help = byId<HTMLDialogElement>('arena-guide')
  const confirm = byId<HTMLDialogElement>('auto-confirm')
  const message = byId('arena-message')
  const buttons = skills.map(skill => {
    const button = byId('skills').querySelector<HTMLButtonElement>('[data-skill="' + skill + '"]')!
    button.onclick = () => propose({ ...order, skill })
    return { button, skill }
  })
  let player: Army = defaultPlayer
  const field = arenaField((side, id) => {
    propose(side === player ? { ...order, source: id } : { ...order, target: id })
  })
  let current: Battle | null = null
  let board: Board | null = null
  let order: Order
  let firing = false

  function propose(choice: Order) {
    if (firing || !board || !current) return
    const round = exchange(board, choice)
    if (!round) return
    order = choice
    for (const { button, skill } of buttons) {
      button.disabled = skill !== 'salvo' && !board[seatOf(player, board)].reserve
      button.setAttribute('aria-pressed', String(skill === order.skill))
    }
    byId('reserve-note').textContent = !board[seatOf(player, board)].reserve ? 'Reserve verbraucht · Salve frei'
      : order.skill === 'guard' ? 'Reserve · blockiert den Gegentreffer'
      : order.skill === 'boost' ? 'Impuls · +' + boostPower + ' je eingesetzter Einheit'
      : '1 Reserve für Impuls oder Schutz'
    strike(byId('own-strike'), player, round[seatOf(player, board)])
    const enemy = board.rival
    strike(byId('enemy-strike'), enemy, round[seatOf(enemy, board)])
    field.show(current, board, round)
  }

  function showField(active: boolean) {
    dialog.classList.toggle('direct', active)
    dialog.setAttribute('aria-labelledby', active ? 'arena-title' : 'battle-title')
    dialog.setAttribute('aria-describedby', active ? 'arena-message' : 'battle-text report-landing report-support')
    arena.hidden = !active
    dialog.scrollTop = 0
    if (!active) {
      field.clear()
      board = null
    }
  }

  function start(battle: Battle) {
    const match = replay(battle, player)
    if (!match || match.verdict) return
    board = match.board
    const own = seatOf(player, board), foe = seatOf(board.rival, board)
    const last = match.rounds.at(-1)
    showField(true)
    const title = byId('arena-title')
    title.textContent = worlds[battle.planet].name + (battle.kind === 'orbit' ? ' · Orbit' : ' · Boden')
    byId('arena-round').textContent = 'Runde ' + (match.rounds.length + 1) + '/' + roundLimit
    byId('own-hp').textContent = strength(board[own]) + ' LP'
    byId('enemy-hp').textContent = strength(board[foe]) + ' LP'
    secondary.textContent = last ? 'Rest auto' : 'Zurück'
    message.textContent = last ? 'Zuletzt ' + last[own].damage + ' LP ausgeteilt · ' + last[foe].damage + ' erlitten'
      : 'Links Einheit wählen · rechts Ziel'
    propose(chooseShot(player, board[own], board[foe], false))
    title.focus({ preventScroll: true })
  }

  function display(battle: Battle | null) {
    if (battle?.orders && !battle.report) start(battle)
    else {
      showField(false)
      if (battle) byId('battle-title').focus({ preventScroll: true })
    }
  }

  // The dispatcher has already applied and saved the turn before the first frame.
  // Never rely on animation frames to release the input lock in a background tab.
  function animate() {
    arena.inert = true
    const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const begin = performance.now()
    const duration = motion ? 780 : 320
    let frame = 0
    function step(time: number) {
      const t = Math.max(0, Math.min(1, (time - begin) / duration))
      field.animate(t)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    if (motion) frame = requestAnimationFrame(step)
    window.setTimeout(() => {
      cancelAnimationFrame(frame)
      firing = arena.inert = false
      display(current)
    }, duration)
  }

  enter.onclick = () => {
    if (current && !current.report) start(current)
  }
  secondary.onclick = () => {
    if (firing) return
    if (current?.orders) confirm.showModal()
    else {
      showField(false)
      enter.focus({ preventScroll: true })
    }
  }
  byId('arena-help').onclick = () => {
    byId('arena-export-status').textContent = ''
    help.showModal()
    help.scrollTop = 0
  }
  byId('guide-close').onclick = () => help.close()
  byId('keep-playing').onclick = () => confirm.close()
  byId('auto-accept').onclick = () => {
    if (!confirm.open || !current?.orders) return
    confirm.close()
    issue({ type: 'resolveBattle', id: current.id })
  }
  byId('play-round').onclick = () => {
    if (!current || !board || firing || current.report) return
    const before = current
    firing = true
    issue({ type: 'playRound', id: current.id, turn: (current.orders?.length ?? 0) + 1, order })
    if (before === current) {
      firing = false
      message.textContent = 'Wahl ungültig. Bitte neu wählen.'
    }
  }

  function refresh(battle: Battle | null, commander: Army) {
    player = commander
    current = battle
    enter.hidden = !battle || !!battle.report || !canDirect(battle)
    byId('resolve-label').textContent = enter.hidden ? 'Gefecht auswerten' : 'Automatisch'
    byId('resolve-battle').setAttribute('aria-label', enter.hidden ? 'Gefecht auswerten' : 'Gefecht automatisch auswerten')
    if (firing) animate()
    else display(battle)
  }
  return { refresh }
}
