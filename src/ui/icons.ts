import { emblems } from '../render/marks'

const paths = {
  requisition: 'M12 2 22 7 12 12 2 7ZM2 12 12 17 22 12M2 17 12 22 22 17',
  left: 'M15 5 8 12 15 19',
  right: 'M9 5 16 12 9 19',
  up: 'M5 15 12 8 19 15',
  plus: 'M4 12H20M12 4V20',
  minus: 'M4 12H20',
  menu: 'M3 5H21M3 12H21M3 19H21',
  close: 'M5 5 19 19M5 19 19 5',
  target: 'M12 1V6M12 18V23M1 12H6M18 12H23M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3M12 9 15 12 12 15 9 12Z',
  frame: 'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M12 7 17 12 12 17 7 12Z',
  planet: 'M6 17A8 8 0 1 1 18 17A8 8 0 0 1 6 17M4 13Q-5 24 12 15T20 7',
  crown: 'M3 7 8 12 12 5 16 12 21 7 19 17H5ZM5 20H19',
}
const fills = { ...emblems, play: 'M6 3 21 12 6 21Z', pause: 'M5 4H10V20H5ZM14 4H19V20H14Z' }

type IconName = keyof typeof paths | keyof typeof fills

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  if (name in fills) {
    path.setAttribute('d', fills[name as keyof typeof fills])
    path.setAttribute('fill', 'currentColor')
    path.setAttribute('fill-rule', 'evenodd')
  } else {
    path.setAttribute('d', paths[name as keyof typeof paths])
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', 'currentColor')
    path.setAttribute('stroke-width', '1.65')
    path.setAttribute('stroke-linejoin', 'round')
    path.setAttribute('stroke-linecap', 'round')
  }
  svg.append(path)
  return svg
}

export function mountIcons(): void {
  for (const placeholder of document.querySelectorAll<HTMLElement>('[data-icon]')) {
    const name = placeholder.dataset.icon
    if (!name || !(name in fills || name in paths)) throw new Error('Unbekanntes Symbol: ' + name)
    placeholder.replaceChildren(icon(name as IconName))
  }
}
