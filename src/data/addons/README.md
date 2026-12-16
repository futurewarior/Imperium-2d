# Lokale Fraktionspakete

Ein Paket ist eine lokale TypeScript-Datei mit den Daten aus [FactionPack](contract.ts). Die Registrierung findet beim Bauen statt. Die HTML-Datei enthält alle Pakete. Ein Spielstand enthält nur Kennungen und den Spielzustand. Er kann keinen Code und keine neuen Regeln laden.

Das erste vollständige Beispiel ist [klans.ts](klans.ts). Das Paket registriert die Nietklans einmal als `pack-klans`. Beide Kampagnen und die beiden Rollen als KI-Gegner greifen auf dieselben sechs Modelle zu.

## Festungen ab v2.7.0

Das Pflichtfeld `forts` enthält `orbit` und `ground` mit den lokalen Anzeigenamen. Eine Spezialisierung kann über das optionale Array `forts` eine oder beide Ebenen beschleunigen. Die Werte für Kosten, LP, Unterstützung und Reparatur liegen in [defenses.ts](../defenses.ts). Die fraktionsfarbigen Siegel entstehen lokal im Canvas.

## Eine Variante anlegen

1. Lege neben [chaos.ts](chaos.ts) und [imperium.ts](imperium.ts) eine Datei an, zum Beispiel `probe.ts`. Diese kleine Testvariante erbt bewusst die restlichen Texte, Werte und Bilder des Chaos. Für eine eigenständige Fraktion alle geerbten Angaben prüfen und ersetzen.
2. Importiere die Variante in [registry.ts](registry.ts) mit `import { probe } from './probe'` und trage sie einmal in `register([imperium, chaos, klans, probe])` ein.
3. Führe `npm run verify` aus. Wähle die Variante im Spiel. Prüfe Startwelten, Baupreis, Doktrin und Kodex. Sende eine Flotte und lade die Partie per JSON wieder. Die Kennung muss über den gesamten Ablauf erhalten bleiben.

```ts
import type { FactionPack } from './contract'
import { chaos } from './chaos'

export const probe = {
  ...chaos,
  id: 'pack-probe',
  identity: { short: 'Wacht', name: 'Wacht von Vespera', color: '#b5db78' },
  emblem: 'M1 1L12 23L23 1Z',
  banner: 'Die dritte Wacht',
  units: { ...chaos.units, ship: { ...chaos.units.ship, name: 'Zinnläufer', cost: 31 } },
  stories: { ...chaos.stories, ship: 'Über den Gruben weht das Siegel der Wacht.' },
  sites: { ...chaos.sites, varkos: { ...chaos.sites.varkos, name: 'Zinnwerk' } },
  codex: { ...chaos.codex, title: 'Die dritte Wacht' },
} as const satisfies FactionPack
```

## Was das Paket festlegt

- **Kennung und Gegner.** Neue Kennungen beginnen mit `pack-`, danach folgt ein Kleinbuchstabe. Weitere Kleinbuchstaben, Ziffern und Bindestriche sind erlaubt. Vergib jede Kennung nur einmal. Über `rival` verweist die Fraktion auf einen registrierten Gegner der anderen Startposition.
- **Darstellung.** Wähle eindeutige Namen, ein kurzes Kürzel, eine sechsstellige Hex-Farbe und einen SVG-Pfad für ein Wappen im Raster 24 × 24. Prüfe den Kontrast und die Lesbarkeit auf einem schmalen Bildschirm. `art` wählt den Bildsatz `imperium`, `chaos` oder `klans` unabhängig von der Position. Für eigene Renderings ergänze `artIds` in [contract.ts](contract.ts), die drei [Bildtabellen](../../assets/sprites/), die Dekodierung in [sprites.ts](../../render/sprites.ts) und die [Paketprüfung](../../../scripts/check-bundle.mjs).
- **Welten.** `seat` gibt die Startposition mit Hauptwelt und zweiter Welt an. `imperium` startet auf Asterion und Karth, `chaos` auf Varkos und Moros. Trage unter `sites` für die gegnerische Hauptwelt `null` ein. Jede andere Welt braucht einen Namen, den täglichen Zehnt, betroffene Produkte und die Zeitersparnis in Ticks.
- **Einheiten.** Hinterlege für jede der drei Schiffsklassen und drei Bodenklassen Modellname, Bezeichnung des Angriffs, Kosten und Bauzeit ab zwei Ticks. Die sechs Klassen teilen sich die Konterregeln. Klassenstärken, Kapazitäten und Kartengeometrie bleiben für beide Seiten gleich.
- **Texte.** Hinterlege das Briefing, die Meldungen und die Bezeichnung des feindlichen Ziels. `codex.rule` beschreibt die eigene Seite, `codex.rivalRule` dieselbe Seite als Gegner. `stories` enthält je einen Text für jedes Modell.

## Gegnerwahl und zweiter Feldzug

`rival` gibt den Standardgegner an. Jede deklarierte Begegnung gilt in beiden Richtungen. Die Gegenseite muss daher keinen Verweis auf das neue Paket erhalten. Die optionale Eigenschaft `alternate` beschreibt einen zweiten Feldzug an der anderen Startposition mit einem anderen Gegner. Sie liefert die Werte aus `Campaign`, einschließlich eigener Doktrinen und Hinweisen im Kodex. Jeder Feldzug tritt gegen die reguläre Startposition seines Gegners an. Die Registrierung verwirft kollidierende Positionen und mehrdeutige Zuordnungen.

Für die Nietklans gegen das Imperium liefert `frontOf('pack-klans', state)` Varkos und Moros. Gegen Chaos liefert dieselbe Funktion Asterion und Karth. Nutze `campaignFor(side, state)` für die Regeln der jeweiligen Begegnung. Die [Paarungstests](../../../tests/pairings.test.ts) spielen Angriffe und Niederlagen für alle sechs Kombinationen durch.

## Grenzen und Speicherstände

Vespera spielt mit einer menschlichen und einer KI-Fraktion. Die Auswahl kann mehr als zwei Pakete enthalten. Weitere gleichzeitige Kriegsparteien, neue Klassenmechaniken oder zusätzliche Bildsätze benötigen eine Erweiterung des jeweiligen Systems.

Format v4 verwendet für die beiden Positionen weiterhin die Schlüssel `imperium` und `chaos` in den Beständen und der Fracht. `chaosOrders` zählt historische und neue KI-Aufträge unabhängig von der Spielerrolle. Über `playerOf`, `rivalOf`, `frontOf` und `seatOf` lassen sich die Rollen eindeutig zuordnen. Ohne `state.player` gilt das ursprüngliche Imperium. Ohne `state.rival` gilt der Standardgegner. Abweichende Paarungen speichern beide Kennungen. Halte veröffentlichte Kennungen, Gegner, Regeln und Kosten stabil. Neue Varianten erhalten eigene Kennungen, damit alte Spielstände reproduzierbar bleiben. Fehlende Pakete oder unpassende Fraktionskennungen werden beim Import abgewiesen.
