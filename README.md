# Rochade

Eine private Schach-App im Browser: spielen, auswerten, lernen. Ohne Build-Schritt, offline nutzbar, auf Wunsch mit peppigminze-Konto.

- **Spielen:** acht Computer-Gegner, Uhr, mehrere Premoves hintereinander, bewusst ohne Tipps und Bewertung
- **Online:** Freunde über den Benutzernamen hinzufügen und gegen sie spielen, mit oder ohne Uhr, Remis, Revanche
- **Pfeile:** rechte Maustaste ziehen (Umschalt grün, Alt blau, Ctrl rot) oder am Handy den Knopf „Pfeile“ nutzen
- **Auswertung:** jeder Zug von brillant bis Patzer, Genauigkeit, Verlauf, Schlüsselmomente und eine Begründung, warum ein Zug gut oder schlecht war
- **Durchgang:** die Partie Zug für Zug mit Erklärung und bestem Zug, in Claude von Claude geschrieben, sonst aus eingebauten Regeln
- **Training:** Übungspartie mit Patzer-Warnung, Chancen-Hinweisen und Plan-Hilfe, dazu eigene Fehler als Aufgaben
- **Lernen:** 28 Lektionen von den Figuren bis zum Endspiel
- **Einstellungen:** Bretter, Figuren, Farbschema und Spielverhalten
- **Konto:** mit dem peppigminze-Konto sind Partien, Aufgaben und Lernstand auf jedem Gerät

## Online stellen und installieren

1. Auf GitHub **Settings → Pages** öffnen, bei „Source“ **Deploy from a branch** und dann `main` mit `/ (root)` wählen.
2. Nach ein bis zwei Minuten läuft die App unter <https://peppigminze.github.io/rochade/>.
3. Android: in Chrome im Menü „App installieren“. iPhone: in Safari teilen und „Zum Home-Bildschirm“.

## Lokal starten

```bash
python3 -m http.server 8000
```

Dann <http://localhost:8000> öffnen. Direkt per Doppelklick auf `index.html` geht es nicht, weil Browser Module so nicht laden.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `index.html` | Aufbau und Gestaltung |
| `app.js` | Brett, Spiel, Analyse, Training, Einstellungen |
| `review.js` | Einstufung der Züge |
| `explain.js` | Begründungen zu den Zügen, ohne KI |
| `plan.js` | Aufbau-Liste und Pläne für die Übungspartie |
| `lessons.js` | Lektionen |
| `konto.js` | Anmelden, Abmelden und Status des Abgleichs (die Datenlogik steht in `app.js`) |
| `pm-setup.js` | peppigminze-Leiste und Anleitung |
| `online.js` | Freunde und Online-Partien |
| `pm-kit.js`, `pm-cloud.js`, `pm-friends.js` | gemeinsame peppigminze-Bausteine, nie hier ändern |
| `fonts/` | Figtree, Young Serif und JetBrains Mono, selbst gehostet (SIL OFL) |
| `sw.js`, `manifest.json` | Installation und Offline-Betrieb |
| `engine.js` | Stockfish.js 19 lite (WebAssembly eingebettet), `engine-asm.js` als Ersatz |
| `chess.js` | Schachregeln |

Ohne Konto liegen die Daten nur im Browser. Mit Konto liegen sie zusätzlich in Firebase unter `apps/rochade/users/{uid}/`, laufende Online-Partien unter `apps/rochade/matches/`. Ohne Konto kommen sie über „Datensicherung“ in den Einstellungen auf ein anderes Gerät.

## Lizenz

GPLv3, siehe `LICENSE`, weil [Stockfish.js](https://github.com/nmrugg/stockfish.js) enthalten ist. [chess.js](https://github.com/jhlywa/chess.js) steht unter der BSD-2-Clause-Lizenz:

> 
> Copyright (c) 2025, Jeff Hlywa (jhlywa@gmail.com)
> All rights reserved.
> 
> Redistribution and use in source and binary forms, with or without
> modification, are permitted provided that the following conditions are met:
> 
> 1. Redistributions of source code must retain the above copyright notice,
>    this list of conditions and the following disclaimer.
> 2. Redistributions in binary form must reproduce the above copyright notice,
>    this list of conditions and the following disclaimer in the documentation
>    and/or other materials provided with the distribution.
> 
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
> AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
> IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
> ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE
> LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
> CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
> SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
> INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
> CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
> ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
> POSSIBILITY OF SUCH DAMAGE.
> 
