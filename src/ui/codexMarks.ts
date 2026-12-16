import type { Subject } from '../data/codexIndex'

type Motif = Extract<Subject, { kind: 'Grenzraum' }>['motif']
type Mark = { ink: string, shadow: string, outline: string, light: string, etching: string }

// Archive-only heraldry. Neither campaign identities nor unit sprites are allocated here.
const marks: Record<Motif, Mark> = {
  shell: {
    ink: '#f3bd83', shadow: '#673c35',
    outline: 'M48 9 67 22 75 40 86 31 79 56 65 67 61 80 48 89 35 80 31 67 17 56 10 31 21 40 29 22Z',
    light: 'M48 10 46 36 23 43 31 23ZM50 42 74 48 63 60 50 54ZM33 65 46 61 46 82 37 76Z',
    etching: 'M48 10V86M19 43 48 36 77 43M25 51 48 44 71 51M30 65 48 57 66 65M26 21 18 10 19 29M70 21 78 10 77 29',
  },
  crystal: {
    ink: '#9ae9f6', shadow: '#264c69',
    outline: 'M48 5 64 36 48 90 32 36ZM24 35 12 27 16 53 34 71ZM72 35 84 27 80 53 62 71Z',
    light: 'M48 5V45L32 36ZM48 45 64 36 48 90ZM13 29 24 36 33 68ZM82 29 79 53 63 69Z',
    etching: 'M48 7V89M32 36 48 45 64 36M23 27Q25 20 33 15M63 15Q71 20 73 27M20 61Q25 72 35 77M61 77Q71 72 76 61',
  },
  flotilla: {
    ink: '#f2ce90', shadow: '#704b35',
    outline: 'M48 10 66 63 48 53 30 63ZM20 35 32 75 19 67 8 73ZM76 35 88 73 77 67 64 75Z',
    light: 'M48 10V53L30 63ZM20 35 19 67 8 73ZM76 35 77 67 64 75Z',
    etching: 'M48 16V52M39 59 42 74M57 59 54 74M48 64V87M20 74V81M76 74V81M26 25 36 15M60 15 70 25',
  },
  relic: {
    ink: '#d3c7f5', shadow: '#4c435e',
    outline: 'M48 7 82 26 82 67 48 88 14 67 14 26ZM48 23 28 34 28 59 48 71 68 59 68 34Z',
    light: 'M48 7 82 26 68 34 48 23 28 34 14 26ZM48 71 68 59 82 67 48 88ZM48 31 60 46 48 63 36 46Z',
    etching: 'M14 26 28 34M68 34 82 26M48 71V88M7 39V54M89 39V54M14 76 28 85M68 85 82 76',
  },
  ferrum: {
    ink: '#ffb57d', shadow: '#683b34',
    outline: 'M13 54 13 40 30 48 30 36 48 46 50 23 58 23 60 43 66 39 68 14 76 14 78 49 83 46 83 57A36 36 0 0 1 13 57Z',
    light: 'M19 57H77A30 30 0 0 1 19 57ZM50 30H58V36H50ZM68 21H76V26H68Z',
    etching: 'M18 45A31 31 0 0 1 47 17M25 34Q30 24 42 23M21 51H25M36 51H40M51 51H55M66 51H70M54 16 55 12M40 11 43 10',
  },
}

export function frontierMark(motif: Motif) {
  const shape = marks[motif]
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 96 96')
  svg.setAttribute('aria-hidden', 'true')
  svg.classList.add('codex-mark')
  svg.dataset.motif = motif
  function layer(d: string, fill: string, stroke = 'none') {
    const path = document.createElementNS(svg.namespaceURI, 'path')
    path.setAttribute('d', d)
    path.setAttribute('fill', fill)
    path.setAttribute('fill-rule', 'evenodd')
    path.setAttribute('stroke', stroke)
    path.setAttribute('stroke-width', '2.4')
    path.setAttribute('stroke-linejoin', 'round')
    svg.append(path)
  }
  layer(shape.outline, shape.shadow, shape.ink)
  layer(shape.light, shape.ink)
  layer(shape.etching, 'none', shape.ink)
  if (motif === 'ferrum') layer('M23 64H73M28 71H68M35 78H61M45 58 51 66 46 71 55 82', 'none', shape.shadow)
  return svg
}
