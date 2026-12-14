# Spielgrafiken

Beide Schiffsmodelle sind eigene Entwürfe für Imperium 2D. Die [Blender-Skripte](../../../scripts/blender/) erzeugen Geometrie, Materialien und Licht ohne externe Modelle oder Texturen. Die [Exportanleitung](../../../media/blender/) beschreibt den Weg zu den vier transparenten WebPs.

| Bild | Pixel | Bytes | Einsatz |
| --- | --- | ---: | --- |
| [imperium-map.webp](imperium-map.webp) | 192 × 120 | 2 968 | Imperium in Draufsicht |
| [chaos-map.webp](chaos-map.webp) | 192 × 120 | 4 052 | Chaos in Draufsicht |
| [imperium-orbit.webp](imperium-orbit.webp) | 448 × 224 | 13 884 | Imperium in Schrägansicht |
| [chaos-orbit.webp](chaos-orbit.webp) | 448 × 224 | 14 646 | Chaos in Schrägansicht |

[fleets.ts](fleets.ts) importiert jede Grafik mit `?inline`. [ship.ts](../../render/ship.ts) dekodiert sie vor dem ersten Bild und verwendet sie danach wieder.

- **Karte** – Der Bug zeigt nach rechts. Bei 64 × 40 CSS-Pixeln liegt der Drehpunkt (120, 60) bei (40, 20). Die freie Fläche links nimmt den Antrieb auf. Die Trefferfläche um den Drehpunkt bleibt 44 × 44 CSS-Pixel groß. Die Flugrichtung folgt der Route.
- **Planeten und Gefechte** – Die Schrägansicht zeigt die Flotte im Orbit unabhängig vom Bodenbesitz. Bei freiem oder umkämpftem Orbit fehlt das einzelne Schiff im Planetenbild. Im Orbitgefecht erscheinen die beteiligten Schiffe einander zugewandt.
- **Verlegen** – Die Vorschau zeigt das eigene Schiff. Bei sehr geringer Bildschirmhöhe haben die Bedienelemente in der Bestätigung Vorrang.

Nach einem Austausch die Größenangaben aktualisieren, Silhouette und Fraktionskennung auf Handy und Desktop prüfen und die [Offline-Prüfung](../../../README.md#offline-ausgabe-prüfen) ausführen.
