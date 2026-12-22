// Plain-language reasons for a move, derived from the engine's lines. Every claim about material is checked against the line itself.
import { Chess } from './chess.js';
import { see, VAL } from './review.js';
const NOM = { p: 'der Bauer', n: 'der Springer', b: 'der Läufer', r: 'der Turm', q: 'die Dame', k: 'der König' };
const AKK = { p: 'den Bauern', n: 'den Springer', b: 'den Läufer', r: 'den Turm', q: 'die Dame', k: 'den König' };
const up = s => s[0].toUpperCase() + s.slice(1);
const de = san => san.replace(/[QRBN]/g, c => ({ Q: 'D', R: 'T', B: 'L', N: 'S' })[c]);
const load = fen => new Chess(fen, { skipValidation: true });
const flip = c => c === 'w' ? 'b' : 'w';
const balance = (g, side) => g.board().flat().reduce((t, p) => p && p.type !== 'k' ? t + (p.color === side ? 1 : -1) * VAL[p.type] : t, 0);
// Material change for one side once the captures at the start of a line have settled
export function net(fen, line, side) {
  const g = load(fen), start = balance(g, side), ms = []; for (const u of line) { try { ms.push([g.move(u), balance(g, side)]) } catch { break } }
  let v = 0; for (let i = 0; i < ms.length && i < 7; i++) if (!ms[i + 1]?.[0].captured) v = ms[i][1] - start;
  return v;
}
// Pieces the piece on sq attacks at the same time (king, more valuable, or undefended pieces)
function fork(g, sq) {
  const p = g.get(sq); if (!p || see(g, sq) > 0) return null;
  const t = g.board().flat().filter(x => x && x.color !== p.color && x.type !== 'p' && g.attackers(x.square, p.color).includes(sq) && (x.type === 'k' || VAL[x.type] > VAL[p.type] || !g.attackers(x.square, x.color).length));
  return t.length > 1 ? t.sort((a, b) => VAL[b.type] - VAL[a.type]).slice(0, 3).map(x => AKK[x.type]) : null;
}
// The piece that just moved is captured for clearly more than it took
const drops = (after, reply, m) => { const g = load(after), r = g.move(reply); return r.to === m.to && r.captured && see(load(after), r.to) - (m.captured ? VAL[m.captured] : 0) >= 2 };
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a.at(-1);
const worth = v => v >= 8 ? 'entscheidendes Material' : v >= 5 ? 'Material im Wert eines Turms' : v >= 3 ? 'Material im Wert einer Leichtfigur' : v >= 2 ? 'Material im Wert von zwei Bauern' : 'einen Bauern';

