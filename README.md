# Imperium 2D

[Im Browser spielen](https://futurewarior.github.io/Imperium-2d/) · [Offline-Ausgabe in GitHub Actions](https://github.com/futurewarior/Imperium-2d/actions/workflows/build-and-deploy.yml)

Die Sternenkarte entsteht in Canvas 2D. Das Spiel erzeugt Nebel und Sterne lokal. 16 eingebettete Blender-Renderings zeigen alle acht Welten sowie Schiffe, Bodentrupps und Garnisonen von Imperium und Chaos. Spielen und Bauen benötigen weder Blender noch einen externen Mediendienst.

Unter „Info & Routen“ lassen sich alle acht Welten in Großansicht durchblättern. Helion trägt ein Ringsystem, Nivis einen zerbrochenen Eispanzer. Karth ist an den beleuchteten Industriebezirken zu erkennen, Lyra am Flussnetz, Silex am Canyon und Moros am violetten Sturmauge. Bei einer Eroberung bleibt das Planetenbild erhalten. Farbe und Symbol zeigen den aktuellen Besitz an.

„Info & Routen“ zeigt die stationierten Truppen und fertigen Garnisonen unabhängig von der Flotte im Orbit. Die Zahl neben dem Trupp gibt die Stärke an. Eine Garnison ist ein Gebäude und zählt bei einer Landung nicht als zusätzlicher Trupp. Der Bericht zeigt die Überlebenden und den neuen Bodenbesitz.

Unter „Flotten“ stehen alle laufenden Flüge mit Flugnummer, Fraktion, Start, Ziel, Ladung und Restzeit beim gewählten Tempo. Tippe auf einen Flug, um seinen Zielplaneten zu inspizieren. Beim Verlegen zeigt die Vorschau Orbitkontrolle, Bodenbesitz und bekannte Gegner getrennt. Zum Vergleich in Pause von Asterion einen Trupp nach Helion mitnehmen und von Karth ohne Trupp nach Lyra starten. Bei 2× halbiert sich die angezeigte Zeit. Erst „Fortsetzen“ bewegt die Schiffe.

Im Gefechtsbericht kennzeichnet „Sieg“ die siegreiche Seite. Beide Spalten zeigen die verbliebenen Einheiten und Verluste. Darunter stehen die aktuellen Truppenzahlen im Orbit und am Boden. Eine fertige Garnison wechselt erst nach einer erfolgreichen Landung den Besitzer. Der Bericht lässt sich auch aus Spielständen im Format v3 öffnen.

Öffne „Meldungen“ und tippe auf einen Eintrag. Die Karte zentriert den betroffenen Planeten bei 150 % Zoom. Bei einem Abflug ist das der Zielplanet. Die Spielzeit behält ihren bisherigen Status. Während einer offenen Verlegung kannst du das Log lesen. Bestätige die Route oder brich sie ab, um wieder Planeten aus dem Log auszuwählen.

## Grafiken und Medien

| Ort | Inhalt | Im Spiel |
| --- | --- | --- |
| [src/render](src/render/) | Sternenhimmel, Planeten, Routen, Markierungen und Flottenebene | Als Code eingebettet |
| [src/assets/sprites](src/assets/sprites/) | 16 transparente WebP-Grafiken | Als Daten-URLs eingebettet |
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
