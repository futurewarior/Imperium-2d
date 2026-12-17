# AGENTS.md - Verbindliches Entwicklungs-Protokoll  
  
## 1. Kern-Philosophie: Strategie vor Code  
  
- Schreibe NIEMALS sofort Code, wenn ein neues Feature, ein Bugfix oder eine Aenderung angefragt wird.  
- Liefere vor jeder Implementierung einen kompakten **3-Schritte-Loesungsplan**:  
  1. Architektur & Logik-Ansatz  
  2. Betroffene Dateien & Komponenten  
  3. Konkretes Pruefkriterium (Wie testen wir den Schritt?)  
- Warte nach dem Plan zwingend auf das explizite "Go" des Entwicklers, bevor Dateien erstellt oder geaendert werden.  
  
## 2. Arbeitsweise: Micro-Tasks & Stop-and-Ask  
  
- Zerlege komplexe Anforderungen immer in kleinstmoegliche, isoliert testbare **Micro-Tasks**.  
- Bearbeite immer nur EINEN Micro-Task gleichzeitig.  
- Nach Abschluss eines Micro-Tasks: Stoppe sofort, fasse zusammen, was geaendert wurde, erklaere kurz, wie der Schritt getestet werden kann, und warte auf die Freigabe fuer den naechsten Task.  
  
## 3. Code-Qualitaet & Clean Architecture  
  
- **Modularitaet:** Keine monolithischen Riesen-Dateien. Trenne Datenmodell, Geschaeftslogik, Persistenz, Rendering und UI-Komponenten sauber voneinander.  
- **Strikte Typisierung & Validierung:** Nutze saubere Typen und Schnittstellen (`strict: true`). Vermeide `any`, unklare Fallbacks oder stille Fehlerunterdrueckung.  
- **Bestandsaufnahme vor Aenderung:** Lies vor jeder Code-Aenderung zuerst die relevanten bestehenden Dateien, um Seiteneffekte und doppelte Strukturen zu verhindern.  
- **Saubere Abhaengigkeiten:** Installiere keine neuen Libraries oder Pakete ohne vorherige Ruecksprache.  
  
## 4. Projekt-Spezifika  
  
- **Projektname & Vision:**  
  - **Vespera: Im Schatten von Varkos** – ein duesteres Warhammer-40k-inspiriertes 2D-Sektor-Eroberungs-Strategiespiel (angelehnt an *Star Wars: Empire at War*).
  - Oberstes Designziel ist **radikale Lesbarkeit und klare Ursache-Wirkung**: Jeder Klick erzeugt eine sofort nachvollziehbare Reaktion auf der Karte und im HUD.  
- **MVP-Fokus (Out-of-Scope fuer v1.0):**  
  - **In-Scope (v1.0):** Spielbare Sektor-Strategiekarte (8–12 Planeten verbunden durch Warp-Routen), zwei Fraktionen (**Imperium der Menschheit** als Spieler vs. **Chaos** als KI), Echtzeit mit aktiver Pause, Ressourcenwirtschaft (Requisition und Einkommen pro Zeiteinheit), Bauwesen (Werften, Garnisonen/Kasernen), Flottenbewegung entlang gueltiger Warp-Routen, getrennte **Orbit- und Landungsgefechte (Auto-Resolve)** sowie klares Kampagnenziel (gegnerische Hauptwelt erobern, eigene Hauptwelt halten).  
  - **Out-of-Scope (v1.0 – erst ab v2.0+):** Echtzeit-Raumschlachten, Echtzeit-Bodenschlachten, weitere Fraktionen (Orks, Tyraniden, Eldar etc.), eingebettete Sprachausgabe (TTS) und Video-Trailer.  
