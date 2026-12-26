# Vespera: Im Schatten von Varkos

[Im Browser spielen](https://futurewarior.github.io/Imperium-2d/) · [Offline-Ausgabe in GitHub Actions](https://github.com/futurewarior/Imperium-2d/actions/workflows/build-and-deploy.yml)

Die Partie öffnet sich pausiert auf der Sternenkarte. Tippe auf das Wappen links oben oder wähle **Spielmenü → Neue Partie · Szenarien**. Erst **Neu beginnen** ersetzt die laufende Partie. Der Kodex enthält weiterhin alle 54 Originaleinträge.

## Mit einem älteren Spielstand umziehen

Die neue Offline-Datei heißt `vespera-im-schatten-von-varkos.html`. Je nach Browser kann unter `file://` bereits ein anderer Dateiname oder Speicherort zu einem eigenen lokalen Speicher führen. Behalte die bisherige `imperium-2d.html`, bis du deine Partie erfolgreich übertragen hast.

1. Öffne die alte HTML-Datei am bisherigen Speicherort im selben Browser. Wähle **Spielmenü → JSON exportieren**.
2. Öffne die neue Datei und wähle **Spielmenü → JSON importieren**. Auch JSON-Dateien mit dem alten Namen werden erkannt.
3. Kontrolliere Fraktionen, Spieltag und Requisition in der Vorschau. Bestätige mit **Laden**. Die Partie bleibt pausiert.

Der GitHub-Pages-Link und der Autosave-Schlüssel `imperium-2d:autosave` bleiben bestehen. Die JSON-Kennung lautet weiterhin `imperium-2d`. Das Spiel speichert in v4 und übernimmt beim Laden ältere Formate von v1 bis v3. Neue Downloads heißen `vespera-im-schatten-von-varkos-tag-<Spieltag>-<Zeitstempel>.json`.

## Historische Grafikvorschau

[Handytest der Grafikversion v2.0.1](https://futurewarior.github.io/Imperium-2d/v2.0.1/) · [Quellstand 5586d0d](https://github.com/futurewarior/Imperium-2d/tree/5586d0da1701e131fb917c7245660576cecd16c3)

Der Test hat einen eigenen automatischen Spielstand. Die Kampagne der Hauptversion bleibt erhalten.

## Kodex-Archiv Vespera · v2.9.0

Öffne **Spielmenü → Kodex · Vespera → Archiv**. Die sieben Kapitel enthalten 54 Einträge mit 17 Chroniken, neun Planeten, 18 Einheiten und zehn Fraktionstexten. Die ursprünglichen 38 Einträge bleiben unverändert. Die 16 neuen Texte stehen mit ihnen in [vespera.json](src/data/vespera.json). Untertitel, Absätze, Zitate und Quellen gehören zum jeweiligen Original.

Mit **Fraktion** und **Kategorie** grenzt du die Auswahl ein. Die Pfeile blättern durch die Treffer. Auf dem Handy wechselt **Verzeichnis** zur Liste und **Zum Text** zurück. Am Ende jeder Karte führt **Weiterlesen** zu verwandten Einträgen. Liegt ein Ziel außerhalb der Auswahl, öffnet sich die Gesamtliste. **Zurück** stellt die vorherigen Filter und die Lesestelle wieder her.

| Auswahl | Einträge |
|---|---|
| Anomalie | 39–41 · Ätherböen, Wrackdrift und Druckspitzen |
| Szenario | 43–45 · Die drei Feldzüge mit ihren Siegbedingungen |
| Kriegstechnik | 15, 21, 27, 32, 35, 36, 53 · Läufer, Festungsbau und Fertigung |
| Schlacht | 38 und 51 · Varkos und Helion |
| Grenzraum | 46–50 und 52 · Fremdvölker, Flotte, Konvent und Ferrum-IX |
| Xenos im Fraktionsfilter | 46 und 47 · Schalenläufer und Resonanz-Hüter, beide auch unter Subsektor |

Die fünf Themen im Kategoriefilter ergänzen die Originalkategorien. Unter **Sektor** verlinken die laufende Mission und der Abschnitt **Ätherstürme und Bergung** direkt ins Archiv. Lesen und Blättern lassen die Partie pausiert. Das Kodexpaket hat die Version 1.1.0. Der Spielstand bleibt im Format v4 und enthält weder Filter noch Leseposition.

### Überlieferung und Spielregeln

Im **Archiv** findest du die Überlieferungen der Fraktionen. Unter **Welten** und **Einheiten** siehst du die Werte deiner Partie. Eine Zuordnung im Archiv sagt etwas über die Geschichte einer Welt aus. Wer sie heute hält, zeigt die Sternenkarte.

| Einträge | Einordnung für die Partie |
|---|---|
| 05 · Asterion | Die Archivkarte gehört zum Imperium. In einem Gefecht gegen Chaos können die Nietklans dort starten. |
| 08, 35 und 53 · Nivis und Kaltguss | Nivis startet neutral. Gegen das Imperium beginnen die Klans auf Varkos und Moros. Ihr Kaltguss beschleunigt Kreuzer und Schlachtschiffe. Auf Nivis fördern das imperiale Eisrelais und der Frostchor des Chaos Kreuzer und Elite. |
| 16, 22 und 28 · Fregatten | Für Lichtfalke, Dorn und Beißkiel gelten die Konter der Fregatten. Sie sind stark gegen Schlachtschiffe und schwach gegen Kreuzer. |
| 38 und 43 · Varkos | Die Chronik beschreibt den Sturm auf die Zitadelle. Im Szenario „Operation Schwarzes Herz“ musst du zusätzlich den Nachschub sichern. |
| 42 und 46–50 · Abkommen und Grenzraum | Die Berichte erweitern die Geschichte. Die drei spielbaren Fraktionen, acht Welten und dreizehn Routen bleiben erhalten. Ferrum-IX besitzt keinen Wirtschaftsbildschirm. |

Die Sternenkarte entsteht in Canvas 2D. Das Spiel erzeugt Nebel und Sterne lokal. 38 eingebettete Blender-Renderings zeigen alle acht Welten sowie Schiffe, Bodentrupps und Garnisonen von Imperium, Chaos und Nietklans. Spielen und Bauen benötigen weder Blender noch einen externen Mediendienst.

## Ätherstürme von Vespera · v2.8.0

Tippe oben links auf das Wappen oder öffne **Spielmenü → Neue Partie · Szenarien**. Wähle eine Mission und schalte die Ätherstürme bei Bedarf aus. Im freien Gefecht sind alle sechs Fraktionspaarungen verfügbar und die Ereignisse anfangs ausgeschaltet. Erst **Neu beginnen** ersetzt die Partie. Sichere sie vorher über **JSON exportieren**.

Tippe in einer Mission oder einem Gefecht mit Stürmen auf das Missionsziel. Die **Einsatzakte** pausiert die Partie und zeigt Fortschritt, offene Bedingungen, Nebenziele, Ereignisse und Bergungsaufträge. Über die Meldungen erreichst du das Ereignisprotokoll. Schließen und Bestätigen lassen das Spiel pausiert.

| Einsatz | Startwelten | Siegbedingung |
|---|---|---|
| Operation Schwarzes Herz · Imperium gegen Aschenbund | Asterion und Karth | Sichere beide und einen Korridor über Helion oder Nivis für zehn Ticks am Stück. Erobere Varkos bei intaktem Nachschub. Beide Korridore zählen getrennt. |
| Das Feuer von Moros · Aschenbund gegen Imperium | Varkos und Moros | Sichere Karth oder gleichzeitig Helion und Silex. Lande erfolgreich auf Asterion. |
| Die Große Bergung · Nietklans gegen Imperium | Varkos und Moros | Sichere Nivis, Silex und Helion sowie zwei fertige Werften, mindestens eine davon in den drei Zonen. Erziele mindestens 19 Requisition regulär pro Tag. Halte alles 20 Ticks lang oder erobere währenddessen Asterion. |

Eine Welt ist gesichert, wenn du den Boden hältst und kein gegnerisches Schiff im Orbit steht. Eine Unterbrechung setzt die betroffene Haltezeit zurück. Die eigene Hauptwelt zu verlieren beendet die Partie. Ein Orbitgewinn ersetzt keine Landung. Für Nebenziele zählen die Verhältnisse beim Sieg. Sie bringen Auszeichnungen und verändern die Kampfstärke nicht.

### Vorhersage und Bergung

Ein Tick dauert bei 1× eine Sekunde. Die Zeit der Simulation bestimmt auch bei 2× und nach dem Laden alle Fristen. Die erste Warnung hält die Uhr bei Tick 20 an. Zehn Ticks später beginnt die Böe bei Helion. Stürme und Drift wechseln nach je 20 Ticks. Nur Sturmwarnungen benötigen eine Bestätigung. Bei gleichzeitigem Gefecht kommt zuerst der Gefechtsbericht.

| Ereignis | Wirkung und Gegenmaßnahme |
|---|---|
| Schwarze Ätherböe und Funkschatten | Helion und Nivis wechseln sich ab. Neue Flüge über eine angrenzende Route kosten einen Tick mehr. Eigener Boden oder ein eigenes Schiff vor Ort stellen die Sicht auf Truppenstärken wieder her. Bereits gestartete Flüge behalten ihre Dauer. |
| Wrackwelle und Treibgut-Drift | Fünf Ticks nach einem Orbitgefecht mit Schiffsverlusten öffnet sich ein Feld für 20 Ticks. Nach Stürmen treibt zusätzlich Schrott bei Helion, Nivis oder Silex. Pro Welt gibt es höchstens ein Feld. Wähle **Wracks bergen** und halte den Orbit drei Ticks lang mit einem eigenen Schiff. Bei Kontrollverlust bricht die Bergung ab. |
| Bergungserlös | Einmalig 6 Requisition je Feld, für die Nietklans 9. Danach muss die jeweilige Fraktion 40 Ticks bis zur nächsten Bergung warten. Erlöse zählen nicht zum täglichen Einkommen. |
| Schmelzsturm und Druckspitzen | Moros, Nivis und Silex wechseln sich ab. Neue Läufer sowie neue Ausbauten auf Stufe II und III brauchen dort zwei Ticks länger. Reparaturen ab Stufe II dauern einen Tick länger. Die gebuchte Dauer bleibt auch in der Warteschlange erhalten. |

In diesen Partien prüft die KI ab Tick 30 alle zehn Ticks die Lage. Sie wägt Verstärkung, Flanken, Bergung und lokale Bauzeiten ab. Ab Tick 80 darf sie die gegnerische Hauptwelt angreifen. Die Befehlsprüfung, Reiseregeln und Bergungsfristen gelten für beide Seiten. Kein Ereignis zieht direkt Einheiten, Welten oder Requisition ab.

### Sieben Abnahmespielstände

Öffne **Spielmenü → JSON importieren → Laden**. Alle Dateien starten pausiert. In den ersten beiden Beispielen die Landung sofort in Pause starten, automatisch auswerten und den Bericht schließen.

| Datei | Prüfschritt und Ergebnis |
|---|---|
| [Schwarzes-Herz.json](tests/fixtures/Schwarzes-Herz.json) | Tick 155. Der Orbit über Varkos ist frei und die Achse über Helion gesichert. Die Landung bringt den Sieg. |
| [Feuer-von-Moros.json](tests/fixtures/Feuer-von-Moros.json) | Tick 211. Die Zange hält. Die Landung auf Asterion gelingt vor dem Eintreffen der Verstärkung aus Karth. |
| [Grosse-Bergung.json](tests/fixtures/Grosse-Bergung.json) | Tick 70. Bei 16/20 fortsetzen. Der Wirtschaftssieg folgt bei Tick 74, während Asterion imperial bleibt. |
| [Aetherboee-Helion.json](tests/fixtures/Aetherboee-Helion.json) | Tick 30. Asterion nach Helion dauert neun statt acht Ticks. Die Vorschau zeigt Funkschatten. |
| [Wrackwelle-Nivis.json](tests/fixtures/Wrackwelle-Nivis.json) | Tick 24. Über das Missionsziel die Bergung starten. In Pause bleiben 50 Requisition, bei Tick 27 sind es 59. |
| [Schmelzsturm-Moros.json](tests/fixtures/Schmelzsturm-Moros.json) | Tick 70. Auf Moros einen Läufer bestellen. Der Auftrag bleibt in Pause bei 0/13. Auf Varkos beträgt die Bauzeit elf Ticks. |
| [Unterbrochener-Nachschub.json](tests/fixtures/Unterbrochener-Nachschub.json) | Tick 62. Helion gehört am Boden noch dem Imperium. Die feindliche Flotte hat den Zähler auf 0/10 zurückgesetzt. |

**Speicherformat v4** bleibt erhalten. Alte v1–v3-Dateien werden migriert. Bestehende v4-Partien behalten die ursprünglichen Regeln ohne nachträgliche Ereignisse. Neue Missionen und freie Gefechte mit Ereignissen benötigen zum Laden v2.8.0 oder neuer. Der Import prüft ihre gespeicherten Befehle durch erneute Simulation einschließlich KI, Aufträgen, Haltezeiten und Auszahlungen. Er übernimmt nur konsistente Daten.

**Nachweis der Spielbarkeit** durch zwei Befehlsfolgen je Szenario, jeweils mit und ohne Ereignisse. Die getesteten Siege liegen bei Tick 155 und 175 für das Imperium, 150 und 211 für den Aschenbund sowie 74 für beide Wirtschaftsvarianten der Nietklans. Das sind reproduzierbare Testverläufe. Durchschnittliche Spieldauer oder Siegquoten von Spielern lassen sich daraus nicht ableiten.

## Festungen von Vespera · v2.7.0

Öffne das **Schildsymbol** neben „Wirtschaft“ oder scrolle im Ausbau nach unten. Jeder Planet hat einen eigenen Platz für eine Orbitalanlage und einen Bunker. Die kleinen Striche links am Planeten zeigen deren Stufen. Oben steht Blau für den Orbit, unten Gold für den Boden. In „Info & Routen“ stehen Namen, Stufen und Lebenspunkte.

**Startverteidigung.** Asterion beginnt mit II/II, Varkos mit III/II, Karth und Moros mit I/I. Nivis bleibt in allen sechs Paarungen neutral und hat eine eigenständige Verteidigung I/I. Helion, Lyra und Silex beginnen ohne Anlagen. Die Zuordnung der Startwelten richtet sich weiterhin nach der Kampagne.

| Anlage | Stufe | Requisition | Ticks | LP | Schaden je Runde | Garnison | Schutz für Trupps |
|---|---|---:|---:|---:|---:|---:|---:|
| Orbit | I | 40 | 8 | 14 | 5 | – | – |
| Orbit | II | 50 | 10 | 20 | 6 | – | – |
| Orbit | III | 60 | 12 | 26 | 7 | – | – |
| Bunker | I | 30 | 6 | 8 | 3 | 1 | 15 % |
| Bunker | II | 40 | 8 | 16 | 4 | 2 | 20 % |
| Bunker | III | 50 | 10 | 24 | 5 | 3 | 25 % |

**Bau und Reparatur.** Die Tabelle nennt die Kosten je Ausbauschritt. Der Auftrag nutzt die örtliche Warteschlange. Die Zahlung erfolgt sofort, der Bau erst bei laufender Uhr. Das imperiale Bauamt auf Asterion und die Rissschmiede des Chaos auf Varkos verkürzen Neubau und Ausbau um zwei Ticks. Bei den Nietklans sparen die Kielbrecher drei Ticks im Orbit und die Schuldhallen drei Ticks am Boden. Beschädigte Anlagen benötigen vor dem Ausbau eine Reparatur. Sie kostet je nach Stufe 10, 15 oder 20 Requisition und dauert 4, 5 oder 6 Ticks ohne Bonus. Ein Treffer beendet einen laufenden Ausbau der betroffenen Anlage ohne Erstattung. Zerstörte Anlagen müssen neu errichtet werden. Bei feindlicher Orbitkontrolle sind neue Verteidigungsaufträge gesperrt.

**Gefechte.** Wähle „Automatisch“ oder „Selbst führen“. Mobile Einheiten und Anlagen feuern gleichzeitig. Die Anlage unterstützt einmal je Runde gegen die Angriffsgruppe mit den meisten LP. Die Automatik nimmt zuerst die Begleiteinheiten ins Visier. Du kannst die Anlage auch direkt wählen. Einmal pro Gefecht kannst du entweder den Impuls nutzen oder mit Schutz den Gegentreffer einschließlich des Anlagenfeuers verhindern. Am Boden sinkt der Schaden gegen reguläre Verteidiger um den abgerundeten Schutzanteil. Die feste Garnison kämpft als Teil des Bunkers mit dessen LP und Feuerkraft. Sie lässt sich nicht verladen.

Nach höchstens acht Runden hält die Verteidigung, wenn noch Widerstand besteht. Ein Sieg erfordert mindestens eine überlebende Angriffseinheit. Anlagenschäden bleiben erhalten. Ohne Anlage gelten die bisherigen Gefechtsregeln. Erst nach Räumung des Orbits darf eine Flotte mit Trupps die Landung starten. Eine Landung ist ein eigener Befehl und bleibt in Pause möglich.

**Gegner.** Die KI verfügt in neuen Partien über 100 Requisition und 10 pro Spieltag. Sie prüft ab Tick 30 alle zehn Ticks ihre Aufträge, repariert beschädigte Anlagen und verstärkt bedrohte Standorte. Ab Tick 80 kann sie ihre Flotten sammeln und über Helion vorstoßen. Sie bewertet Orbit und Landung getrennt. Auch sie muss die Orbitalverteidigung bezwingen.

**Speicherformat v4.** Bestehende Spielstände ohne Verteidigungsdaten behalten Besitz, Truppen, Gefechte und die alte KI. Beim ersten eigenen Verteidigungsauftrag entstehen leere Anlagenplätze und die neue KI wird aktiv. Die Startbefestigungen gibt es nur in neuen Partien. Spielstände mit Festungen benötigen v2.7.0 oder neuer. Der Import startet pausiert. Laufende Belagerungen speichern die Ausgangslage und die gespielten Züge. Beim Laden wird der Verlauf überprüft.

### Drei Abnahmepartien

Sichere eine laufende Partie vor dem Import. Wähle **Spielmenü → JSON importieren → Laden**. Alle drei Partien stehen pausiert am ersten Orbitkontakt. Die folgenden Ergebnisse beziehen sich auf die Automatik.

| Testspielstand | Erwartetes Ergebnis |
|---|---|
| [Early-Rush.json](tests/fixtures/Early-Rush.json) | Bei Tick 17 scheitert die einzelne Fregatte vor Varkos. Der Trupp geht verloren, die Plattform behält 26 LP. |
| [Belagerung-von-Varkos.json](tests/fixtures/Belagerung-von-Varkos.json) | Von sechs Fregatten bleiben drei. Schließe den Bericht und starte in Pause die Landung. Zwei der vier Trupps nehmen Varkos ein. Wer vorher drei Ticks wartet, trifft den Entsatz aus Moros. |
| [Verteidigung-von-Asterion.json](tests/fixtures/Verteidigung-von-Asterion.json) | Die Äther-Bastion wehrt den Angriff ab und behält 14 von 20 LP. Die Reparatur kostet 15 Requisition und dauert fünf Ticks. |

Die folgenden Abschnitte dokumentieren die jeweilige ältere Spielversion und ihre Teststände.

## Das Vespera-Archiv · v2.6.0

Mit v2.6.0 kamen die ersten 38 Einträge ins Spiel. Sie umfassten sechs Chroniken, acht Planeten, 18 Einheiten und sechs Fraktionstexte.

**Zum Ausprobieren** wähle **Nietklans → Einheit**. Auch in einer Partie Imperium gegen Chaos findest du alle sechs Karten vom Klauber bis zum Hochofen. Wechsle bei gleicher Kategorie auf **Subsektor** und tippe auf **Filter zurücksetzen**, um wieder alle Beiträge zu sehen.

Die [Archivtexte](src/data/vespera.json) beschreiben die Überlieferung der Fraktionen. Besitz, Startwelten und Boni hängen von der Partie ab. So erzählt der Kodex vom Kaltguss auf Nivis, während **Welten** den tatsächlich verfügbaren Bonus zeigt. Bei den Nietklans beschleunigt Kaltguss Kreuzer und Schlachtschiffe. Unter jeder Einheitenkarte stehen die Grundwerte und Konter aus den Spielregeln. **Einheiten** zeigt die aktuellen Bauzeiten der beiden aktiven Seiten.

## Einheitenbilder · v2.5.0

Im **Kodex → Einheiten** stehen sich die beiden aktiven Fraktionen je Klasse gegenüber. Bauaufträge, Einheitenübersicht und Rundengefechte verwenden dieselben 18 [freigegebenen Motive](assets/preview/). Die [Anleitung zum lokalen Blender-Export](media/blender/README.md) beschreibt auch die sechs Varianten für Orbit und Landung.

**Abnahme auf dem Handy.** Tippe auf das Wappen und wähle die Nietklans gegen Chaos. Öffne auf der Sternenkarte den Ausbau und dann **Kodex → Einheiten**. Beim Wechsel der Klasse bleiben Name und Konter lesbar. Mit [paket-b.json](tests/fixtures/paket-b.json) kannst du direkt über Moros **Konter** und **Selbst führen** öffnen. Im Gefecht stehen die Lebenspunkte auch bei vergrößerter Schrift zusammen.

## Erstes Fraktionspaket · Nietklans von Vespera · v2.4.0

Tippe links oben auf das Wappen oder öffne **Spielmenü → Neue Partie · Fraktion**. Wähle erst deine Seite, dann den Gegner. Imperium, Chaos und Nietklans können jeweils gegen eine der anderen beiden Seiten antreten. Jede Partie hat genau einen KI-Gegner. Die Vorschau pausiert das Spiel. Erst **Neu beginnen** ersetzt den bisherigen Spielstand. Exportiere ihn vorher, wenn du ihn behalten möchtest.

Die Bergungsflotte der Nietklans erkennst du am grünen Zangenwappen mit Niet. Der Beißkiel hat einen gezahnten Bug, der Lastkran zwei Greifarme und der Hochofen drei Schlote. Die Nietklans haben zwei Feldzüge.

| Feldzug | Gegner | Start | Eigene Spezialisierung | Ziel der Landung |
| --- | --- | --- | --- | --- |
| Das Recht der Wracks | Imperium | Varkos und Moros | Kielbrecher auf Varkos verkürzen den Werftbau von 8 auf 5 Ticks. | Asterion |
| Die Flotte der Schuldner | Chaos | Asterion und Karth | Schuldhallen auf Asterion verkürzen den Garnisonsbau von 6 auf 3 Ticks. | Varkos |

Wähle die Spezialisierung vor dem Bauauftrag. Für jede der sieben ausbaufähigen Welten kannst du dich auch für den Zehnt entscheiden. Die gegnerische Hauptwelt ist dein Feldzugsziel.

| Klasse | Modell | Angriff | Konterziel (+3) | Requisition | Ticks ohne Bonus |
| --- | --- | --- | --- | ---: | ---: |
| Fregatte | Beißkiel | Kielzange | Schlachtschiff | 24 | 5 |
| Kreuzer | Lastkran | Schleppfeld | Fregatte | 46 | 9 |
| Schlachtschiff | Hochofen | Schlackeflut | Kreuzer | 70 | 14 |
| Infanterie | Klauber | Funkenregen | Läufer | 16 | 4 |
| Elite | Pfandwacht | Brechhammer | Infanterie | 30 | 8 |
| Läufer | Kesselgänger | Glutstempel | Elite | 44 | 10 |

Alle Fraktionen verwenden dieselben Klassenkonter in automatischen und manuellen Gefechten. **Spielmenü → Kodex · Vespera → Fraktionen** zeigt die Geschichte der aktiven Seiten. Die [Paketanleitung](src/data/addons/README.md) beschreibt die lokale Registrierung. Das Spiel enthält alle Daten und Bilder in einer HTML-Datei.

### Testpartie auf Nivis

1. Lade [nietklans.json](tests/fixtures/nietklans.json) über **Spielmenü → JSON importieren → Laden**. Du führst die Nietklans gegen das Imperium. Die Partie pausiert an Tag 5 bei Tick 48 mit 14 Requisition.
2. Optional kannst du auf Nivis für 10 Requisition den **Zehnt** wählen. Nach zwei Ticks steigt dein Vorrat von 4 auf 18. Alternativ verkürzt **Kaltguss** neue Kreuzer und Schlachtschiffe um drei Ticks.
3. Wähle auf Nivis **Verlegen → Asterion → Alle**. Prüfe „2 an Bord“, tippe **Flotte senden → Fortsetzen**. Bei einfacher Geschwindigkeit pausiert die Ankunft nach zehn Sekunden.
4. Über **Selbst führen** wählst du den Kreuzer Lastkran gegen die Fregatte. Tippe **Schutz → Runde spielen**. Du hältst jetzt den Orbit. Der Boden gehört weiter dem Imperium.
5. Schließe den Bericht und starte die Landung. Wähle diesmal die Elite Pfandwacht gegen die Infanterie, dann wieder **Schutz → Runde spielen**. Nach dem Bericht siehst du den Sieg.

**Speicherformat v4.** Spielstände aus v2.3.0 und älteren Versionen bleiben lesbar. Für Partien mit den Nietklans benötigst du v2.4.0 oder neuer. Der Import zeigt beide Fraktionen vor der Bestätigung und lädt pausiert.

## Phase 2 · Paket D · v2.3.0

Öffne **Spielmenü → Neue Partie · Fraktion** oder tippe links oben auf das Wappen. Wähle eine Seite. Die Vorschau zeigt beide Startwelten und das Ziel. Der Wechsel pausiert die Zeit. Erst **Neu beginnen** ersetzt die Partie und den lokalen Spielstand. Sichere eine laufende Partie vorher über **JSON exportieren**.

| Deine Seite | Startwelten | Startvorteil | Sieg durch Landung auf |
| --- | --- | --- | --- |
| Imperium · goldener Adler | Asterion und Karth | Karth hat eine Werft | Varkos |
| Chaos · roter Stern | Varkos und Moros | Beide Welten haben eine Garnison | Asterion |

Beide Seiten beginnen mit 100 Requisition und je einer Fregatte und einem Bodentrupp pro Welt. Die eigene Hauptwelt liefert 10 Requisition pro Tag. Ihr Verlust bedeutet die Niederlage. Ab Tick 30 verstärkt der Gegner seine zweite Welt. Ab Tick 80 kann seine Hauptflotte über Nivis angreifen.

**Chaos spielen.** Errichte eine Werft für neue Schiffe. Die Rissschmiede von Varkos verkürzt den Bau von Gebäuden, die Sturmdocks auf Moros beschleunigen neue Schiffe. Der Kreuzer Nachtwind kostet 44 Requisition und braucht regulär zehn Ticks. Die Blutgarde ist für 34 Requisition in sechs Ticks bereit. Im Kodex stehen die Varianten und Doktrinen deiner Kampagne. Im manuellen Gefecht stehen deine Einheiten immer links.

**Speicherformat v4.** Spielstände ohne Fraktionsangabe laden als Imperium. Die neue Seite wird in `state.player` gespeichert. Lade Chaos-Partien mit v2.3.0 oder neuer. Ein Import zeigt die Fraktion vor der Bestätigung und startet pausiert. Die [Anleitung für lokale Fraktionspakete](src/data/addons/README.md) beschreibt die Registrierung und die Grenzen der aktuellen Karte.

### Testpartie · Der letzte Sprung

1. **Spielmenü → JSON importieren** öffnet die Dateiauswahl. Wähle den [Chaos-Testspielstand](tests/fixtures/paket-d.json) und tippe auf **Laden**. An Tag 7 sind 32 Requisition verfügbar. Auf Helion warten zwei Schiffe und zwei Trupps.
2. **Verlegen → Asterion → Alle → Flotte senden** nimmt die beiden Trupps mit. In Pause bleibt die Reisezeit stehen. Nach **Fortsetzen** kommt es bei 1× nach acht Sekunden zum Kontakt.
3. **Selbst führen** und den eigenen Kreuzer gegen die imperiale Fregatte auswählen. **Schutz → Runde spielen** sichert den Orbit. Der Boden gehört weiter dem Imperium.
4. Den Bericht schließen und **Landung starten → Selbst führen** wählen. Eigene Elite gegen Infanterie auswählen, erneut **Schutz → Runde spielen**. Nach dem Schließen des Berichts erscheint der Sieg.

## Phase 2 · Paket C · v2.2.0

Öffne **Wirtschaft** im Planetenfenster oder tippe oben auf die **Requisition** für den Sektorüberblick. Auch im Spielmenü findest du den **Kodex · Vespera**. Neben dem **Archiv** findest du dort unter **Sektor** den Überblick, unter **Welten** Besitz und Reiserouten, unter **Fraktionen** die Kriegsparteien und neutralen Welten sowie unter **Einheiten** sechs Klassen mit zwölf Modellen. Die Einträge sind offline verfügbar. Beim Öffnen pausiert die Kampagne. Blättern ändert weder die Kartenauswahl noch dein Guthaben. Erst **Fortsetzen** startet die Zeit wieder.

### Zehnt oder Spezialisierung im Imperium

Sobald du den Boden einer Welt hältst, kannst du eine Doktrin wählen. **Zehnt** (Plus) erhöht das Einkommen ab dem nächsten Tageswechsel. **Spezialisierung** (Zahnrad) verkürzt passende neue Aufträge auf allen eigenen Welten. Die Karte zeigt die aktive Wahl, die Vorschau die Auswirkung auf Einkommen oder Bauzeit. Für die Wahl und jeden Wechsel zahlst du sofort 10 Requisition. Ein Wechsel ist nach zehn Spielticks möglich und ersetzt den bisherigen Bonus. Mehrere Spezialisierungen wirken zusammen, bis die Mindestbauzeit von zwei Ticks erreicht ist. Laufende und vorgemerkte Aufträge behalten ihre ursprüngliche Dauer.

| Welt | Spezialisierung | Wirkung für neue Aufträge | Zehnt pro Tag |
| --- | --- | --- | ---: |
| Asterion | Bauamt | Werft und Garnison je −2 Ticks | +3 |
| Helion | Ringwache | Fregatte −2 Ticks | +6 |
| Karth | Glutdocks | Alle Schiffsklassen je −2 Ticks | +3 |
| Nivis | Eisrelais | Kreuzer und Elite je −2 Ticks | +4 |
| Lyra | Pfadschulen | Infanterie und Elite je −2 Ticks | +4 |
| Silex | Bergehöfe | Läufer −4 Ticks | +5 |
| Moros | Sturmwerft | Schlachtschiff −4 Ticks | +3 |

Asterion bringt zusätzlich zur gewählten Doktrin das bisherige Grundeinkommen von 10 Requisition pro Spieltag. Varkos ist die feindliche Zitadelle. Ihre Eroberung beendet die Kampagne sofort, deshalb gibt es dort keine Wirtschaftswahl.

**Speicherformat v4** bleibt erhalten. Alte Spielstände beginnen ohne Doktrinen und mit den bisherigen Bauzeiten. Erst die Wahl einer Doktrin ergänzt die Buchungen in `state.charters`. Beim Laden werden Bauzeiten und Einnahmen aus diesen Entscheidungen rekonstruiert. Für die Rückkehr zu v2.1 behalte einen Export vor deiner ersten Wahl.

### Testpartie auf Helion

1. Sichere eine laufende Partie per JSON-Export. Öffne im Spielmenü **JSON importieren**, wähle den [Testspielstand](tests/fixtures/paket-c.json) und tippe auf **Laden**. Die Partie beginnt pausiert an Tag 5 mit 70 Requisition und +10 pro Tag. Asterion hat bereits Werft und Garnison.
2. Öffne auf Helion **Wirtschaft** und wähle **Ringwache**. Wechsle im Kodex zu Karth und wähle **Glutdocks**. Die Kasse steht auf 50. Unter **Einheiten** sinkt die Bauzeit der imperialen Fregatte von sechs auf zwei Ticks.
3. Schließe den Kodex und bestelle auf Asterion eine Fregatte. Das Guthaben fällt auf 20. Der Auftrag bleibt bei 0/2, auch nach einem Neuladen. Nach **Fortsetzen** ist die zweite Fregatte bei 1× nach zwei Sekunden fertig.
4. Zum Vergleich lade den Testspielstand erneut und wähle auf Helion **Zehnt**. Nach der Abbuchung bleiben 60 Requisition, das Tageseinkommen steigt auf 16. Bei **Fortsetzen** erreicht die Kasse zum nächsten Tageswechsel 76.

## Phase 2 · Paket B · v2.1.0

Bei Feindkontakt pausiert die Kampagne. **Automatisch** nutzt weiterhin die Vorschau aus Paket A. **Selbst führen** öffnet bei beidseitigem Widerstand das Gefechtsfeld. Unverteidigte Ziele lassen sich direkt auswerten. Ein Sieg im Orbit ändert nur die Orbitkontrolle. Erst eine erfolgreiche Landung erobert den Planeten.

1. Wähle links eine goldene Klasse des Imperiums und rechts ein rotes Chaos-Ziel. Die beiden Pfeile zeigen die geplanten Angriffe. Die Vorschau zeigt den tatsächlichen LP-Verlust und die ausgeschiedenen Einheiten. Chaos wählt unabhängig von deiner Eingabe.
2. **Salve** ist immer verfügbar. Pro Gefecht kannst du deine Reserve einmal verwenden. **Impuls** erhöht die Stärke um zwei je feuernder Einheit. **Schutz** blockiert den ganzen Gegenangriff dieser Runde. Mit „Runde spielen“ führen beide Seiten ihre Aktionen gleichzeitig aus, auch wenn eine der Klassen dabei ausscheidet.
3. Vor dem ersten Zug kehrst du mit „Zurück“ zur Übersicht zurück. Danach spielt **Rest auto** auf Wunsch das laufende Gefecht mit allen bisherigen Verlusten zu Ende. Im Bericht zeigt **Verlauf** die Ziele, Konter, Verluste und LP beider Seiten je Runde und die Überlebenden je Klasse. Die Kampagne bleibt nach dem Schließen pausiert.

Eine Einheit beginnt mit zweimal ihrer Stärke plus zwei Lebenspunkten (6, 8 oder 10 LP). Eine Salve nutzt die Stärke aller Überlebenden der gewählten Klasse und drei Zusatzpunkte pro passendem Konterpaar. Restschaden verfällt, sobald die Zielklasse ausgeschieden ist. Die Automatik bevorzugt direkte Abschüsse, dann den größten LP-Verlust. Sie setzt Impuls nur für zusätzliche Abschüsse ein. Spätestens nach acht Runden gewinnt die Seite mit mehr LP. Bei Gleichstand setzt sich im Orbit der Angreifer und am Boden die Verteidigung durch. Die unterlegene Seite verliert ihre eingesetzten Einheiten. Bei gleichzeitigem Ausfall beider Seiten bleibt eine Einheit der Siegerseite erhalten. Die Überlebenden erholen sich für das nächste Gefecht.

**Pausieren und speichern.** Die Rundenzüge laufen über die zentrale Befehlsprüfung. Die Animation hat keinen Einfluss auf die Simulation. Jeder bestätigte Zug löst einen Speicherversuch aus. Unter „?“ kannst du den Stand auch während des Gefechts exportieren. Alte v4-Spielstände bleiben lesbar. Ein laufendes Rundengefecht oder sein Bericht enthält zusätzlich die bestätigten Entscheidungen in `battle.orders`. Die neue Version rekonstruiert daraus Treffer und Reserven. Zum Weiterspielen mit v2.0 zuerst den Bericht schließen und dann exportieren.

### Testpartie über Moros

1. Sichere eine bestehende Partie per JSON-Export. Importiere [den Kontakt über Moros](tests/fixtures/paket-b.json) im Spielmenü.
2. Wähle **Selbst führen**, links Fregatte, rechts Schlachtschiff, **Schutz** und **Runde spielen**. Das Imperium hat 24 LP und Chaos 19 LP. Auch nach einem Neuladen ist die Reserve verbraucht.
3. Wähle **Rest auto** und **Abschließen**. Nach sechs Runden hält das Imperium mit einem Schlachtschiff und vier Trupps an Bord den Orbit. Der Boden gehört weiter Chaos.
4. Öffne **Bericht schließen & prüfen** und **Landung starten**. Wähle **Selbst führen**, Infanterie gegen Läufer, Schutz und eine Runde. Schließe mit **Rest auto** ab. Nach fünf Runden halten zwei Trupps Moros.
5. Für die Gegenprobe importiere die Datei erneut und spiele die erste Runde mit Fregatte gegen Fregatte und normaler Salve. Nach „Rest auto“ siegt Chaos. Der Bericht weist auch die vier verlorenen Trupps an Bord aus.

## Phase 2 · Paket A · v2.0.0

Die **Werft** baut drei Schiffsklassen. Die **Garnison** rekrutiert drei Truppentypen. Unter „Einheiten & Konter“ im Spielmenü kannst du die Modelle, Kosten, Bauzeiten und Waffen beider Seiten vergleichen. Chaos baut die Verteidigung von Moros ab Tick 30 mit einem eigenen Vorrat von 232 Requisition auf.

| Einsatz | Klasse | Imperium | Chaos | Stärke | Kontert | Schwäche |
| --- | --- | --- | --- | ---: | --- | --- |
| Orbit | Fregatte | Lichtfalke | Dorn | 2 | Schlachtschiff | Kreuzer |
| Orbit | Kreuzer | Aurelia | Nachtwind | 3 | Fregatte | Schlachtschiff |
| Orbit | Schlachtschiff | Bastion | Abgrund | 4 | Kreuzer | Fregatte |
| Boden | Infanterie | Legionäre | Aschenbund | 2 | Läufer | Elite |
| Boden | Elite | Goldene Wacht | Blutgarde | 3 | Infanterie | Läufer |
| Boden | Läufer | Koloss | Malmer | 4 | Elite | Infanterie |

Ein passendes Konterpaar bringt **drei Zusatzpunkte**. Zwei Fregatten gegen ein Schlachtschiff haben zusammen vier Basispunkte und erhalten einmal drei Punkte für das eine Ziel. Die höhere Summe gewinnt. Bei Gleichstand siegt im Orbit der Angreifer und am Boden die Verteidigung. Die unterlegene Seite verliert alle eingesetzten Einheiten. Für die Verluste des Siegers multipliziert das Spiel seine Einheitenzahl mit den gegnerischen Punkten, teilt durch die eigenen Punkte und rundet ab. Mindestens eine Einheit bleibt erhalten, die schwersten zuerst.

„Konter“ zeigt in der Route, bei der Landungsprüfung und im Gefecht die aktuellen Kräfte und jeden Bonus. In der Route kannst du zwischen Orbit und Boden wechseln. Der Bericht hält die ursprüngliche Aufstellung und die Verluste je Klasse fest. Die Vorschau erteilt keine Befehle und verändert den Pausenstatus nicht.

### Testpartie über Silex

1. Sichere deine laufende Partie per JSON-Export und lade den [Testspielstand](tests/fixtures/paket-a.json) über das Spielmenü. Die Datei stammt aus einer [regulär gespielten Kampagne](tests/scenario.ts).
2. Verlege die Flotte von Asterion nach Silex. Wähle „Alle“ und nimm eine Infanterie wieder heraus. Eine Infanterie, zwei Elite-Trupps und ein Läufer reisen mit. Starte die Zeit und pausiere nach der Ankunft nach sieben Sekunden bei 1×.
3. Wähle Silex und verlege nach Moros. Prüfe unter „Konter“ den Orbit mit 18 zu 18 und den Boden mit 21 zu 18 Punkten. Sende die Flotte und setze die Zeit fort. Nach zehn Sekunden bei 1× pausiert der Orbitkontakt automatisch.
4. Werte das Gefecht aus. Ein Schlachtschiff bleibt übrig. Chaos hält den Boden. Über „Bericht schließen & prüfen“ kannst du die Landung starten. Nach der Auswertung hält ein imperialer Läufer Moros.
5. Lade zum Vergleich denselben Spielstand und lass zusätzlich einen Elite-Trupp auf Asterion. Der Orbit bleibt gleich, aber bei 18 zu 18 Punkten hält Chaos den Boden.

Spielstände der Formate v1 bis v3 werden beim Laden in **v4** übernommen. Bisherige Schiffe zählen als Fregatten und Bodentrupps als Infanterie. V4 speichert die Klassen in der Warteschlange, am Boden, in Flügen, im Orbit, in der Vorschau und im Gefechtsbericht. Behalte einen Export des alten Formats, wenn du weiter mit v1.x spielen willst.

## Sektorkampagne

Unter „Info & Routen“ lassen sich alle acht Welten in Großansicht durchblättern. Helion trägt ein Ringsystem, Nivis einen zerbrochenen Eispanzer. Karth ist an den beleuchteten Industriebezirken zu erkennen, Lyra am Flussnetz, Silex am Canyon und Moros am violetten Sturmauge. Bei einer Eroberung bleibt das Planetenbild erhalten. Farbe und Symbol zeigen den aktuellen Besitz an.

„Info & Routen“ zeigt die stationierten Truppen und fertigen Garnisonen unabhängig von der Flotte im Orbit. Die Zahl neben dem Trupp gibt die Stückzahl an. Eine Garnison ist ein Gebäude und zählt bei einer Landung nicht als zusätzlicher Trupp. Der Bericht zeigt die Überlebenden und den neuen Bodenbesitz.

Unter „Flotten“ steht die nächste Ankunft ganz oben. Bei gleicher Ankunftszeit entscheidet die Flugnummer. Zum Vergleich in Pause zuerst von Karth nach Lyra starten und dann von Asterion einen Trupp nach Helion mitnehmen. Der Flug nach Helion steht mit 8 Sekunden vor dem nach Lyra mit 10 Sekunden. Bei 2× halbiert sich die angezeigte Restzeit. Erst „Fortsetzen“ bewegt die Schiffe. Tippe auf einen Flug, um den Zielplaneten auf der Karte zu zentrieren.

Die Vorschau beim Verlegen vergleicht deine Kräfte links mit den bekannten Gegnern rechts. Ändere die Beladung je Truppentyp und beobachte die Prognose. Die Vorschau zählt die geplante Flotte und bereits am Ziel eingetroffene Kräfte. Weitere Ankünfte und Bauabschlüsse können die Lage verändern.

Die Zahl am Reiter „Flotten“ zählt laufende Flüge und eigene Orbits über fremden oder neutralen Welten. Auch nach einer gescheiterten Landung bleiben die Schiffe hier auffindbar. Tippe auf den Planetennamen für die Karte oder auf „Prüfen“ für die Landungsvorschau. Mit den Pfeilen wechselst du zwischen gehaltenen Orbits.

„Bei Landung jetzt“ zeigt, wer bei automatischer Auswertung mit wie vielen Trupps den Boden halten würde. Die Vorschau zählt nur bereits eingetroffene Kräfte. Erst „Landung starten“ öffnet das Gefecht.

**Verstärkung vor der Landung.** Wenn Trupps fehlen, nennt der Bericht die nächste eigene Flotte mit Trupps im Anflug oder die kürzeste verfügbare direkte Route. „+1 · 7 s“ im Flottenreiter bedeutet, dass der nächste Transport bei aktuellem Tempo noch sieben Sekunden Flugzeit hat und einen Trupp bringt. In der Pause bleibt die Restzeit stehen.

„Bericht schließen & prüfen“ öffnet die Verstärkung direkt beim betroffenen Planeten. Die Partie bleibt pausiert. Auf der Karte erreichst du dieselbe Ansicht neben „Landung starten“. Jede direkte Route zeigt das Kräfteverhältnis mit der vorgeschlagenen Flotte und den derzeitigen Trupps im Orbit. „Route prüfen“ öffnet die Verlegung. Bereits eingeschiffte Trupps reisen mit. Die zusätzliche Beladung kannst du ändern.

Erst „Flotte senden“ erteilt den Auftrag. Nach Senden oder Abbrechen kehrst du zur Verstärkung am Ziel zurück. Ein Zielwechsel oder das Laden einer gespeicherten Vorschau führt zur normalen Verlegung.

Unter „Im Anflug“ siehst du die verbleibende Flugzeit und den frühesten Vorteil am Boden bei unveränderter Verteidigung. Gleichzeitige Transporte zählen zusammen. Erreicht Chaos den Orbit vorher oder gleichzeitig, warnt die Vorschau vor dem Feindkontakt. Nach der Ankunft kannst du bei einem Vorteil direkt „Landung starten“ wählen. Die Auswertung bleibt ein eigener Schritt. Die Karte erlaubt weiterhin eine riskante Landung.

Zum Ausprobieren schicke je einen Trupp von Asterion nach Helion und von Karth nach Lyra. Lass nach beiden Ankünften nur die Flotte von Helion nach Varkos weiterfliegen. Nach dem Orbitgefecht kannst du die Verstärkung aus Lyra prüfen. Mit dem zweiten Trupp steigt das Kräfteverhältnis am Boden nach sieben Sekunden bei 1× von 1:1 auf 2:1.

Im Gefechtsbericht markieren Krone und „Sieg“ die siegreiche Seite. Die Balken zeigen, welcher Anteil der Schiffe oder Bodentrupps übrig ist. Gehen im Orbit mit den Schiffen auch Trupps verloren, erscheint ihr Verlust in einer eigenen Zeile mit Fraktionssymbol. Darunter stehen die aktuellen Truppenzahlen im Orbit und am Boden. Eine fertige Garnison wechselt erst nach einer erfolgreichen Landung den Besitzer. Der Bericht lässt sich auch aus Spielständen im Format v3 öffnen.

Bei mehreren gleichzeitigen Kontakten zeigt „Weiter“ das nächste Gefecht. „Zur Karte“ zentriert nach dem letzten Bericht den betroffenen Planeten. Die Partie bleibt pausiert, bis du sie bewusst fortsetzt.

„Meldungen“ öffnet die letzten 64 Einträge. Filtere nach „Gefechte“, „Flotten“ oder „Ausbau“. Beim Nachlesen bleibt die Leseposition erhalten, wenn neue Meldungen eintreffen. Ein Tipp auf einen Eintrag zentriert den Planeten bei 150 % Zoom, bei einem Abflug den Zielplaneten. Der Fokus bleibt beim Drehen des Geräts erhalten, bis du die Karte selbst verschiebst, zoomst oder eine andere Welt auswählst. Die Spielzeit behält ihren bisherigen Status. Während einer offenen Verlegung kannst du das Log lesen. Bestätige die Route oder brich sie ab, um wieder Planeten aus dem Log auszuwählen.

## Grafiken und Medien

| Ort | Inhalt | Im Spiel |
| --- | --- | --- |
| [src/render](src/render/) | Sternenhimmel, Planeten, Routen, Markierungen und Flottenebene | Als Code eingebettet |
| [src/assets/sprites](src/assets/sprites/) | 38 transparente WebP-Grafiken | Als Daten-URLs eingebettet |
| [assets/preview](assets/preview/) | 18 freigegebene PNGs für Export und Bildvergleich | Ausgeschlossen |
| [scripts/blender](scripts/blender/) | Modellierung, Kamera, Licht und Export | Ausgeschlossen |
| [media/blender](media/blender/) | Lokale Szenen und ungekürzte Renderausgaben | Ausgeschlossen |
| [media/trailers](media/trailers/) | Externe Clips, Schnittprojekte und Trailer | Ausgeschlossen |

Die Produktionsordner enthalten im Repository nur ihre Anleitungen. Der Build weist Imports aus `media/`, `assets/preview/` und `assets/references/` sowie typische Video- und Quelldateien zurück. `check:bundle` prüft, dass jede Spielgrafik genau einmal vollständig enthalten ist, und erkennt ausgelagerte Ressourcen sowie eingebettete Audio- oder Videomedien.

## Offline-Ausgabe prüfen

Mit der Node-Version aus `.nvmrc` ausführen. Für die einmalige Einrichtung werden die Pakete und Chromium heruntergeladen.

```sh
npm ci
npx playwright install --only-shell chromium
npm run verify
npm run package:artifacts
```

Playwright testet die einzelne HTML-Datei unter ihrem neuen Namen über `file://` ohne Netzwerk. Die Paketierung kopiert den geprüften Build nach `dist-pages/index.html` und `dist-offline/vespera-im-schatten-von-varkos.html` und vergleicht beide SHA-256-Werte mit dem Original. Für die manuelle Abnahme reicht die Offline-Datei in einem leeren Ordner.

### Archiv abnehmen

1. Öffne das Archiv und blättere von 01 zurück zu 54. Prüfe im Verzeichnis die sieben Kapitel und die fünf Grenzraumwappen.
2. Wähle **Nietklans** und **Szenario**. Öffne unter **Weiterlesen** den Eintrag **Nivis** und gehe zurück. Die Auswahl steht wieder bei **Die Große Bergung** und **1 von 1**.
3. Wähle **Subsektor** und **Planet**. Ferrum-IX zeigt die Archivkarte ohne Wirtschaftsaktion. Unter **Xenos** und **Fraktion** erscheinen genau zwei Karten.
4. Importiere [Wrackwelle-Nivis.json](tests/fixtures/Wrackwelle-Nivis.json) in einer Testpartie. Starte die Bergung und lies KODEX-40. Die Requisition bleibt bei 50. Nach **Fortsetzen** steigt sie nach drei Ticks auf 59.

Der Standardlauf prüft das Archiv bei 320, 360, 390 und 430 CSS-Pixeln mit 100 und 130 % Schrift. Für alle 111 ganzzahligen Breiten nach dem Build in einer POSIX-Shell ausführen.

```sh
KODEX_MOBIL=voll npm run test:smoke -- tests/codex.spec.ts --grep Archivbreiten --project=Mobil
```
