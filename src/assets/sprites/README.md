# Spielgrafiken

Alle Modelle sind eigene Entwürfe für Imperium 2D. Die [Blender-Skripte](../../../scripts/blender/) erzeugen Geometrie, Materialien und Licht ohne externe Modelle oder Texturen. Die [Exportanleitung](../../../media/blender/) beschreibt die 16 Grundmotive und den gesonderten Export der Nietklans.

Für die zwölf Klassenporträts von Imperium und Chaos im Projektstamm `scripts/blender/classes.sh` mit Blender 4.3 und ImageMagick 7 ausführen. `class_models.py` modelliert die Einheiten beider Seiten. `classes.py` rendert sie mit transparentem Hintergrund in doppelter Auflösung. Der Export erzeugt die WebPs für Fregatten, Kreuzer und Schlachtschiffe (320 × 192) sowie Infanterie, Elite und Läufer (224 × 224). Für die Nietklans erzeugt `sh scripts/blender/clans.sh` vier Grundmotive und sechs weitere Klassenporträts. `classes.ts` bindet alle 18 Porträts direkt ein.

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
| [klans-map.webp](klans-map.webp) | 192 × 120 | 2 892 | Nietklans · Flotte in Draufsicht |
| [klans-orbit.webp](klans-orbit.webp) | 448 × 224 | 13 518 | Nietklans · Flotte im Orbit |
| [klans-troop.webp](klans-troop.webp) | 256 × 224 | 9 496 | Nietklans · Bodentrupp |
| [klans-garrison.webp](klans-garrison.webp) | 288 × 224 | 11 340 | Nietklans · Garnison |
| [klans-frigate.webp](klans-frigate.webp) | 320 × 192 | 9 478 | Nietklans · Beißkiel |
| [klans-cruiser.webp](klans-cruiser.webp) | 320 × 192 | 10 796 | Nietklans · Lastkran |
| [klans-battleship.webp](klans-battleship.webp) | 320 × 192 | 10 228 | Nietklans · Hochofen |
| [klans-infantry.webp](klans-infantry.webp) | 224 × 224 | 9 196 | Nietklans · Klauber |
| [klans-elite.webp](klans-elite.webp) | 224 × 224 | 11 404 | Nietklans · Pfandwacht |
| [klans-walker.webp](klans-walker.webp) | 224 × 224 | 10 656 | Nietklans · Kesselgänger |

[planets.ts](planets.ts), [fleets.ts](fleets.ts) und [ground.ts](ground.ts) importieren jede Grafik mit `?inline`. [sprites.ts](../../render/sprites.ts) dekodiert sie einmal vor dem ersten Bild. Alle Ansichten greifen auf dieselben Bilder zu.

- **Welten** – Die Planeten-ID bestimmt das Motiv auf der Karte, in Porträts, Routenvorschauen, Gefechten und im Kampagnenergebnis. Der sichtbare Durchmesser beträgt 448 Pixel. Die Fraktionsmarkierungen und Schiffe werden getrennt gezeichnet.
- **Karte** – Der Bug zeigt nach rechts. Bei 64 × 40 CSS-Pixeln liegt der Drehpunkt (120, 60) bei (40, 20). Die freie Fläche links nimmt den Antrieb auf. Die Trefferfläche um den Drehpunkt bleibt 44 × 44 CSS-Pixel groß. Die Flugrichtung folgt der Route.
- **Planeten und Gefechte** – Die Schrägansicht zeigt die Flotte im Orbit unabhängig vom Bodenbesitz. Bei freiem oder umkämpftem Orbit fehlt das einzelne Schiff im Planetenbild. Im Orbitgefecht erscheinen die beteiligten Schiffe einander zugewandt.
- **Verlegen** – Die Vorschau zeigt das eigene Schiff. Bei sehr geringer Bildschirmhöhe haben die Bedienelemente in der Bestätigung Vorrang.
- **Boden** – Im Ausbau kennzeichnen die Bilder die Auftragstypen. „Info & Routen“ zeigt den tatsächlichen Bestand. Truppen an Bord und unfertige Garnisonen fehlen deshalb im Bodenbild.
- **Landung** – Die angreifende Seite steht links, die Verteidigung rechts. Im Bericht erscheint eine eroberte Garnison in den Farben der neuen Besitzer. Im flachen Querformat stehen die Motive neben den Truppenangaben.

Nach einem Austausch die Größenangaben aktualisieren, Silhouette und Fraktionskennung auf Handy und Desktop prüfen und die [Offline-Prüfung](../../../README.md#offline-ausgabe-prüfen) ausführen.