- **Umgebung & Datenhaltung:**  
  - **Cloud-Workflow & Dual-Auslieferung:** Entwicklung ueber GitHub und Codex Cloud (optimiert fuer mobiles wie Desktop-Arbeiten). Ein einzelner Build erzeugt zwei byte-identische Ausgaben (per SHA-256-Hashvergleich geprueft): `index.html` fuer den GitHub-Pages-Spiel-Link (schnelle Tests am Smartphone) und `vespera-im-schatten-von-varkos.html` als eigenstaendige Offline-Datei.
  - **Offline-Anforderung:** Die ausgelieferte HTML-Datei enthaelt alle zum Spielen erforderlichen Ressourcen (alle Kartenelemente auf Canvas gezeichnet, HUD-Symbole direkt eingebettet, keine ausgelagerten Dateien aus `public/`). Sie startet in einem ansonsten leeren Verzeichnis ueber `file://` ohne Entwicklungsserver und ohne Netzwerkanfragen waehrend des Spielens (Zielbrowser: Desktop-Chromium/Chrome und Android-Browser).  
  - **Datenhaltung & Speicherstaende:** Autosave via `localStorage` (mit sichtbarer Statusanzeige im UI, z. B. "Gespeichert" oder Warnhinweis auf manuellen Export) plus vollstaendiger JSON-Export und -Import im Spielmenue. Gespeichert werden Version des Speicherformats, Ressourcen, Besitzverhaeltnisse, Einheiten, Schaeden, laufende Bauauftraege sowie Reiseziele und Fortschritte. Imports werden vor dem Uebernehmen validiert; geladene Partien starten immer pausiert.  
  - **Namenswechsel und Kompatibilitaet:** Der oeffentliche Titel und der Dateistamm stehen in `src/data/branding.json`. Behalte den Autosave-Schluessel `imperium-2d:autosave`, die JSON-Kennung `imperium-2d`, Speicherformat v4 mit Migration von v1 bis v3 sowie die Kennung und Originaltexte des Kodexpakets (KODEX-01 bis KODEX-54) bei. Das Offline-Spielmenue erklaert den Umzug per JSON-Export aus der alten Datei und Import in die neue Datei. Repo- und Pages-URL bleiben bestehen.
- **Kern-Workflow, Architektur & UI-Regeln:**  
  - **Ordnerstruktur & Verantwortlichkeiten:**  
    - `src/sim/` – Verbindlicher Spielzustand, Befehlspruefung, Wirtschaft, Bewegung, Gefechte und Siegbedingungen (komplett unabhaengig von DOM, Canvas und Browser-Framerate).  
    - `src/data/` – Statische Definitionen mit stabilen Kennungen (IDs) fuer Planeten, Warp-Routen, Einheiten und Gebaeude.  
    - `src/render/` – HTML5-Canvas-2D-Darstellung, Kamera, Zoom und Kartenverschiebung (Pan).  
    - `src/ui/` – Auswahlsteuerung, Befehlsvorschau, HUD, Panels, Meldungen und Dialoge.  
    - `src/persistence/` – Speicherformat, Importvalidierung, Autosave-Anbindung und JSON-Dateiexport/-import.  
    - `src/main.ts` – Verbindet Simulation, Zeitsteuerung, Rendering, UI und Persistenz.  
  - **Verbindliche Simulationsregeln:**  
    1. *Gemeinsamer Befehlsweg:* Spieler und KI senden ihre Aktionen an dieselbe zentrale Befehlspruefung. Der Renderer liest den Zustand ausschliesslich und veraendert keine Ressourcen oder Besitzverhaeltnisse.  
    2. *Unabhaengige Simulationszeit:* Feste Simulations-Zeitschritte und festgelegte Reihenfolge gleichzeitiger Ereignisse; Bildschirm-FPS bestimmen keine Spielregeln.  
    3. *Strikte Pausenregel:* Waehrend der Pause werden gueltige Befehle angenommen und Kosten sofort einmalig abgezogen (mit klarer Rueckmeldung wie "Werft in Auftrag – wartet auf Fortsetzen"); Baufortschritt, Reisen und Einkommens-Ticks stehen still.  
    4. *Eindeutige Gefechts- & Eroberungsregel:* Begegnungen pausieren die Partie automatisch und oeffnen das Gefechtsfenster. "Gefecht auswerten" wendet das Auto-Resolve-Ergebnis einmalig an; der Bericht bleibt bis zum manuellen Schliessen sichtbar und die Partie bleibt danach pausiert. **Orbitkontrolle und Planeteneroberung sind getrennt:** Ein Raumgefecht uebertraegt noch keinen Bodenbesitz; fuer die Eroberung ist eine erfolgreiche (automatisch berechnete) Landung erforderlich.  
  - **UI- & Mobile-Regeln:**  
    - *Layout:* Dauerhaft sichtbare kompakte Missionszielanzeige (mit Hervorhebung der Ziel-Hauptwelt), obere Statusleiste (Requisition, Einkommen pro Spieltag/Zeiteinheit, deutlich sichtbarer Pausen-/Tempostatus, Spielversion + kurzer Commit-Hash), groesstmoegliche Sternenkarte, Aktionspanel am Desktop rechts und am Handy als einklappbares, intern scrollbares Bottom-Sheet unten, sowie Meldungslog und Spielmenue.  
    - *Trennung von Auswaehlen und Befehlen:* Antippen eines Planeten oder einer Flotte oeffnet zunaechst die Inspektion. Flottenbewegungen nutzen einen expliziten Modus ("Verlegen") mit hervorgehobenen erreichbaren Zielen, Routen-/Reisezeit-Vorschau und Bestaetigung. Nicht verfuegbare Aktionen nennen den konkreten Grund (z. B. "40 Requisition fehlen", "Werft erforderlich").  
    - *Touch & Barrierefreiheit:* Bedienbare Touch-Ziele mindestens `44 x 44` CSS-Pixel; kein horizontales Scrollen der Webseite; Karten-Panning und Zoomen loesen beim Loslassen keinen Klickbefehl aus; alle Aktionen funktionieren ohne Hover, Rechtsklick oder Tastatur; Fraktionen werden immer gemeinsam ueber **Farbe + Symbol/Kuerzel** gekennzeichnet.  
