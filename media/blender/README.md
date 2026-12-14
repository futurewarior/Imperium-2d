# Blender-Produktion

Dieser Ordner ist für lokale Arbeit vorgesehen. Git ignoriert hier alle Dateien außer der Anleitung. Die Originale separat sichern.

| Lokaler Unterordner | Inhalt |
| --- | --- |
| `scenes/` | Blender-Szenen, Materialien, Texturen |
| `renders/` | Einzelbilder mit Alpha, Bildfolgen und hochauflösende Master |
| `exports/` | Beschnittene, optimierte PNG- oder WebP-Kandidaten für die Sichtprüfung |

## Spielgrafiken neu rendern

Die [Modell- und Render-Skripte](../../scripts/blender/) erzeugen die Hauptwelten und die Modelle beider Fraktionen aus Geometrie und Materialien. Für diesen optionalen Arbeitsschritt wurden Blender 4.3.2 mit Cycles und ImageMagick 7 verwendet. Beide Programme müssen als `blender` und `magick` im Suchpfad liegen.

1. Eigene Änderungen an gleichnamigen Szenen und Bildern separat sichern. Der Export überschreibt die lokalen Ausgaben für `imperium`, `chaos`, `asterion` und `varkos`.
2. Im Projektstamm `sh scripts/blender/export.sh` ausführen. Je Fraktion entstehen drei Szenen und vier orthografische Ansichten. Das Schiff wird von oben und schräg gerendert, der Bodentrupp als Büste und die Garnison als Gesamtansicht. Für jede Hauptwelt entsteht eine separate Szene mit einem Porträt. Das Skript verkleinert die PNGs auf halbe Kantenlänge und schreibt transparente WebPs nach `exports/`.
3. Transparenz und Silhouetten bei tatsächlicher Anzeigegröße prüfen. Nur freigegebene WebPs unter demselben Namen nach [src/assets/sprites](../../src/assets/sprites/) kopieren. Der Export ändert die Spielgrafiken dort nicht automatisch.
4. Die [Offline-Prüfung](../../README.md#offline-ausgabe-prüfen) ausführen. Der normale Build nutzt direkt die eingecheckten WebPs.

Für die Vorschau eines einzelnen Modells im Projektstamm etwa `blender -b --factory-startup --python-exit-code 1 -P scripts/blender/render.py -- chaos --asset garrison --draft` ausführen. Der Entwurf ersetzt nur das zugehörige lokale PNG. Für eine neue Spielgrafik anschließend den vollständigen Export ausführen.

## Hauptwelten

[planet.py](../../scripts/blender/planet.py) baut beide Kugeln mit getrennten Cycles-Materialien auf. [shading.py](../../scripts/blender/shading.py) verbindet die Shader-Knoten. Die Beleuchtung ist in den Materialien berechnet. Asterion nutzt dieselbe Küstenlinie für Inseln und Siedlungslichter. Auf Varkos verbinden sich zwei unterschiedlich feine Netze aus Lavabrüchen.

Für eine schnelle Vorschau im Projektstamm `blender -b --factory-startup --python-exit-code 1 -P scripts/blender/planet.py -- asterion --draft` ausführen oder `varkos` wählen. Ohne `--draft` entstehen die bearbeitbare Szene und ein transparentes PNG mit 1008 × 1008 Pixeln. Der Export nutzt WebP-Qualität 80 und volle Alphaqualität. Die orthografische Kamera bildet eine Kugel mit Radius 1 bei einer Bildbreite von 2,25 ab. Diesen Rand beim Export beibehalten, damit Kugel und Orbitmarkierung auf der Karte zusammenpassen.
