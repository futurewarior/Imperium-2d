import type { FactionPack, Campaign } from './contract'

const salvage = {
  moros: { name: 'Presshöfe', tithe: 4, products: ['troop', 'walker'], reduction: 2 },
  helion: { name: 'Wrackzoll', tithe: 6, products: ['ship', 'cruiser'], reduction: 1 },
  nivis: { name: 'Kaltguss', tithe: 4, products: ['cruiser', 'battleship'], reduction: 3 },
  lyra: { name: 'Eidgruben', tithe: 3, products: ['elite'], reduction: 4 },
  silex: { name: 'Sandpressen', tithe: 5, products: ['garrison', 'walker'], reduction: 3 },
  karth: { name: 'Rumpfmarkt', tithe: 4, products: ['ship', 'battleship'], reduction: 2 },
} as const satisfies Partial<Campaign['sites']>

// The rivet in the jaws is a crew's claim on a wreck.
export const klans = {
  id: 'pack-klans', rival: 'imperium', seat: 'chaos', art: 'klans',
  identity: { name: 'Nietklans von Vespera', short: 'Nietklans', color: '#70efb0' },
  forts: { orbit: 'Kralle & Schrottgeschütz', ground: 'Kaltguss-Bollwerk' },
  emblem: 'M1 4L8 1V6L5 8L6 13L12 17L18 13L19 8L16 6V1L23 4V12L20 17L15 20V23H9V20L4 17L1 12ZM12 5L16 8V12L12 15L8 12V8Z',
  banner: 'Das Recht der Wracks',
  briefing: 'Zwei Garnisonen, keine Werft. Die Kielbrecher auf Varkos sparen beim Bau deiner ersten Werft drei Ticks.',
  control: 'Die Nietklans halten den Boden nicht.',
  noFleet: 'Keine Klanschiffe im Orbit.',
  article: 'Der Bund der Nietklans',
  citadel: 'Fluttürme',
  units: {
    ship: { name: 'Beißkiel', weapon: 'Kielzange', cost: 24, ticks: 5 },
    cruiser: { name: 'Lastkran', weapon: 'Schleppfeld', cost: 46, ticks: 9 },
    battleship: { name: 'Hochofen', weapon: 'Schlackeflut', cost: 70, ticks: 14 },
    troop: { name: 'Klauber', weapon: 'Funkenregen', cost: 16, ticks: 4 },
    elite: { name: 'Pfandwacht', weapon: 'Brechhammer', cost: 30, ticks: 8 },
    walker: { name: 'Kesselgänger', weapon: 'Glutstempel', cost: 44, ticks: 10 },
  },
  sites: {
    asterion: null,
    varkos: { name: 'Kielbrecher', forts: ['orbit'], tithe: 3, products: ['shipyard'], reduction: 3 },
    ...salvage,
  },
  codex: {
    title: 'Nietklans von Vespera',
    story: 'Auf dem ersten Wrack fanden die Bergleute noch hundert Atemzüge Luft. Sie verkauften neunzig. Aus dem Erlös kauften sie den Mond, von dem die Rettung hätte kommen sollen. Seither zählt im Bund jede Schuld bis zum letzten Atemzug.',
    rule: 'Du hältst Varkos und Moros. Bau auf Varkos eine Werft und hol dir Helions Wrackzoll. Asterion fällt erst mit der Landung.',
    rivalRule: 'Auf Moros rüsten die Klans ihre Garnison zur Werftwelt auf. Ab Tick 80 können ihre Beißkiele über Nivis nach Asterion vorstoßen.',
  },
  alternate: {
    seat: 'imperium', rival: 'chaos',
    banner: 'Die Flotte der Schuldner',
    briefing: 'In Karth liegt die einzige Werft. Die Schuldhallen auf Asterion sparen drei Ticks beim Bau deiner Garnison.',
    citadel: 'Zitadelle',
    sites: {
      ...salvage, varkos: null,
      asterion: { name: 'Schuldhallen', forts: ['ground'], tithe: 3, products: ['garrison'], reduction: 3 },
    },
    codex: {
      rule: 'Du hältst Asterion und Karth. Nutze den Rumpfmarkt für frühe Beißkiele. Hinter Nivis liegt die Zitadelle von Varkos.',
      rivalRule: 'Auf Karth läuft die Werft der Klans. Ab Tick 80 können ihre Beißkiele von Asterion über Nivis nach Varkos vorstoßen.',
    },
  },
  stories: {
    ship: 'Auf jedes geborgene Deck schlägt die Mannschaft einen grünen Niet. Der Beißkiel trägt inzwischen drei übereinanderliegende Namen.',
    cruiser: 'Im Schatten des Lastkrans verstummen die Lotsen. Sein Schleppfeld zieht noch die kleinen Begleitschiffe aus dem Takt ihrer Uhren.',
    battleship: 'Die Gießer schließen die Ofentore, wenn ein Kreuzer am Horizont steht. Das letzte Mal schmolzen im Unterdeck sogar die Namensschilder.',
    troop: 'Ein Klauber bekommt für die erste Schicht einen Sack, eine Maske und die Schulden seines Vorgängers. Manchmal passt die Maske.',
    elite: 'Unter dem grünen Wimpel der Pfandwacht hängt ein leerer Helm. Wer die Schicht überlebt, darf seinen Namen hineinritzen.',
    walker: 'Ein Kesselgänger verbrennt im Marsch das Dorf, das er gestern zerlegte. Seine beiden Fußabdrücke bleiben bis zum Morgen rot.',
  },
} as const satisfies FactionPack
