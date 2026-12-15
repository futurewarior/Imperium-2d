# Blender-Produktion

Dieser Ordner ist für lokale Arbeit vorgesehen. Git ignoriert hier alle Dateien außer der Anleitung. Die Originale separat sichern.

| Lokaler Unterordner | Inhalt |
| --- | --- |
| `scenes/` | Blender-Szenen, Materialien, Texturen |
| `renders/` | Einzelbilder mit Alpha, Bildfolgen und hochauflösende Master |
| `exports/` | Beschnittene, optimierte PNG- oder WebP-Kandidaten für die Sichtprüfung |

## Freigegebene Einheiten ab v2.5.0

Der Spiel-Build nutzt die eingecheckten WebP-Dateien. Für einen erneuten Export der [18 freigegebenen PNGs](../../assets/preview/) genügt Blender im Offline-Modus. Getestet mit Blender 5.2.1 im Projektstamm.

```sh
blender -b --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 -P scripts/blender/export_approved.py
```

[export_approved.py](../../scripts/blender/export_approved.py) prüft Maße und transparente Ränder. Es liest jede WebP-Datei erneut ein und vergleicht alle sichtbaren Farbwerte und den Alphakanal mit der Vorlage. Erst wenn die komplette Serie besteht, ersetzt das Skript die 18 Klassenporträts und sechs Ansichten für Orbit und Landung in [src/assets/sprites](../../src/assets/sprites/). Diese sechs Varianten ergänzen transparente Ränder um die Fregatten und Infanteristen. Welten, Kartenansichten und Garnisonen bleiben erhalten.

Nur für Änderungen an den Modellen werden die Originalblätter im lokalen Ordner `assets/references/` benötigt. Die vier PNG-Dateinamen stehen in `VIEWS` in [preview.py](../../scripts/blender/preview.py). Die übrigen 14 JPEGs tragen den Dateistamm der jeweiligen Vorschau mit der Endung `.jpeg`. Für einen Entwurf im obigen Aufruf das Exportskript durch eines der folgenden Skripte ersetzen und `-- <name> --draft` anhängen, etwa `-- lastkran --draft`.

| Skript | Motive |
| --- | --- |
| [preview.py](../../scripts/blender/preview.py) | Legionär, Aschenbund, Lichtfalke, Dorn |
| [preview_roster.py](../../scripts/blender/preview_roster.py) | Elite, Läufer, Kreuzer und Schlachtschiffe von Imperium und Chaos |
| [preview_klans.py](../../scripts/blender/preview_klans.py) | Alle sechs Nietklans |

Ohne `--draft` werden die entsprechenden Szenen in `scenes/preview/`, Master in `renders/preview/` und PNGs in `assets/preview/` neu geschrieben. Die PNGs vor dem Export sichten. Der Test in [classes.spec.ts](../../tests/classes.spec.ts) vergleicht sie im Offline-Build mit Produktion und Kodex.

## Frühere Exportwege

Die folgenden Anleitungen dokumentieren ältere Grafikstände. `classes.sh` und `clans.sh` überschreiben aktuelle Spielbilder mit früheren Modellen.

### Spielgrafiken neu rendern

Die [Modell- und Render-Skripte](../../scripts/blender/) erzeugen die acht Welten und die Modelle von Imperium und Chaos aus Geometrie und Materialien. Für diesen optionalen Arbeitsschritt wurden Blender 4.3.2 mit Cycles und ImageMagick 7 verwendet. Beide Programme müssen als `blender` und `magick` im Suchpfad liegen.