- **Verbindlicher Tech-Stack & Qualitaets-Leitplanken:**  
  - **Stack:** TypeScript (`strict: true`), Vite + `vite-plugin-singlefile`, HTML5 Canvas 2D + responsives HTML/CSS-HUD, Vitest (`vitest run`) und Playwright (inkl. echtem `file://`-Offline-Test und Pruefung auf 0 unerwartete Netzwerkanfragen).  
  - **Reproduzierbare Umgebung:** Festgelegte Node-Version, eingechecktes `package-lock.json`, CI-Installation ausschliesslich via `npm ci`.  
  - **Verbindliche npm-Skripte:**  
    - `npm run dev` – Vite-Entwicklungsserver starten.  
    - `npm run typecheck` – Vollstaendige TypeScript-Pruefung (`tsc --noEmit`) ueber Quell-, Test- und Konfigurationsdateien.  
    - `npm test` – Vitest-Logiktests einmalig mit `vitest run` ausfuehren.  
    - `npm run build` – Single-File-Build erzeugen.  
    - `npm run check:bundle` – Pruefen, ob die erzeugte HTML vollstaendig ist und keine externen Assets auslagert.  
    - `npm run test:smoke` – Playwright-Browsertest gegen die gebaute Ausgabe (inkl. `file://`) ausfuehren.  
    - `npm run package:artifacts` – Gepruefte Ausgabe als `index.html` (Pages) und `vespera-im-schatten-von-varkos.html` (Download) bereitstellen und Byte-Identitaet per Hash verifizieren.
    - `npm run verify` – `typecheck`, `test`, `build`, `check:bundle` und `test:smoke` in fester Reihenfolge ausfuehren.  
  - **GitHub Actions Pipeline:** Eine gemeinsame Workflow-Datei mit zwei abhaengigen Jobs (`needs`) und Concurrency-Schutz (aeltere Laeufe ueberschreiben keine neueren Deployments):  
    - *Job 1 (Pruefen & Bauen):* Checkout, `npm ci`, `npm run verify`, `npm run package:artifacts`, Upload der herunterladbaren `vespera-im-schatten-von-varkos.html` und Vorbereitung des Pages-Artefakts.
    - *Job 2 (GitHub Pages Deployment):* Wartet via `needs` auf erfolgreichen Job 1, laeuft ausschliesslich bei Push auf `main` mit `pages: write` und `id-token: write` und veroeffentlicht das bereits gebaute Artefakt ohne Neubau.  
  
## 5. Initiale Micro-Task-Roadmap  
  
