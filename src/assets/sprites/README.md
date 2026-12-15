# Spielgrafiken

Die [Blender-Skripte](../../../scripts/blender/) erzeugen Geometrie, Materialien und Licht lokal. Die zwölf Klassenporträts verwenden zusätzlich die Bemalung der freigegebenen Vorlagen in `assets/references/`. Die [Exportanleitung](../../../media/blender/) beschreibt die 16 Grundmotive und den getrennten Export der Klassenporträts.

Ab v2.0.1 erzeugt [export_approved.py](../../../scripts/blender/export_approved.py) in Blender 5.2.1 aus den PNGs in `assets/preview/` verlustfreie WebPs mit Alpha. [classes.ts](classes.ts) bindet alle zwölf Motive direkt ein.

| Bild | Pixel | Bytes | Einsatz |
| --- | --- | ---: | --- |
| [asterion.webp](asterion.webp) | 504 × 504 | 40 266 | Asterion, Ozeanwelt |
| [varkos.webp](varkos.webp) | 504 × 504 | 35 502 | Varkos, Vulkanwelt |
| [helion.webp](helion.webp) | 896 × 560 | 43 456 | Helion, Gasriese mit Ringen |
| [nivis.webp](nivis.webp) | 504 × 504 | 38 564 | Nivis, Eiswelt |
| [karth.webp](karth.webp) | 504 × 504 | 45 990 | Karth, Schmiedewelt |
| [lyra.webp](lyra.webp) | 504 × 504 | 39 590 | Lyra, Dschungelwelt |
| [silex.webp](silex.webp) | 504 × 504 | 28 468 | Silex, Wüstenwelt |
| [moros.webp](moros.webp) | 504 × 504 | 31 718 | Moros, Sturmwelt |
| [imperium-map.webp](imperium-map.webp) | 192 × 120 | 2 968 | Imperium in Draufsicht |
| [chaos-map.webp](chaos-map.webp) | 192 × 120 | 4 052 | Chaos in Draufsicht |
| [imperium-orbit.webp](imperium-orbit.webp) | 448 × 224 | 13 884 | Imperium in Schrägansicht |
| [chaos-orbit.webp](chaos-orbit.webp) | 448 × 224 | 14 646 | Chaos in Schrägansicht |
| [imperium-troop.webp](imperium-troop.webp) | 256 × 224 | 8 892 | Imperialer Bodentrupp |
| [chaos-troop.webp](chaos-troop.webp) | 256 × 224 | 11 516 | Chaos-Bodentrupp |
| [imperium-garrison.webp](imperium-garrison.webp) | 288 × 224 | 11 912 | Imperiale Garnison |
| [chaos-garrison.webp](chaos-garrison.webp) | 288 × 224 | 12 544 | Chaos-Garnison |
| [imperium-frigate.webp](imperium-frigate.webp) | 320 × 192 | 29 706 | Lichtfalke |
| [chaos-frigate.webp](chaos-frigate.webp) | 320 × 192 | 30 508 | Dorn |
| [imperium-cruiser.webp](imperium-cruiser.webp) | 320 × 192 | 45 906 | Aurelia |
| [chaos-cruiser.webp](chaos-cruiser.webp) | 320 × 192 | 59 412 | Nachtwind |
| [imperium-battleship.webp](imperium-battleship.webp) | 320 × 192 | 50 194 | Bastion |
| [chaos-battleship.webp](chaos-battleship.webp) | 320 × 192 | 45 502 | Abgrund |
| [imperium-infantry.webp](imperium-infantry.webp) | 224 × 224 | 25 184 | Legionäre |
| [chaos-infantry.webp](chaos-infantry.webp) | 224 × 224 | 25 484 | Aschenbund |
| [imperium-elite.webp](imperium-elite.webp) | 224 × 224 | 27 194 | Goldene Wacht |
| [chaos-elite.webp](chaos-elite.webp) | 224 × 224 | 36 030 | Blutgarde |
| [imperium-walker.webp](imperium-walker.webp) | 224 × 224 | 46 058 | Koloss |
| [chaos-walker.webp](chaos-walker.webp) | 224 × 224 | 48 952 | Malmer |

[planets.ts](planets.ts), [fleets.ts](fleets.ts) und [ground.ts](ground.ts) importieren jede Grafik mit `?inline`. [sprites.ts](../../render/sprites.ts) dekodiert sie einmal vor dem ersten Bild. Alle Ansichten greifen auf dieselben Bilder zu.

- **Welten** – Die Planeten-ID bestimmt das Motiv auf der Karte, in Porträts, Routenvorschauen, Gefechten und im Kampagnenergebnis. Der sichtbare Durchmesser beträgt 448 Pixel. Die Fraktionsmarkierungen und Schiffe werden getrennt gezeichnet.
- **Karte** – Der Bug zeigt nach rechts. Bei 64 × 40 CSS-Pixeln liegt der Drehpunkt (120, 60) bei (40, 20). Die freie Fläche links nimmt den Antrieb auf. Die Trefferfläche um den Drehpunkt bleibt 44 × 44 CSS-Pixel groß. Die Flugrichtung folgt der Route.
- **Planeten und Gefechte** – Die Schrägansicht zeigt die Flotte im Orbit unabhängig vom Bodenbesitz. Bei freiem oder umkämpftem Orbit fehlt das einzelne Schiff im Planetenbild. Im Orbitgefecht erscheinen die beteiligten Schiffe einander zugewandt.
- **Verlegen** – Die Vorschau zeigt das eigene Schiff. Bei sehr geringer Bildschirmhöhe haben die Bedienelemente in der Bestätigung Vorrang.
- **Boden** – Im Ausbau kennzeichnen die Bilder die Auftragstypen. „Info & Routen“ zeigt den tatsächlichen Bestand. Truppen an Bord und unfertige Garnisonen fehlen deshalb im Bodenbild.
- **Landung** – Die angreifende Seite steht links, die Verteidigung rechts. Im Bericht erscheint eine eroberte Garnison in den Farben der neuen Besitzer. Im flachen Querformat stehen die Motive neben den Truppenangaben.

Nach einem Austausch die Größenangaben aktualisieren, Silhouette und Fraktionskennung auf Handy und Desktop prüfen und die [Offline-Prüfung](../../../README.md#offline-ausgabe-prüfen) ausführen.
