import { shadow } from '../sim/intel'
import { playerOf } from '../data/addons/registry'
import { productFor, productIds, products, starting, type StandardProduct, type ProductId } from '../data/production'
import { classNames, theatreOf, unitStats } from '../data/classes'
import { quantity } from '../sim/formations'
import { fleetAt, groundAt } from '../sim/orbit'
import { unitArt } from './arsenal'
import { planetIds, worlds, type Faction } from '../data/sector'
import { groundIcon, groundPortrait } from '../render/ground'
import { stationed } from '../render/groundForces'
import { outcome } from '../sim/campaign'
import { controlBlocker, isBuilding, occupiedSlots, orderBlocker, type Site } from '../sim/production'
import { jobDuration, quote } from '../sim/charters'
import type { GameState } from '../sim/state'
import { showForts } from './forts'
import { byId } from './dom'
import { troops } from './forces'
import { icon } from './icons'

function orderRow(id: StandardProduct, order: (id: ProductId) => void) {
  const product = products[id]
  const building = isBuilding(id)
  const verb = !building && theatreOf(id) === 'ground' ? 'Rekrutieren' : 'Bauen'
  const button = document.createElement('button')
  button.type = 'button'
  button.id = 'order-' + id
  button.className = 'product'
  button.setAttribute('aria-label', product.name + ' ' + verb.toLowerCase())
  button.onclick = () => order(id)

  const description = document.createElement('span')
  const stock = document.createElement('span')
  stock.id = 'stock-' + id
  stock.className = 'stock'
  const price = document.createElement('span')
  price.id = 'price-' + id
  price.className = 'price'
  const role = document.createElement('span')
  role.id = 'role-' + id
  role.className = 'unit-role'
  description.append(product.name, stock)
  if (!building) description.append(role)
  description.append(price)

  const action = document.createElement('span')
  action.className = 'order-action'
  action.id = 'action-' + id
  let illustration: Faction | undefined
  const picture = document.createElement('span')
  picture.className = 'product-art'
  if (building) picture.append(icon(id))
  button.append(picture, description, action)
  const inventory = building ? 'slots' : stock.id
  const hints = [price.id, inventory, action.id, 'control-reason']
  if (!building) hints.push(role.id)
  button.setAttribute('aria-describedby', hints.join(' '))
  byId(building ? 'buildings' : 'units').append(button)

  return (state: GameState) => {
    const site = state.production[state.selected]
    // Product illustrations indicate what can be ordered, independent of inventory.
    const owner = state.owners[state.selected]
    const side = owner === 'neutral' ? playerOf(state) : owner
    const design = productFor(side, id)
    const duration = owner === playerOf(state) ? quote(state, side, id, state.selected) : design.ticks
    price.classList.toggle('accelerated', duration < design.ticks)
    price.replaceChildren(icon('requisition'), design.cost + ' Req.', icon('timer'), duration + ' Ticks')
    // A neutral garrison uses the generic icon, neutral unit previews show the player's designs.
    const art = building ? owner : side
    if (illustration !== art) {
      if (!building) {
        const stats = unitStats(side, id)
        role.textContent = stats.power + ' Pkt. · kontert ' + classNames[stats.strong]
        picture.replaceChildren(unitArt(side, id))
        button.title = stats.name + ' · ' + stats.weapon + ' · Stärke ' + stats.power
      } else if (id === 'garrison') {
        picture.replaceChildren(owner === 'neutral' ? icon(id) : groundIcon(owner, id))
      }
      illustration = art
    }
    const blocker = orderBlocker(state, state.selected, id)
    button.disabled = blocker !== null
    if (!building) {
      const force = theatreOf(id) === 'orbit' ? fleetAt(state, state.selected, side) : groundAt(state, state.selected)
      stock.textContent = shadow(state, state.selected) ? '?' : '× ' + (owner === 'neutral' ? 0 : quantity(force, id))
    }
    if (building && site.buildings.includes(id)) {
      action.replaceChildren(icon('check'), 'Gebaut')
    } else if (building && site.queue.some(job => job.product === id)) {
      action.textContent = site.queue[0]?.product === id ? 'Beauftragt' : 'Vorgemerkt'
    } else if (controlBlocker(state, state.selected)) {
      action.replaceChildren(icon('lock'), 'Gesperrt')
    } else {
      action.textContent = blocker ?? verb
    }
  }
}

