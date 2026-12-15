import { planetArt } from '../assets/sprites/planets'
import type { PlanetId } from '../data/sector'

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, style = '', text = '') {
  const node = document.createElement(tag)
  if (style) node.className = style
  if (text) node.textContent = text
  return node
}

export function link(label: string, press: () => void, style = '') {
  const node = el('button', style, label)
  node.type = 'button'
  node.onclick = press
  return node
}

export function globe(id: PlanetId) {
  const art = new Image()
  art.alt = ''
  art.setAttribute('src', planetArt[id])
  art.className = 'folio-globe'
  return art
}
