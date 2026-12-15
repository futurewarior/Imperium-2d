import { emblems, seals } from '../render/marks'

const paths = {
  book: 'M12 6C9 4 5 4 2 4V19C6 19 9 19 12 21C15 19 18 19 22 19V4C18 4 15 4 12 6V21M6 9L9 10M15 10L18 9',
  inspect: 'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10ZM15 15L21 21',
  log: 'M6 3H21V21H3V3ZM7 8H8M12 8H17M7 12H8M12 12H17M7 16H8M12 16H17',
  upload: 'M12 16V3M6 9L12 3L18 9M3 16V21H21V16',
  save: 'M4 3H16L21 8V21H3V3ZM8 3V9H16V3M7 21V14H17V21',
  warning: 'M12 3L22 21H2ZM12 10V14M12 17V18',
  land: 'M12 2V15M6 9L12 15L18 9M3 16V21H21V16',
  battle: 'M2 3L7 4L19 16L16 19L4 7ZM14 21L21 14M18 18L22 22M14 7L17 4L22 3L20 8L17 11M10 15L6 19M3 14L10 21M6 18L2 22',
  shipyard: 'M3 19V9L8 4H16L21 9V19M1 20H23M7 17V10L12 7L17 10V17M9 17L12 11L15 17L12 15Z',
  garrison: 'M4 20V11L2 9V4H6V7H10V4H14V7H18V4H22V9L20 11V20M2 21H22M9 21V16L12 13L15 16V21M5 11H19',
  ship: 'M12 2L15 9L21 14V19L14 16L12 20L10 16L3 19V14L9 9ZM12 8V13M7 18V21M17 18V21',
  troop: 'M5 13V9A7 7 0 0 1 19 9V13M5 10H19M8 11V13L12 16L16 13V11M4 14V18L9 21V17M20 14V18L15 21V17M12 3V7M12 19V22',
  timer: 'M4 13A8 8 0 1 0 20 13A8 8 0 1 0 4 13M12 13L16 9M12 2V5M9 2H15M18 7L20 5',
  lock: 'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
  check: 'M4 12L9 17L20 6',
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
const fills = { ...emblems, ...seals, play: 'M6 3 21 12 6 21Z', pause: 'M5 4H10V20H5ZM14 4H19V20H14Z' }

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
