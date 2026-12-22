// Move classification for the game review. Thresholds are in points of winning chance (0 to 100).
import { Chess } from './chess.js';
export const KL = {
  bril: { n: 'Brillant', i: '!!', c: '#0f9a96', t: 'ein brillanter Zug' }, great: { n: 'Grossartig', i: '!', c: '#3a78c9', t: 'ein grossartiger Zug' },
  best: { n: 'Bester Zug', i: '★', c: '#468f3d', t: 'der beste Zug' }, exc: { n: 'Sehr gut', i: '✓', c: '#5f9a3f', t: 'ein sehr guter Zug' },
  good: { n: 'Gut', i: '•', c: '#71895f', t: 'ein guter Zug' }, book: { n: 'Buchzug', i: 'B', c: '#96704c', t: 'ein Buchzug' }, forced: { n: 'Erzwungen', i: '→', c: '#6e7885', t: 'der einzige legale Zug' },
  inac: { n: 'Ungenau', i: '?!', c: '#f2c230', d: 1, t: 'ungenau' }, miss: { n: 'Verpasst', i: '✕', c: '#c9562a', t: 'eine verpasste Chance' }, mist: { n: 'Fehler', i: '?', c: '#ef9234', d: 1, t: 'ein Fehler' }, blun: { n: 'Patzer', i: '??', c: '#d3323f', t: 'ein Patzer' } };
export const BAD = ['inac', 'miss', 'mist', 'blun'], KEY = ['bril', 'great', 'miss', 'mist', 'blun'];
export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
// Static exchange: what the side to move can win by capturing on one square
export function see(g, sq) {
  const m = g.moves({ verbose: true }).filter(m => m.to === sq && m.captured).sort((a, b) => VAL[a.piece] - VAL[b.piece])[0];
  if (!m) return 0; g.move(m); const v = VAL[m.captured] - see(g, sq); g.undo(); return Math.max(0, v);
}
function sacrifices(before, uci) {
  const g = new Chess(before), m = g.move(uci); if (g.isGameOver()) return false;
  const most = Math.max(0, ...g.board().flat().filter(p => p?.color === m.color && !'pk'.includes(p.type)).map(p => see(g, p.square)));
  return most - (m.captured ? VAL[m.captured] : 0) >= 2;
}
// w = winning chance for the moving side: before, second best move, after
export function classify({ fen, uci, best, loss, prevLoss, second, after, top, book, prev }) {
  const g = new Chess(fen), all = g.moves({ verbose: true }), m = all.find(x => x.lan === uci);
  if (book) return 'book'; if (all.length === 1) return 'forced'; if (m.san.endsWith('#')) return 'best';
  if (loss < 3 && after >= 45 && (second ?? 0) < 95 && sacrifices(fen, uci)) return 'bril';
  if (uci === best || loss < .3) {
    const retake = prev && prev.cap && prev.uci.slice(2, 4) === m.to, free = m.captured && see(new Chess(fen), m.to) >= 1;
    return second != null && top - second >= 12 && after >= 35 && !retake && !free ? 'great' : 'best';
  }
  if (loss < 2) return 'exc'; if (loss < 5) return 'good'; if (loss < 10) return 'inac';
  if (prevLoss >= 10 && after >= 40) return 'miss';
  return loss < 20 ? 'mist' : 'blun';
}
