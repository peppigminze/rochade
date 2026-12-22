// Rule-based guidance for the training game: development checklist, plans, and hints that do not give the move away.
import { Chess } from './chess.js';
import { see, VAL } from './review.js';
const NAME = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };
const dein = t => (t === 'q' ? 'deine ' : 'dein ') + NAME[t], deinen = t => (t === 'q' ? 'deine ' : 'deinen ') + NAME[t] + (t === 'p' ? 'n' : ''), Dein = t => (t === 'q' ? 'Deine ' : 'Dein ') + NAME[t];
const flip = c => c === 'w' ? 'b' : 'w', load = fen => new Chess(fen, { skipValidation: true });
const turned = (fen, c) => { const f = fen.split(' '); f[1] = c; f[3] = '-'; return load(f.join(' ')) };

// moves: the SAN moves of one side so far
export function setup(fen, side, moves) {
  const g = load(fen), r = side === 'w' ? 1 : 8, home = (sq, t) => { const p = g.get(sq + r); return p?.type === t && p.color === side };
  return [
    ['Bauer im Zentrum', moves.some(m => /^([a-h]x)?[de][45]/.test(m))],
    ['Springer entwickelt', !home('b', 'n') && !home('g', 'n')],
    ['Läufer entwickelt', !home('c', 'b') && !home('f', 'b')],
    ['König rochiert', moves.some(m => m.startsWith('O-O'))]];
}
const phase = g => { const n = g.board().flat().filter(p => p && 'nbrq'.includes(p.type)).reduce((t, p) => t + VAL[p.type], 0); return n <= 26 ? 'end' : g.moveNumber() <= 10 ? 'open' : 'mid' };

// Up to three goals for the side to move, most urgent first
export function plan(fen, moves) {
  const g = load(fen), me = g.turn(), opp = flip(me), out = [], all = g.board().flat().filter(Boolean), mine = all.filter(p => p.color === me), his = all.filter(p => p.color === opp), ph = phase(g), r1 = me === 'w' ? '1' : '8';
  const sum = a => a.reduce((t, p) => t + (p.type === 'k' ? 0 : VAL[p.type]), 0), diff = sum(mine) - sum(his);
  if (g.inCheck()) return ['Du stehst im Schach. Prüf der Reihe nach: Kannst du die Figur schlagen, etwas dazwischenstellen oder mit dem König weichen?'];
  const o = turned(fen, opp), risk = mine.filter(p => p.type !== 'k').map(p => ({ p, v: see(o, p.square) })).filter(x => x.v >= 1).sort((a, b) => b.v - a.v)[0];
  if (risk) out.push(`${Dein(risk.p.type)} auf ${risk.p.square} ist bedroht. Zieh ${risk.p.type === 'q' ? 'sie' : 'ihn'} weg, deck ${risk.p.type === 'q' ? 'sie' : 'ihn'} oder finde eine stärkere Gegendrohung.`);
  if (ph !== 'end') {
    const idle = mine.filter(p => 'nb'.includes(p.type) && p.square[1] === r1 && (p.type === 'n' ? 'bg' : 'cf').includes(p.square[0]));
    if (!moves.some(m => /^([a-h]x)?[de][45]/.test(m)) && ph === 'open') out.push('Besetz das Zentrum mit einem Bauern auf der d- oder e-Linie. Dann haben deine Figuren Platz.');
    if (idle.length > 2) out.push('Entwickle deine Figuren: am besten zuerst die Springer Richtung Zentrum, dann die Läufer. Zieh keine Figur zweimal ohne Grund.');
    else if (idle.length) out.push(`Noch nicht im Spiel: ${idle.map(p => dein(p.type) + ' auf ' + p.square).join(' und ')}. Bring ${idle.length > 1 ? 'sie' : 'ihn'} heraus, bevor du angreifst.`);
    const k = g.getCastlingRights(me); if ((k.k || k.q) && !moves.some(m => m.startsWith('O-O'))) out.push(k.k && !g.get('f' + r1) && !g.get('g' + r1) ? 'Dein König steht noch in der Mitte. Du kannst kurz rochieren, wenn die Felder nicht angegriffen sind.' : 'Dein König steht noch in der Mitte. Räum den Weg für die Rochade frei.');
  }
  if (diff >= 2) out.push('Du hast mehr Material. Tausch Figuren ab, aber möglichst keine Bauern: So kommst du in ein gewonnenes Endspiel.');
  else if (diff <= -2) out.push('Du hast weniger Material. Vermeide Abtausch, halt die Damen auf dem Brett und such aktive Figuren.');
  const pass = mine.filter(p => p.type === 'p' && !his.some(q => q.type === 'p' && Math.abs(q.square.charCodeAt(0) - p.square.charCodeAt(0)) < 2 && (me === 'w' ? q.square[1] > p.square[1] : q.square[1] < p.square[1]))).sort((a, b) => me === 'w' ? b.square[1] - a.square[1] : a.square[1] - b.square[1])[0];
  if (pass && ph === 'end') out.push(`Dein Bauer auf ${pass.square} ist ein Freibauer. Schieb ihn vor und unterstütz ihn mit König oder Turm.`);
  if (ph === 'end') out.push('Bring deinen König ins Zentrum. Im Endspiel ist er eine starke Figur.');
  const pawns = all.filter(p => p.type === 'p').map(p => p.square[0]), rooks = mine.filter(p => p.type === 'r'), open = [...'abcdefgh'].find(f => !pawns.includes(f) && !rooks.some(r => r.square[0] === f));
  if (open && rooks.some(r => pawns.includes(r.square[0]))) out.push(`Die ${open}-Linie ist offen. Stell einen Turm darauf.`);
  const target = his.filter(p => p.type === 'p' && !g.attackers(p.square, opp).length)[0];
  if (target && ph !== 'open') out.push(`Der Bauer auf ${target.square} ist ungedeckt. Greif ihn an und bind so gegnerische Figuren.`);
  if (ph === 'mid') {
    const free = mine.filter(p => 'nbr'.includes(p.type)).map(p => ({ p, n: g.moves({ square: p.square }).length })).sort((a, b) => a.n - b.n)[0];
    if (free && free.n <= 2) out.push(`Deine schlechteste Figur ist ${dein(free.p.type)} auf ${free.p.square}. Such ${free.p.type === 'q' ? 'ihr' : 'ihm'} ein besseres Feld.`);
  }
  return (out.length ? out : ['Kein dringendes Problem. Verbessere eine Figur, ohne etwas ungedeckt stehen zu lassen.']).slice(0, 3);
}
// What to look at again after a weak move, without naming the better one
export function nudge(after, reply, mateAgainst, material) {
  const g = load(after); if (mateAgainst) return 'Achte auf deinen König.'; if (!reply || !material) return 'Es gibt hier etwas deutlich Besseres.';
  const m = g.move(reply); if (m.captured) return `Schau nochmals auf ${deinen(m.captured)} auf ${m.to}.`;
  return m.san.includes('+') ? 'Welches Schach hat der Gegner jetzt?' : `Was kann ${m.piece === 'q' ? 'die gegnerische Dame' : 'der gegnerische ' + NAME[m.piece]} jetzt anstellen?`;
}