// a, b = {pv, mate} for the position before and after the move, mate counted from White's side.
// Returns {bad: what goes wrong, missed: what the better move offered, good: what the move achieves}
export function explain({ fen, uci, a, b, kind, retake }) {
  const g = load(fen), side = g.turn(), s = side === 'w' ? 1 : -1, m = g.move(uci), after = g.fen(), out = { bad: '', missed: '', good: '', reply: b.pv?.[0] || '' };
  if (g.isCheckmate()) { out.good = 'Das ist Matt.'; return out }
  if (g.isStalemate()) { out.bad = 'Das ist Patt: Der Gegner hat keinen Zug mehr, die Partie endet remis.'; return out }
  const mine = net(fen, [uci, ...(b.pv || [])], side), ideal = net(fen, a.pv || [], side), bad = ['inac', 'miss', 'mist', 'blun'].includes(kind);
  if (bad) {
    // what the opponent can do now
    const short = (b.pv?.length || 0) < 4, quick = () => { const h = load(after), r = h.move(b.pv[0]), f = fork(h, r.to); return f && `Das erlaubt die Gabel ${de(r.san)}: Sie greift zugleich ${list(f)} an.` };
    if (b.mate && b.mate * s < 0) out.bad = `Das erlaubt Matt in ${Math.abs(b.mate)}, beginnend mit ${de(load(after).move(b.pv[0]).san)}.`;
    else if (b.pv?.length && mine <= -1 && (mine < ideal - .9 || drops(after, b.pv[0], m))) {
      const h = load(after), r = h.move(b.pv[0]), san = de(r.san), won = r.captured ? VAL[r.captured] : 0, f = -mine > won + 1 && fork(h, r.to);
      if (f) out.bad = `Das erlaubt die Gabel ${san}: Sie greift zugleich ${list(f)} an.`;
      else if (r.captured && (r.to === m.to || -mine <= won + 1) && see(load(after), r.to) >= 1) {
        const own = load(after), guarded = own.attackers(r.to, side).length > 0;
        out.bad = r.to === m.to ? `${up(NOM[r.captured])} auf ${r.to} geht verloren: ${san} schlägt ${r.captured === 'q' ? 'sie' : 'ihn'}${guarded ? ', und die Deckung reicht nicht' : ', und nichts deckt das Feld'}.`
          : `${up(NOM[r.captured])} auf ${r.to} hängt: ${guarded ? 'Er ist zu wenig gedeckt' : 'Er ist ungedeckt'}, und ${san} gewinnt ${worth(-mine)}.`.replace(/^(Die Dame.*?: )Er/, '$1Sie');
      } else out.bad = `Nach ${san} verliert ${side === 'w' ? 'Weiss' : 'Schwarz'} ${worth(-mine)}.`;
    }
    if (!out.bad && short && b.pv?.length && kind !== 'inac') out.bad = quick() || '';
    // what the better move would have done
    if (a.pv?.length && a.pv[0] !== uci) {
      const h = load(fen), x = h.move(a.pv[0]), san = de(x.san), f = fork(h, x.to);
      if (a.mate && a.mate * s > 0) out.missed = a.mate * s === 1 ? `${san} wäre sofort Matt gewesen.` : `${san} hätte Matt in ${Math.abs(a.mate)} erzwungen.`;
      else if (ideal >= 1 && ideal > mine + .9) out.missed = x.captured && see(load(fen), x.to) >= 1 ? `${san} hätte ${worth(ideal)} gewonnen, denn ${NOM[x.captured]} auf ${x.to} war angreifbar.` : f ? `${san} wäre eine Gabel gegen ${list(f)} gewesen.` : `${san} hätte ${worth(ideal)} gewonnen.`;
      else if (x.isKingsideCastle() || x.isQueensideCastle()) out.missed = 'Die Rochade hätte den König in Sicherheit gebracht.';
      else if (!out.bad && g.moveNumber() <= 12 && 'nb'.includes(x.piece) && x.from[1] === (side === 'w' ? '1' : '8')) out.missed = `${san} hätte ${AKK[x.piece]} entwickelt.`;
      else if (out.bad && ideal > mine + .9) out.missed = `${san} hätte das verhindert.`;
    }
    const lost = r => new RegExp(side === 'w' ? '[KQ]' : '[kq]').test(r);
    if (!out.bad && m.piece === 'k' && !m.isKingsideCastle() && !m.isQueensideCastle() && lost(fen.split(' ')[2]) && !lost(after.split(' ')[2])) out.bad = 'Der König verliert damit das Recht zu rochieren.';
    else if (!out.bad && m.piece === 'q' && load(fen).moveNumber() <= 6 && b.pv?.length) { const h = load(after), r = h.move(b.pv[0]); if (h.attackers(m.to, flip(side)).includes(r.to)) out.bad = `Die Dame kommt früh heraus, und ${de(r.san)} greift sie mit Tempo an.` }
    if (!out.bad && !out.missed && b.pv?.length) out.bad = `${!short && mine > -1 && ideal < mine + .9 ? 'Es geht kein Material verloren, aber die' : 'Die'} Stellung wird schlechter. Stark ist nun ${de(load(after).move(b.pv[0]).san)}.`;
    return out;
  }
  if (['book', 'forced'].includes(kind)) return out;
  const f = fork(g, m.to), gain = m.captured && see(load(fen), m.to);
  if (b.mate && b.mate * s > 0) out.good = `Das erzwingt Matt in ${Math.abs(b.mate)}.`;
  else if (kind === 'bril') out.good = mine < 0 ? 'Das Opfer kostet vorerst Material, aber die Stellung ist es wert.' : 'Ein Opfer, das aufgeht: Auch wenn der Gegner das Material nimmt, hält die Stellung.';
  else if (!retake && gain >= 1 && mine >= 1) out.good = `Das gewinnt ${worth(mine)}.`;
  else if (f && mine >= 1) out.good = `Eine Gabel gegen ${list(f)}.`;
  else if (kind === 'great') out.good = 'Alle anderen Züge wären deutlich schwächer gewesen.';
  else if (m.isKingsideCastle() || m.isQueensideCastle()) out.good = 'Der König steht sicher, und der Turm kommt ins Spiel.';
  return out;
}

