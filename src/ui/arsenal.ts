import { activeArmies, packs, playerOf } from '../data/addons/registry'
import type { GameState } from '../sim/state'
import { classArt } from '../assets/sprites/classes'
import { bonus, classIds, classNames, unitStats, type Army, type ClassId } from '../data/classes'
import { byId } from './dom'
import { factionTag } from './forces'

export function unitArt(side: Army, id: ClassId) {
  const image = new Image()
  image.alt = ''
  image.className = 'unit-art'
  image.setAttribute('src', classArt[packs[side].art][id])
  return image
}

function design(side: Army, id: ClassId) {
  const card = document.createElement('article')
  card.className = 'design ' + side
  const data = unitStats(side, id)
  const info = document.createElement('div')
  const heading = document.createElement('strong')
  heading.textContent = data.name
  const category = document.createElement('span')
  category.textContent = classNames[id] + ' · Stärke ' + data.power
  const price = document.createElement('small')
  price.textContent = data.cost + ' Req. · ' + data.ticks + ' Ticks'
  const counter = document.createElement('p')
  counter.textContent = data.weapon + ' +' + bonus + ' gegen ' + classNames[data.strong]
  const threat = document.createElement('p')
  threat.textContent = 'Gefährdet durch ' + classNames[data.weak]
  info.append(category, heading, price)
  card.append(unitArt(side, id), info, counter, threat)
  return card
}

export function mountArsenal(state: GameState) {
  const list = byId('class-cards')
  const tabs = byId('class-sides')
  const select = (side: Army) => {
    for (const button of tabs.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.army === side))
    }
    list.replaceChildren(...classIds.map(id => design(side, id)))
  }
  tabs.replaceChildren()
  for (const side of activeArmies(state)) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.army = side
    button.append(factionTag(side))
    button.onclick = () => select(side)
    tabs.append(button)
  }
  select(playerOf(state))
}
