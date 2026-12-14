# Blender-Produktion

Dieser Ordner ist für lokale Arbeit vorgesehen. Git ignoriert hier alle Dateien außer der Anleitung. Die Originale separat sichern.

| Lokaler Unterordner | Inhalt |
| --- | --- |
| `scenes/` | Blender-Szenen, Materialien, Texturen |
| `renders/` | Einzelbilder mit Alpha, Bildfolgen und hochauflösende Master |
| `exports/` | Beschnittene, optimierte PNG- oder WebP-Kandidaten für die Sichtprüfung |

## Schiffe, Bodentrupps und Garnisonen neu rendern

Die [Modell- und Render-Skripte](../../scripts/blender/) erzeugen die Modelle beider Fraktionen aus Geometrie und Materialien. Für diesen optionalen Arbeitsschritt wurden Blender 4.3.2 mit Cycles und ImageMagick 7 verwendet. Beide Programme müssen als `blender` und `magick` im Suchpfad liegen.

1. Eigene Änderungen an gleichnamigen Szenen und Bildern separat sichern. Der Export überschreibt die lokalen Ausgaben für `imperium` und `chaos`.
2. Im Projektstamm `sh scripts/blender/export.sh` ausführen. Je Fraktion entstehen drei Szenen und vier orthografische Ansichten. Das Schiff wird von oben und schräg gerendert, der Bodentrupp als Büste und die Garnison als Gesamtansicht. Das Skript verkleinert die PNGs auf halbe Kantenlänge und schreibt transparente WebPs nach `exports/`.
3. Transparenz und Silhouetten bei tatsächlicher Anzeigegröße prüfen. Nur freigegebene WebPs unter demselben Namen nach [src/assets/sprites](../../src/assets/sprites/) kopieren. Der Export ändert die Spielgrafiken dort nicht automatisch.
4. Die [Offline-Prüfung](../../README.md#offline-ausgabe-prüfen) ausführen. Der normale Build nutzt direkt die eingecheckten WebPs.

Für die Vorschau eines einzelnen Modells im Projektstamm etwa `blender -b --factory-startup --python-exit-code 1 -P scripts/blender/render.py -- chaos --asset garrison --draft` ausführen. Der Entwurf ersetzt nur das zugehörige lokale PNG. Für eine neue Spielgrafik anschließend den vollständigen Export ausführen.