// What a sound move is for, when nothing tactical happens. At most two short sentences.
export function idea({ fen, uci, retake }) {
  const g = load(fen), side = g.turn(), opp = flip(side), was = g.inCheck(), home = side === 'w' ? '1' : '8', m = g.move(uci), out = [];
  const safe = see(g, m.to) === 0, name = AKK[m.piece];
  if (m.isKingsideCastle() || m.isQueensideCastle()) return 'Der König steht sicher, und der Turm kommt ins Spiel.';
  if (m.promotion) out.push(`Der Bauer wird umgewandelt: Auf ${m.to} steht jetzt ${NOM[m.promotion]}.`);
  else if (m.captured && retake) out.push(`Schlägt auf ${m.to} zurück.`);
  else if (m.captured) out.push(`Schlägt ${AKK[m.captured]} auf ${m.to}.`);
  if (was) out.push('Wehrt das Schach ab.');
  if (g.inCheck()) out.push('Gibt Schach, der Gegner muss reagieren.');
  if (!was && !m.captured && m.piece !== 'p' && m.piece !== 'k') { const f = fen.split(' '); f[1] = opp; f[3] = '-'; const h = load(f.join(' ')); if (!g.inCheck() && see(h, m.from) >= 1 && safe) out.push(`Bringt ${name} aus dem Angriff.`) }
  if (safe && !g.inCheck()) { // what the moved piece could win next if the opponent did nothing
    const f = g.fen().split(' '); f[1] = side; f[3] = '-'; const h = load(f.join(' '));
    const t = h.board().flat().filter(x => x?.color === opp && x.type !== 'k' && h.attackers(x.square, side).includes(m.to)).map(x => ({ x, v: see(h, x.square) })).filter(o => o.v >= 1).sort((a, b) => b.v - a.v)[0];
    if (t) out.push(`Bedroht ${AKK[t.x.type]} auf ${t.x.square}.`);
  }
  if ('nb'.includes(m.piece) && m.from[1] === home && !m.captured) out.push(`Entwickelt ${name}.`);
  if (m.piece === 'p' && /^[de][45]$/.test(m.to) && !m.captured) out.push('Besetzt das Zentrum.');
  else if (m.piece === 'p' && g.moveNumber() <= 10 && /^[cf][45]$|^[cde][36]$/.test(m.to) && !m.captured) out.push('Stützt oder bekämpft das Zentrum.');
  if (m.piece === 'r' && !m.captured && m.from[0] !== m.to[0] && !g.board().flat().some(x => x?.type === 'p' && x.square[0] === m.to[0])) out.push('Stellt den Turm auf eine offene Linie.');
  return out.slice(0, 2).join(' ') || 'Ein ruhiger Zug, der die Stellung zusammenhält.';
}