1. Eigene Änderungen an gleichnamigen Szenen und Bildern separat sichern. Der Export überschreibt die lokalen Ausgaben für diese Fraktionsmodelle und Planeten.
2. Im Projektstamm `sh scripts/blender/export.sh` ausführen. Je Fraktion entstehen drei Szenen und vier orthografische Ansichten. Das Schiff wird von oben und schräg gerendert, der Bodentrupp als Büste und die Garnison als Gesamtansicht. Für jede Welt entsteht eine separate Szene mit einem Porträt. Das Skript verkleinert die PNGs auf halbe Kantenlänge und schreibt transparente WebPs nach `exports/`.
3. Transparenz und Silhouetten bei tatsächlicher Anzeigegröße prüfen. Nur freigegebene WebPs unter demselben Namen nach [src/assets/sprites](../../src/assets/sprites/) kopieren. Der Export ändert die Spielgrafiken dort nicht automatisch.
4. Die [Offline-Prüfung](../../README.md#offline-ausgabe-prüfen) ausführen. Der normale Build nutzt direkt die eingecheckten WebPs.

Für die Vorschau eines einzelnen Modells im Projektstamm etwa `blender -b --factory-startup --python-exit-code 1 -P scripts/blender/render.py -- chaos --asset garrison --draft` ausführen. Der Entwurf ersetzt nur das zugehörige lokale PNG. Für eine neue Spielgrafik anschließend den vollständigen Export ausführen.

### Klassenporträts von v2.0

Im Projektstamm mit Blender 4.3 und ImageMagick 7 `sh scripts/blender/classes.sh` ausführen. [class_models.py](../../scripts/blender/class_models.py) definiert die zwölf Modelle. [classes.py](../../scripts/blender/classes.py) baut Szenen, Beleuchtung und Kamera auf. Das [Exportskript](../../scripts/blender/classes.sh) schreibt die transparenten WebP-Dateien direkt nach `src/assets/sprites/`. Ein Spiel-Build verwendet die eingecheckten WebP-Dateien.

### Planeten

[planet.py](../../scripts/blender/planet.py) baut alle acht Welten mit eigenen Cycles-Materialien auf. [shading.py](../../scripts/blender/shading.py) verbindet die Shader-Knoten. Die Beleuchtung ist in den Materialien berechnet. Asterion nutzt dieselbe Küstenlinie für Inseln und Siedlungslichter. Auf Varkos verbinden sich zwei unterschiedlich feine Netze aus Lavabrüchen.

[surfaces.py](../../scripts/blender/surfaces.py) modelliert Eisspalten, Industriebezirke, Flussläufe und Sanddünen für Nivis, Karth, Lyra und Silex. [weather.py](../../scripts/blender/weather.py) erzeugt Moros’ Sturm und Helions Wolkenbänder. Helions sieben Ringflächen werfen einen Schatten auf die Wolken und liegen auf der sonnenabgewandten Seite teilweise im Schatten des Gasriesen.

Für eine schnelle Vorschau im Projektstamm `blender -b --factory-startup --python-exit-code 1 -P scripts/blender/planet.py -- helion --draft` ausführen oder eine andere Planeten-ID wählen. Ohne `--draft` entstehen die bearbeitbare Szene und ein transparentes PNG mit 1008 × 1008 Pixeln. Für Helions Ringe erweitert die Kamera den Ausschnitt auf 1792 × 1120 Pixel. Der Export nutzt WebP-Qualität 80 und volle Alphaqualität. Den Rand beibehalten, damit der Kugelradius nach der Verkleinerung bei allen Welten genau 224 Pixel beträgt.

### Nietklans von v2.4.0

Im Projektstamm `sh scripts/blender/clans.sh` ausführen. [clan_fleet.py](../../scripts/blender/clan_fleet.py) und [clan_ground.py](../../scripts/blender/clan_ground.py) definieren die Modelle aus lokaler Geometrie. [clans.py](../../scripts/blender/clans.py) richtet Kamera und Licht ein. Der Export legt zehn transparente PNGs in `media/blender/renders/` an und überschreibt die zehn `klans-*.webp` in `src/assets/sprites/`. Vergleiche die kleinen Ansichten auf der Karte, im Kodex und im Rundengefecht. Prüfe anschließend das Einzeldatei-Bundle mit `npm run verify`.
