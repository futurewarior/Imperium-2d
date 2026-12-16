export const phenomena = {
  gale: { name: 'Schwarze Ätherböe', symbol: '≋', color: '#cfadff',
    effect: 'Funkschatten verbirgt ferne Truppenstärken. Neue Flüge von und nach dieser Welt brauchen 1 Tick länger.' },
  pressure: { name: 'Schmelzsturm', symbol: '△', color: '#ffac72',
    effect: 'Druckspitzen vor Ort. Neue Läufer und Ausbau auf II/III +2 Ticks. Reparaturen ab II +1 Tick.' },
  drift: { name: 'Treibgut-Drift', symbol: '◇', color: '#60e1d9',
    effect: 'Sichere den Orbit. Die Bergung dauert 3 Ticks und muss vor Ablauf der Drift abgeschlossen sein.' },
} as const
export const galeSites = ['helion', 'nivis'] as const
export const pressureSites = ['moros', 'nivis', 'silex'] as const
export type Phenomenon = keyof typeof phenomena
export const warningLead = 10
export const phaseLength = 20
export const firstStorm = 30
