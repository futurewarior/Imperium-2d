# Imperium 2D

[v2.0.1 im Browser spielen](https://futurewarior.github.io/Imperium-2d/v2.0.1/) · [Aktuelle Hauptversion](https://futurewarior.github.io/Imperium-2d/) · [Offline-Ausgabe in GitHub Actions](https://github.com/futurewarior/Imperium-2d/actions/workflows/build-and-deploy.yml)

Der Handytest unter `/v2.0.1/` hat einen eigenen automatischen Spielstand. Die Kampagne der Hauptversion bleibt beim Testen erhalten.

Die Sternenkarte entsteht in Canvas 2D. Das Spiel erzeugt Nebel und Sterne lokal. 28 eingebettete Blender-Renderings zeigen alle acht Welten sowie Schiffe, Bodentrupps und Garnisonen von Imperium und Chaos. Spielen und Bauen benötigen weder Blender noch einen externen Mediendienst.

## Grafik-Update · v2.0.1

„Einheiten & Konter“ und die Bauliste zeigen die zwölf neuen Klassenporträts für Imperium und Chaos. Auf 320 bis 430 Pixel breiten Bildschirmen können lange Klassennamen und Konterhinweise in der Einheitenliste umbrechen. Speicherformat v4 und Pausenverhalten bleiben unverändert.

## Phase 2 · Paket A · v2.0.0

Die **Werft** baut drei Schiffsklassen. Die **Garnison** rekrutiert drei Truppentypen. Unter „Einheiten & Konter“ im Spielmenü kannst du die Modelle, Kosten, Bauzeiten und Waffen beider Seiten vergleichen. Chaos baut die Verteidigung von Moros ab Tick 30 mit einem eigenen Vorrat von 232 Requisition auf.

| Einsatz | Klasse | Imperium | Chaos | Stärke | Kontert | Schwäche |
| --- | --- | --- | --- | ---: | --- | --- |
| Orbit | Fregatte | Lichtfalke | Dorn | 2 | Schlachtschiff | Kreuzer |
| Orbit | Kreuzer | Aurelia | Nachtwind | 3 | Fregatte | Schlachtschiff |
| Orbit | Schlachtschiff | Bastion | Abgrund | 4 | Kreuzer | Fregatte |
| Boden | Infanterie | Legionäre | Aschenbund | 2 | Läufer | Elite |
| Boden | Elite | Goldene Wacht | Blutgarde | 3 | Infanterie | Läufer |
| Boden | Läufer | Koloss | Malmer | 4 | Elite | Infanterie |

Ein passendes Konterpaar bringt **drei Zusatzpunkte**. Zwei Fregatten gegen ein Schlachtschiff haben zusammen vier Basispunkte und erhalten einmal drei Punkte für das eine Ziel. Die höhere Summe gewinnt. Bei Gleichstand siegt im Orbit der Angreifer und am Boden die Verteidigung. Die unterlegene Seite verliert alle eingesetzten Einheiten. Für die Verluste des Siegers multipliziert das Spiel seine Einheitenzahl mit den gegnerischen Punkten, teilt durch die eigenen Punkte und rundet ab. Mindestens eine Einheit bleibt erhalten, die schwersten zuerst.

„Konter“ zeigt in der Route, bei der Landungsprüfung und im Gefecht die aktuellen Kräfte und jeden Bonus. In der Route kannst du zwischen Orbit und Boden wechseln. Der Bericht hält die ursprüngliche Aufstellung und die Verluste je Klasse fest. Die Vorschau erteilt keine Befehle und verändert den Pausenstatus nicht.

### Testpartie über Silex

1. Sichere deine laufende Partie per JSON-Export und lade den [Testspielstand](tests/fixtures/paket-a.json) über das Spielmenü. Die Datei stammt aus einer [regulär gespielten Kampagne](tests/scenario.ts).
2. Verlege die Flotte von Asterion nach Silex. Wähle „Alle“ und nimm eine Infanterie wieder heraus. Eine Infanterie, zwei Elite-Trupps und ein Läufer reisen mit. Starte die Zeit und pausiere nach der Ankunft nach sieben Sekunden bei 1×.
3. Wähle Silex und verlege nach Moros. Prüfe unter „Konter“ den Orbit mit 18 zu 18 und den Boden mit 21 zu 18 Punkten. Sende die Flotte und setze die Zeit fort. Nach zehn Sekunden bei 1× pausiert der Orbitkontakt automatisch.
4. Werte das Gefecht aus. Ein Schlachtschiff bleibt übrig. Chaos hält den Boden. Über „Bericht schließen & prüfen“ kannst du die Landung starten. Nach der Auswertung hält ein imperialer Läufer Moros.
5. Lade zum Vergleich denselben Spielstand und lass zusätzlich einen Elite-Trupp auf Asterion. Der Orbit bleibt gleich, aber bei 18 zu 18 Punkten hält Chaos den Boden.

Spielstände der Formate v1 bis v3 werden beim Laden in **v4** übernommen. Bisherige Schiffe zählen als Fregatten und Bodentrupps als Infanterie. V4 speichert die Klassen in der Warteschlange, am Boden, in Flügen, im Orbit, in der Vorschau und im Gefechtsbericht. Behalte einen Export des alten Formats, wenn du weiter mit v1.x spielen willst.

## Sektorkampagne

Unter „Info & Routen“ lassen sich alle acht Welten in Großansicht durchblättern. Helion trägt ein Ringsystem, Nivis einen zerbrochenen Eispanzer. Karth ist an den beleuchteten Industriebezirken zu erkennen, Lyra am Flussnetz, Silex am Canyon und Moros am violetten Sturmauge. Bei einer Eroberung bleibt das Planetenbild erhalten. Farbe und Symbol zeigen den aktuellen Besitz an.

„Info & Routen“ zeigt die stationierten Truppen und fertigen Garnisonen unabhängig von der Flotte im Orbit. Die Zahl neben dem Trupp gibt die Stückzahl an. Eine Garnison ist ein Gebäude und zählt bei einer Landung nicht als zusätzlicher Trupp. Der Bericht zeigt die Überlebenden und den neuen Bodenbesitz.

Unter „Flotten“ steht die nächste Ankunft ganz oben. Bei gleicher Ankunftszeit entscheidet die Flugnummer. Zum Vergleich in Pause zuerst von Karth nach Lyra starten und dann von Asterion einen Trupp nach Helion mitnehmen. Der Flug nach Helion steht mit 8 Sekunden vor dem nach Lyra mit 10 Sekunden. Bei 2× halbiert sich die angezeigte Restzeit. Erst „Fortsetzen“ bewegt die Schiffe. Tippe auf einen Flug, um den Zielplaneten auf der Karte zu zentrieren.

Die Vorschau beim Verlegen vergleicht deine Kräfte links mit den bekannten Gegnern rechts. Ändere die Beladung je Truppentyp und beobachte die Prognose. Die Vorschau zählt die geplante Flotte und bereits am Ziel eingetroffene Kräfte. Weitere Ankünfte und Bauabschlüsse können die Lage verändern.

Die Zahl am Reiter „Flotten“ zählt laufende Flüge und eigene Orbits über fremden oder neutralen Welten. Auch nach einer gescheiterten Landung bleiben die Schiffe hier auffindbar. Tippe auf den Planetennamen für die Karte oder auf „Prüfen“ für die Landungsvorschau. Mit den Pfeilen wechselst du zwischen gehaltenen Orbits.

„Bei Landung jetzt“ zeigt, wer mit wie vielen Trupps den Boden halten würde. Die Vorschau zählt nur bereits eingetroffene Kräfte. Erst „Landung starten“ öffnet das Gefecht, „Gefecht auswerten“ entscheidet es.

**Verstärkung vor der Landung.** Wenn Trupps fehlen, nennt der Bericht die nächste eigene Flotte mit Trupps im Anflug oder die kürzeste verfügbare direkte Route. „+1 · 7 s“ im Flottenreiter bedeutet, dass der nächste Transport bei aktuellem Tempo noch sieben Sekunden Flugzeit hat und einen Trupp bringt. In der Pause bleibt die Restzeit stehen.

„Bericht schließen & prüfen“ öffnet die Verstärkung direkt beim betroffenen Planeten. Die Partie bleibt pausiert. Auf der Karte erreichst du dieselbe Ansicht neben „Landung starten“. Jede direkte Route zeigt das Kräfteverhältnis mit der vorgeschlagenen Flotte und den derzeitigen Trupps im Orbit. „Route prüfen“ öffnet die Verlegung. Bereits eingeschiffte Trupps reisen mit. Die zusätzliche Beladung kannst du ändern.

Erst „Flotte senden“ erteilt den Auftrag. Nach Senden oder Abbrechen kehrst du zur Verstärkung am Ziel zurück. Ein Zielwechsel oder das Laden einer gespeicherten Vorschau führt zur normalen Verlegung.

Unter „Im Anflug“ siehst du die verbleibende Flugzeit und den frühesten Vorteil am Boden bei unveränderter Verteidigung. Gleichzeitige Transporte zählen zusammen. Erreicht Chaos den Orbit vorher oder gleichzeitig, warnt die Vorschau vor dem Feindkontakt. Nach der Ankunft kannst du bei einem Vorteil direkt „Landung starten“ wählen. „Gefecht auswerten“ bleibt ein eigener Schritt. Die Karte erlaubt weiterhin eine riskante Landung.

Zum Ausprobieren schicke je einen Trupp von Asterion nach Helion und von Karth nach Lyra. Lass nach beiden Ankünften nur die Flotte von Helion nach Varkos weiterfliegen. Nach dem Orbitgefecht kannst du die Verstärkung aus Lyra prüfen. Mit dem zweiten Trupp steigt das Kräfteverhältnis am Boden nach sieben Sekunden bei 1× von 1:1 auf 2:1.

Im Gefechtsbericht markieren Krone und „Sieg“ die siegreiche Seite. Die Balken zeigen, welcher Anteil der Schiffe oder Bodentrupps übrig ist. Gehen im Orbit mit den Schiffen auch Trupps verloren, erscheint ihr Verlust in einer eigenen Zeile mit Fraktionssymbol. Darunter stehen die aktuellen Truppenzahlen im Orbit und am Boden. Eine fertige Garnison wechselt erst nach einer erfolgreichen Landung den Besitzer. Der Bericht lässt sich auch aus Spielständen im Format v3 öffnen.

Bei mehreren gleichzeitigen Kontakten zeigt „Weiter“ das nächste Gefecht. „Zur Karte“ zentriert nach dem letzten Bericht den betroffenen Planeten. Die Partie bleibt pausiert, bis du sie bewusst fortsetzt.

„Meldungen“ öffnet die letzten 64 Einträge. Filtere nach „Gefechte“, „Flotten“ oder „Ausbau“. Beim Nachlesen bleibt die Leseposition erhalten, wenn neue Meldungen eintreffen. Ein Tipp auf einen Eintrag zentriert den Planeten bei 150 % Zoom, bei einem Abflug den Zielplaneten. Der Fokus bleibt beim Drehen des Geräts erhalten, bis du die Karte selbst verschiebst, zoomst oder eine andere Welt auswählst. Die Spielzeit behält ihren bisherigen Status. Während einer offenen Verlegung kannst du das Log lesen. Bestätige die Route oder brich sie ab, um wieder Planeten aus dem Log auszuwählen.

## Grafiken und Medien

| Ort | Inhalt | Im Spiel |
| --- | --- | --- |
| [src/render](src/render/) | Sternenhimmel, Planeten, Routen, Markierungen und Flottenebene | Als Code eingebettet |
| [src/assets/sprites](src/assets/sprites/) | 28 transparente WebP-Grafiken | Als Daten-URLs eingebettet |
| [scripts/blender](scripts/blender/) | Modellierung, Kamera, Licht und Export | Ausgeschlossen |
| [media/blender](media/blender/) | Lokale Szenen und ungekürzte Renderausgaben | Ausgeschlossen |
| [media/trailers](media/trailers/) | Externe Clips, Schnittprojekte und Trailer | Ausgeschlossen |

Die Produktionsordner enthalten im Repository nur ihre Anleitungen. Der Build weist Imports aus `media/` und typische Video- und Quelldateien zurück. `check:bundle` prüft, dass jede Spielgrafik genau einmal vollständig enthalten ist, und erkennt ausgelagerte Ressourcen sowie eingebettete Audio- oder Videomedien.

## Offline-Ausgabe prüfen

Mit der Node-Version aus `.nvmrc` ausführen. Für die einmalige Einrichtung werden die Pakete und Chromium heruntergeladen.

```sh
npm ci
npx playwright install --only-shell chromium
npm run verify
npm run package:artifacts
```

Playwright testet die einzelne HTML-Datei über `file://` ohne Netzwerk. Das Packaging vergleicht den SHA-256-Wert von `dist-pages/index.html` und `dist-offline/imperium-2d.html` mit dem geprüften Build. Für die manuelle Abnahme reicht die Offline-Datei in einem leeren Ordner.
