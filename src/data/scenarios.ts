import type { Army } from './addons/registry'
import type { PlanetId } from './atlas'

export const modes = ['free', 'heart', 'fire', 'salvage'] as const
export type Mode = typeof modes[number]
export type ScenarioId = Exclude<Mode, 'free'>
interface Mission {
  player: Army
  rival: Army
  name: string
  difficulty: number
  orders: string
  objective: string
  medals: readonly [string, string, string]
  focus: readonly PlanetId[]
}
export const scenarios = {
  heart: {
    player: 'imperium', rival: 'chaos', name: 'Operation Schwarzes Herz', difficulty: 3,
    orders: 'Die Fluttürme rufen zum letzten Feldzug. Karths Werft ist bereit. Öffne einen Korridor durch den Äther und brich die Zitadelle von Varkos.',
    objective: 'Sichere Asterion, Karth und entweder Helion oder Nivis für 10 Ticks. Halte den Korridor bis zur Landung auf Varkos.',
    medals: ['Eiserne Kette · Helion und Nivis halten', 'Verstummte Schmieden · Moros einnehmen', 'Ungebrochener Eid · Asterion mit Orbitalanlage II oder III halten'],
    focus: ['helion', 'nivis', 'karth'],
  },
  fire: {
    player: 'chaos', rival: 'imperium', name: 'Das Feuer von Moros', difficulty: 4,
    orders: 'Malakor hat die Stunde des gebrochenen Rings verkündet. Varkos und Moros stellen Truppen. Baue eine Werft und trage das Feuer bis nach Asterion.',
    objective: 'Halte Varkos. Sichere Karth oder beide Flanken auf Helion und Silex. Lande dann auf Asterion.',
    medals: ['Brennende Docks · Werft auf Moros', 'Geschlossener Ring · Karth, Helion und Silex halten', 'Asche über dem Eis · Frostchor auf Nivis'],
    focus: ['karth', 'helion', 'silex'],
  },
  salvage: {
    player: 'pack-klans', rival: 'imperium', name: 'Die Große Bergung', difficulty: 4,
    orders: 'Brok Eisenkiefer fordert das größte Bergungsrecht Vesperas. Von Varkos und Moros aus beanspruchst du drei Wrackgürtel. Du beginnst ohne Werft.',
    objective: 'Halte Varkos. Sichere Nivis, Silex und Helion, zwei Werften (eine dort) und +19 pro Tag. Gewinne nach 20 Ticks oder vorher durch Landung auf Asterion bei erfüllten Vorgaben.',
    medals: ['Kaltgussmonopol · Kaltguss auf Nivis', 'Eiserner Gürtel · Orbitalanlagen in allen drei Zonen', 'Große Flotte · 3 Kreuzer oder Schlachtschiffe'],
    focus: ['nivis', 'silex', 'helion'],
  },
} as const satisfies Record<ScenarioId, Mission>
export const modeName = (id: Mode) => id === 'free' ? 'Freies Gefecht' : scenarios[id].name
