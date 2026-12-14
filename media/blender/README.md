# Blender-Produktion

Dieser Ordner ist für lokale Arbeit vorgesehen. Git ignoriert hier alle Dateien außer der Anleitung. Die Originale separat sichern.

| Lokaler Unterordner | Inhalt |
| --- | --- |
| `scenes/` | Blender-Szenen, Materialien, Texturen |
| `renders/` | Einzelbilder mit Alpha, Bildfolgen und hochauflösende Master |
| `exports/` | Beschnittene, optimierte PNG- oder WebP-Kandidaten für die Sichtprüfung |

## Schiffe neu rendern

Die [Modell- und Render-Skripte](../../scripts/blender/) erzeugen beide Schiffe aus Geometrie und Materialien. Für diesen optionalen Arbeitsschritt wurden Blender 4.3.2 mit Cycles und ImageMagick 7 verwendet. Beide Programme müssen als `blender` und `magick` im Suchpfad liegen.

1. Eigene Änderungen an gleichnamigen Szenen und Bildern separat sichern. Der Export überschreibt die lokalen Ausgaben für `imperium` und `chaos`.
2. Im Projektstamm `sh scripts/blender/export.sh` ausführen. Für jede Fraktion entsteht eine Szene mit zwei orthografischen Renderings. Das Skript verkleinert die PNGs auf halbe Kantenlänge und schreibt transparente WebPs nach `exports/`.
3. Draufsicht und Schrägansicht bei tatsächlicher Anzeigegröße prüfen. Nur freigegebene WebPs unter demselben Namen nach [src/assets/sprites](../../src/assets/sprites/) kopieren. Der Export ändert die Spielgrafiken dort nicht automatisch.
4. Die [Offline-Prüfung](../../README.md#offline-ausgabe-prüfen) ausführen. Der normale Build nutzt direkt die eingecheckten WebPs.
