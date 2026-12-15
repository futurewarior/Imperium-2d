# Blender-Produktion

Dieser Ordner ist für lokale Arbeit vorgesehen. Git ignoriert hier alle Dateien außer der Anleitung. Die Originale separat sichern.

| Lokaler Unterordner | Inhalt |
| --- | --- |
| `scenes/` | Blender-Szenen, Materialien, Texturen |
| `renders/` | Einzelbilder mit Alpha, Bildfolgen und hochauflösende Master |
| `exports/` | Beschnittene, optimierte PNG- oder WebP-Kandidaten für die Sichtprüfung |

## Spielgrafiken neu rendern

Die [Modell- und Render-Skripte](../../scripts/blender/) erzeugen die acht Welten und die Modelle beider Fraktionen aus Geometrie und Materialien. Für diesen optionalen Arbeitsschritt wurden Blender 4.3.2 mit Cycles und ImageMagick 7 verwendet. Beide Programme müssen als `blender` und `magick` im Suchpfad liegen.

1. Eigene Änderungen an gleichnamigen Szenen und Bildern separat sichern. Der Export überschreibt die lokalen Ausgaben für alle Fraktionsmodelle und Planeten.
2. Im Projektstamm `sh scripts/blender/export.sh` ausführen. Je Fraktion entstehen drei Szenen und vier orthografische Ansichten. Das Schiff wird von oben und schräg gerendert, der Bodentrupp als Büste und die Garnison als Gesamtansicht. Für jede Welt entsteht eine separate Szene mit einem Porträt. Das Skript verkleinert die PNGs auf halbe Kantenlänge und schreibt transparente WebPs nach `exports/`.
3. Transparenz und Silhouetten bei tatsächlicher Anzeigegröße prüfen. Nur freigegebene WebPs unter demselben Namen nach [src/assets/sprites](../../src/assets/sprites/) kopieren. Der Export ändert die Spielgrafiken dort nicht automatisch.
4. Die [Offline-Prüfung](../../README.md#offline-ausgabe-prüfen) ausführen. Der normale Build nutzt direkt die eingecheckten WebPs.

Für die Vorschau eines einzelnen Modells im Projektstamm etwa `blender -b --factory-startup --python-exit-code 1 -P scripts/blender/render.py -- chaos --asset garrison --draft` ausführen. Der Entwurf ersetzt nur das zugehörige lokale PNG. Für eine neue Spielgrafik anschließend den vollständigen Export ausführen.

## Klassenporträts ab v2.0.1

Die zwölf freigegebenen PNGs liegen in `assets/preview/`. Der normale Build verwendet die fertigen WebPs in `src/assets/sprites/` und benötigt keine Renderwerkzeuge. Für neue Renderings werden zusätzlich die lokal aufbewahrten Originalvorlagen in `assets/references/` benötigt.

1. Für einen neuen Entwurf mit Blender 5.2.1 aus dem Projektstamm `blender -b --factory-startup --offline-mode --python-exit-code 1 -P scripts/blender/preview.py -- lichtfalke --draft` ausführen. Für die beiden Fregatten und die Infanterie gilt `preview.py`, für Kreuzer, Schlachtschiffe, Elite und Läufer `preview_roster.py`. Als Namen den Dateinamen der Vorschau ohne Endung angeben. Ohne Namen rendert das jeweilige Skript seine gesamte Gruppe.
2. Der Entwurf landet unter `media/blender/renders/preview/`. Ohne `--draft` werden die zugehörigen Szenen, 512-Pixel-Renderings und PNG-Vorschauen überschrieben. Vorher sichern. Die Bemalung aus `assets/references/` ist auf die jeweilige Kameraperspektive abgestimmt.
3. Nach Sichtprüfung und Freigabe `blender -b --factory-startup --offline-mode --python-exit-code 1 -P scripts/blender/export_approved.py` ausführen. Das Skript vergleicht alle zwölf WebPs mit den freigegebenen PNGs und ersetzt die Klassenporträts erst nach erfolgreicher Prüfung.
4. `npm run verify` und nach erfolgreichem Abschluss `npm run package:artifacts` ausführen. Die Offline-Datei liegt unter `dist-offline/imperium-2d.html`.

## Archiv · Klassenporträts v2.0.0

Das frühere Verfahren überschreibt die freigegebenen Porträts mit den ursprünglichen Modellen.

Im Projektstamm mit Blender 4.3 und ImageMagick 7 `sh scripts/blender/classes.sh` ausführen. [class_models.py](../../scripts/blender/class_models.py) definiert die zwölf Modelle. [classes.py](../../scripts/blender/classes.py) baut Szenen, Beleuchtung und Kamera auf. Das [Exportskript](../../scripts/blender/classes.sh) schreibt die transparenten WebP-Dateien direkt nach `src/assets/sprites/`. Ein Spiel-Build verwendet die eingecheckten WebP-Dateien.

## Planeten

[planet.py](../../scripts/blender/planet.py) baut alle acht Welten mit eigenen Cycles-Materialien auf. [shading.py](../../scripts/blender/shading.py) verbindet die Shader-Knoten. Die Beleuchtung ist in den Materialien berechnet. Asterion nutzt dieselbe Küstenlinie für Inseln und Siedlungslichter. Auf Varkos verbinden sich zwei unterschiedlich feine Netze aus Lavabrüchen.

[surfaces.py](../../scripts/blender/surfaces.py) modelliert Eisspalten, Industriebezirke, Flussläufe und Sanddünen für Nivis, Karth, Lyra und Silex. [weather.py](../../scripts/blender/weather.py) erzeugt Moros’ Sturm und Helions Wolkenbänder. Helions sieben Ringflächen werfen einen Schatten auf die Wolken und liegen auf der sonnenabgewandten Seite teilweise im Schatten des Gasriesen.

Für eine schnelle Vorschau im Projektstamm `blender -b --factory-startup --python-exit-code 1 -P scripts/blender/planet.py -- helion --draft` ausführen oder eine andere Planeten-ID wählen. Ohne `--draft` entstehen die bearbeitbare Szene und ein transparentes PNG mit 1008 × 1008 Pixeln. Für Helions Ringe erweitert die Kamera den Ausschnitt auf 1792 × 1120 Pixel. Der Export nutzt WebP-Qualität 80 und volle Alphaqualität. Den Rand beibehalten, damit der Kugelradius nach der Verkleinerung bei allen Welten genau 224 Pixel beträgt.
