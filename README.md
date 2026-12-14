# Imperium 2D

[Im Browser spielen](https://futurewarior.github.io/Imperium-2d/) · [Offline-Ausgabe in GitHub Actions](https://github.com/futurewarior/Imperium-2d/actions/workflows/build-and-deploy.yml)

Die Sternenkarte entsteht in Canvas 2D. Das Spiel erzeugt Nebel, Sterne, Planetentexturen und Flottengrafiken lokal und verwendet sie mehrfach. Spielen und Bauen benötigen weder Blender noch einen externen Mediendienst.

## Grafiken und Medien

| Ort | Inhalt | Im Spiel |
| --- | --- | --- |
| [src/render](src/render/) | Sternenhimmel, Planeten, Routen, Markierungen und Flottenebene | Als Code eingebettet |
| [src/assets/sprites](src/assets/sprites/) | Vektorformen und freigegebene, optimierte Exporte | Nur explizit importierte Grafiken |
| [media/blender](media/blender/) | Lokale Szenen und ungekürzte Renderausgaben | Ausgeschlossen |
| [media/trailers](media/trailers/) | Externe Clips, Schnittprojekte und Trailer | Ausgeschlossen |

Die Produktionsordner enthalten im Repository nur ihre Anleitungen. Der Build weist Imports aus `media/` und typische Video- und Quelldateien zurück. `check:bundle` prüft zusätzlich die fertige Datei auf ausgelagerte Ressourcen und eingebettete Audio- oder Videomedien.

## Offline-Ausgabe prüfen

Mit der Node-Version aus `.nvmrc` ausführen. Für die einmalige Einrichtung werden die Pakete und Chromium heruntergeladen.

```sh
npm ci
npx playwright install --only-shell chromium
npm run verify
npm run package:artifacts
```

Playwright testet die einzelne HTML-Datei über `file://` ohne Netzwerk. Das Packaging vergleicht den SHA-256-Wert von `dist-pages/index.html` und `dist-offline/imperium-2d.html` mit dem geprüften Build. Für die manuelle Abnahme reicht die Offline-Datei in einem leeren Ordner.
