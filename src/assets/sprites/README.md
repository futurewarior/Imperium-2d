# Spielgrafiken

[fleets.ts](fleets.ts) enthält die beiden eigenständigen Vektorsilhouetten. [ship.ts](../../render/ship.ts) zeichnet daraus je Fraktion ein Standbild und ein Flugbild. Die Ausrichtung folgt der Route. Alle Formen sind Teil der HTML-Datei.

## Neue Blender-Exporte übernehmen

1. Nur die optimierte, transparente PNG- oder WebP-Datei aus der [lokalen Produktion](../../../media/blender/) übernehmen. Beispiel für einen künftigen Dateinamen ist `imperium-fleet-v01.webp`. Urheber, Nutzungsrecht, Maße und Drehpunkt hier ergänzen.
2. Für den bestehenden Flottenrahmen in Blickrichtung rechts exportieren. Bei 3-facher Auflösung entsprechen 192 × 120 Bildpunkte den 64 × 40 CSS-Pixeln auf der Karte. Der Drehpunkt liegt bei (120, 60), der freie Raum links nimmt den Antrieb auf. Die 44 × 44 CSS-Pixel große Trefferfläche bleibt am Drehpunkt.
3. Die Grafik gezielt in TypeScript importieren, etwa mit `import spriteUrl from './imperium-fleet-v01.webp?inline'`. Vor dem ersten Zeichnen dekodieren und wiederverwenden. Keine externen URLs oder dynamischen Verzeichnissuchen verwenden.
4. Dateigröße, Transparenz, Fraktionserkennung, Drehpunkt und Trefferfläche in beiden Bildschirmformaten prüfen. [Offline-Prüfung](../../../README.md#offline-ausgabe-prüfen) durchführen.
