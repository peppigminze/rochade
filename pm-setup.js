/* pm-setup.js – bindet die gemeinsame peppigminze-Leiste (pm-kit.js) an Rochade an.
   Farben kommen aus den CSS-Variablen der App, die Leiste folgt also dem gewählten Farbschema. */
export function mountBar({ sound, settings }) {
  if (!window.PMKit) return null;
  const kit = window.PMKit.mount({
    id: 'rochade', name: 'Rochade', container: document.getElementById('pmTop'), plain: true, mode: 'home',
    theme: {
      bg: 'var(--deep)', surface: 'var(--deep)', text: 'var(--ink)', muted: 'var(--soft)', accent: 'var(--gelb)', onAccent: 'var(--on)',
      line: 'var(--line)', lineStrong: 'var(--line)', font: 'Figtree, system-ui, sans-serif', head: '"Young Serif", Georgia, serif',
      mono: '"JetBrains Mono", ui-monospace, monospace', radius: 8,
    },
    sound, settings, fullscreen: true,
    info: {
      title: 'So funktioniert Rochade',
      intro: 'Schach spielen, Partien auswerten und lernen. Alles läuft im Browser, auch offline.',
      sections: [
        { h: 'Bereiche', keys: [
          ['Spielen', 'Gegen acht Computer-Gegner oder online gegen Freunde, mit oder ohne Uhr'],
          ['Analyse', 'Partie auswerten und Zug für Zug mit Erklärung durchgehen'],
          ['Training', 'Übungspartie mit Patzer-Warnung und Aufgaben aus deinen Fehlern'],
          ['Lernen', '28 Lektionen von den Figuren bis zum Endspiel'],
          ['Partien', 'Gespeicherte Partien öffnen oder neue als PGN laden'],
        ] },
        { h: 'Bedienung', keys: [
          ['Ziehen oder tippen', 'Figur bewegen, auch im Voraus als Premove'],
          ['Rechte Maustaste', 'Pfeil ziehen (Umschalt grün, Alt blau, Ctrl rot), am Handy über «Pfeile»'],
          ['← / →', 'Durch die Züge blättern'],
        ] },
        { h: 'Online gegen Freunde', p: 'Füge Freunde über ihren Benutzernamen hinzu und lade sie unter «Spielen» ein. Beim Spielen gibt es keine Tipps und keine Bewertung, die findest du in Training, Lernen und Analyse. Solange deine Online-Partie läuft, bleibt ihre Stellung auch in der Analyse gesperrt.' },
        { h: 'Konto', p: 'Mit dem peppigminze-Konto hast du Partien, Aufgaben und Lernstand auf jedem Gerät. Ohne Konto bleibt alles in diesem Browser.' },
      ],
    },
  });
  document.getElementById('gear').hidden = true; // die Leiste hat den Knopf
  return kit;
}