function showGround(state: GameState) {
  const force = shadow(state, state.selected) ? null : stationed(state, state.selected)
  byId('ground-panel').hidden = !force
  if (!force) return
  groundPortrait(byId('ground-art'), force)
  byId('ground-count').textContent = troops(force.troops)
  byId('ground-building').textContent = force.garrison ? 'Garnison gebaut' : 'Keine Garnison'
}

function showQueue(site: Site, state: GameState) {
  const [job, ...waiting] = site.queue
  byId('work').hidden = !job || state.owners[state.selected] !== playerOf(state)
  if (!job || state.owners[state.selected] !== playerOf(state)) return
  const product = products[job.product]
  const duration = jobDuration(state, playerOf(state), job)
  byId('active-job').textContent = product.name
  byId('work-status').textContent = outcome(state) ? 'Kampagne beendet' : state.paused ? 'Wartet auf Fortsetzen' : 'In Arbeit'
  byId('work-ticks').textContent = job.elapsedTicks + '/' + duration
  const bar = byId<HTMLProgressElement>('work-progress')
  bar.max = duration
  bar.value = job.elapsedTicks
  bar.setAttribute('aria-valuetext', job.elapsedTicks + ' von ' + duration + ' Ticks')
  byId('waiting').textContent = waiting.length
    ? 'Danach · ' + waiting.map(entry => products[entry.product].name + ' (' + jobDuration(state, playerOf(state), entry) + ' T.)').join(' → ')
    : ''
}

export function productionPanel(order: (id: ProductId) => void) {
  const rows = productIds.map(id => orderRow(id, order))
  const banner = byId('order-notice')
  let hide: number | undefined
  function notice(message: string) {
    window.clearTimeout(hide)
    banner.textContent = message
    hide = window.setTimeout(() => { banner.textContent = '' }, 3200)
  }

  function reportOrders(state: GameState, previous: GameState) {
    for (const id of planetIds) {
      if (state.owners[id] !== playerOf(state) || state.owners[id] !== previous.owners[id]) continue
      const before = previous.production[id].queue
      const after = state.production[id].queue
      const finished = before.length - after.length
      if (finished > 0 && state.battle?.report && !previous.battle?.report) {
        notice(worlds[id].name + ' · Verteidigungsauftrag durch Treffer abgebrochen')
      } else if (finished > 0) {
        const label = finished === 1 ? products[before[0]!.product].name : finished + ' Aufträge'
        notice(worlds[id].name + ' · ' + label + ' fertiggestellt')
      } else if (after.length > before.length) {
        const item = products[after[after.length - 1]!.product]
        notice(worlds[id].name + ' · ' + item.name + ' in Auftrag · −' + item.cost + ' Requisition')
      }
    }
  }

  function refresh(state: GameState, previous?: GameState) {
    const id = state.selected
    const site = state.production[id]
    if (previous && state.production !== previous.production) reportOrders(state, previous)
    const control = controlBlocker(state, id)
    const lastSite = previous?.selected === id ? previous.production[id] : undefined
    const weatherChange = !!state.expedition?.storms && state.ticks !== previous?.ticks
    if (weatherChange || site.buildings !== lastSite?.buildings || site.units.troop !== lastSite.units.troop || state.rosters[id].ground !== previous?.rosters[id].ground
      || state.owners[id] !== previous?.owners[id]) showGround(state)
    if (site !== lastSite || previous?.paused !== state.paused || previous.owners !== state.owners) {
      showQueue(site, state)
      const job = site.queue[0]
      byId('fold-action').textContent = job && !control
        ? products[job.product].name + ' · ' + job.elapsedTicks + '/' + jobDuration(state, playerOf(state), job)
        : control ? 'Details' : 'Ausbau'
    }

    // Tick progress alone does not affect the action buttons or inventory.
    if (!weatherChange && state.charters === previous?.charters && site.queue.length === lastSite?.queue.length && state.requisition === previous?.requisition
      && site.units.ship === lastSite.units.ship && site.units.troop === lastSite.units.troop
      && state.rosters[id] === previous.rosters[id] && state.owners === previous.owners
      && state.defenses === previous.defenses && state.battle === previous.battle) return
    showForts(state, order)
    byId('control-reason').textContent = control ?? ''
    const used = occupiedSlots(site)
    const slots = starting[id].slots
    byId('slots').textContent = used + '/' + slots + (used === slots ? ' · Kein Platz frei' : ' belegt')
    for (const update of rows) update(state)
  }

  return { refresh, notice }
}