1. **Micro-Task 1 – Projekt-Fundament, bedienbare Mini-Sternenkarte & End-to-End-Lieferpipeline:**  
   - Projekt-Setup (TypeScript, Vite, `vite-plugin-singlefile`, Vitest, Playwright, feste Node-Version, `package-lock.json`) sowie die Grundstruktur (`src/data/`, `src/sim/`, `src/render/`, `src/ui/`, `src/persistence/`, `src/main.ts`).  
   - Minimale bedienbare Sternenkarte (4 Beispielplaneten mit Warp-Routen, Zoom/Pan ohne Fehlklicks beim Loslassen, Planeten-Auswahl im responsiven Desktop-/Mobile-Panel, Pause/Fortsetzen-Schalter, Versions-/Commit-Anzeige).  
   - Einrichtung aller `npm`-Verifikationsskripte (`verify`, `check:bundle`, `test:smoke`, `package:artifacts`) und der gemeinsamen GitHub-Actions-Pipeline (Download-Artefakt `vespera-im-schatten-von-varkos.html` + GitHub-Pages-Testlink `index.html`).
2. **Micro-Task 2 – Deterministische Simulationsuhr, Pausenregel & Ressourcenwirtschaft:**  
   - Feste Simulations-Ticks in `src/sim/`, zentraler Befehls-Dispatcher, strikte Pausenlogik (Befehle sofort annehmen, Zeit/Produktion pausieren) und Einkommens-Ticks (Requisition pro Spieltag).  
   - Vitest-Nachweise fuer Determinismus und Pausenverhalten.  
3. **Micro-Task 3 – Gebaeudebau, Bauplaetze & Einheiten-Rekrutierung:**  
   - Gebaeude- und Einheiten-Definitionen in `src/data/` (Werft, Garnison, Raumschiffe, Bodentruppen), Bauauftraege mit sichtbarem Fortschritt, Baukosten-Abzug und klaren Begruendungen bei gesperrten Aktionen.  
   - Vitest-Tests fuer Bau-Warteschlangen, Kostenabzug und Voraussetzungen.  
4. **Micro-Task 4 – Flottenbewegung, "Verlegen"-Modus & Routenvorschau:**  
   - Expliziter Verlegen-Modus im UI mit Hervorhebung erreichbarer Nachbarplaneten, Vorschau von Route, Reisezeit und bekannten Gegnerkraeften, Bestaetigungs- und Abbruch-Buttons sowie animierter Flottenbewegung auf dem Canvas.  
   - Vitest-Tests fuer gueltige Warp-Routen und exakte Ankunftszeiten.  
5. **Micro-Task 5 – Getrennte Orbit- & Landungsgefechte (Auto-Resolve) + Basis-KI:**  
   - Automatische Pause bei Feindkontakt, Gefechtsfenster mit explizitem Befehl "Gefecht auswerten", einmalige Schadensberechnung, Trennung zwischen Orbitkontrolle und Bodenlandung (Planeteneroberung) sowie eine deterministische Chaos-KI ueber denselben Befehlsweg.  
   - Vitest-Tests fuer Orbit- vs. Bodenbesitz und einmalige Gefechtsauswertung.  
6. **Micro-Task 6 – Persistenz: Autosave-Status, JSON-Export & validierter JSON-Import:**  
   - Umsetzung von `src/persistence/` mit Format-Versionierung, `localStorage`-Autosave inklusive sichtbarer Statusanzeige im HUD, JSON-Dateiexport und geprueftem JSON-Import (Start im pausierten Zustand, unveraenderter Spielstand bei ungueltigen Dateien).  
   - Vitest- und Playwright-Tests fuer Speichern/Laden waehrend laufender Bau- und Reisevorgaenge sowie Fehlerfaelle.  
7. **Micro-Task 7 – Vollstaendige v1.0-Sektorkampagne, Siegbedingungen & Mobile-Feinschliff:**  
   - Ausbau auf 8–12 Planeten im Vespera-Subsektor mit Hauptwelten, dauerhafter Missionszielanzeige (inkl. Ziel-Hervorhebung), Meldungsprotokoll, Sieg-/Niederlage-Auswertung sowie abschliessender Touch- und Offline-Pruefung (`file://`).  
