export const phenomena = {
  gale: { name: 'Schwarze Ätherböe', symbol: '≋', color: '#cfadff',
    effect: 'Funkschatten verbirgt ferne Truppenstärken. Neue Flüge von und nach dieser Welt dauern 1 Tick länger.' },
  pressure: { name: 'Schmelzsturm', symbol: '△', color: '#ffac72',
    effect: 'Der Bau von Läufern und der Ausbau auf Stufe II/III dauern 2 Ticks länger. Reparaturen ab Stufe II dauern 1 Tick länger. Das gilt nur für neue Aufträge vor Ort.' },
  drift: { name: 'Treibgut-Drift', symbol: '◇', color: '#60e1d9',
    effect: 'Sichere den Orbit. Die Bergung dauert 3 Ticks und muss vor Ablauf der Drift abgeschlossen sein.' },
} as const
export const galeSites = ['helion', 'nivis'] as const
export const pressureSites = ['moros', 'nivis', 'silex'] as const
export type Phenomenon = keyof typeof phenomena
export const warningLead = 10
export const phaseLength = 20
export const firstStorm = 30
