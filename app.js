import { Chess } from './chess.js';
import { KL, BAD, KEY, classify } from './review.js';
import { explain, idea, net } from './explain.js';
import { setup, plan, nudge } from './plan.js';
import { COURSE } from './lessons.js';
import { mountBar } from './pm-setup.js';
import { mountKonto, redraw } from './konto.js';
import { mountOnline } from './online.js';
const mk = fen => new Chess(fen, { skipValidation: true }); // lessons use boards without kings
const $ = id => document.getElementById(id);
const START = new Chess().fen();
const NS = 'http://www.w3.org/2000/svg';
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem('rochade.' + k)) ?? d } catch { return d } }, set(k, v) { if (!ls.off) try { localStorage.setItem('rochade.' + k, JSON.stringify(v)) } catch {} } };

/* ---------- Settings ---------- */
const set = { board: 'terra', pc: 'rochade', ui: 'petrol', coords: true, dots: true, anim: true, sound: false, bar: true, pre: true, queen: false, num: true, ai: true, keys: false, tsub: 'game', twarn: true, tchance: true, think: 'normal', typed: false, ...ls.get('set', {}) };
const BOARDS = { terra: ['Terrakotta', '#f4e3d3', '#d9775a'], holz: ['Holz', '#ecd0a4', '#a86f3e'], wiese: ['Wiese', '#e9f0da', '#64976a'], ozean: ['Ozean', '#dfeaf0', '#5487a6'], schiefer: ['Schiefer', '#dadde1', '#7b8592'], beere: ['Beere', '#f5e1ea', '#ad5f88'], nacht: ['Nacht', '#97a3bb', '#465273'], druck: ['Druck', '#ffffff', '#b8b8b8'] };
const SETS = { rochade: 'Rochade', flach: 'Flach', holz: 'Holz', text: 'Buchstaben' }, UIS = { petrol: ['Petrol', '#0d3b45', '#ffd166'], nacht: ['Nacht', '#26272b', '#ff9f6b'], beere: ['Beere', '#4a1734', '#ffb3c7'], hell: ['Hell', '#ffffff', '#0b5f73'] };
function look() {
  const R = document.documentElement, b = BOARDS[set.board] || BOARDS.terra; R.dataset.ui = set.ui; $('board').dataset.pc = set.pc; R.style.setProperty('--hell', b[1]); R.style.setProperty('--dunkel', b[2]);
  $('board').classList.toggle('nocoord', !set.coords); $('board').classList.toggle('nodots', !set.dots);
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(R).getPropertyValue('--deep').trim();
}

/* ---------- Data ---------- */
// t = randomness for the weak levels, elo = Stockfish's own strength limit
const LEVELS = [
  { n: 'Lina, Einsteigerin', t: 260 }, { n: 'Beat, Gelegenheitsspieler', t: 130 }, { n: 'Mira, Hobbyspielerin', t: 60 },
  { n: 'Jonas, ca. 1400', elo: 1400 }, { n: 'Sofia, ca. 1700', elo: 1700 }, { n: 'Viktor, ca. 2000', elo: 2000 },
  { n: 'Elena, ca. 2400', elo: 2400 }, { n: 'Volle Stärke', elo: 0 }];
const OPENINGS = Object.entries({
  'e4': 'Königsbauernspiel', 'd4': 'Damenbauernspiel', 'c4': 'Englische Eröffnung', 'Nf3': 'Réti-Eröffnung', 'f4': 'Bird-Eröffnung', 'b3': 'Larsen-Eröffnung',
  'e4 e5': 'Offenes Spiel', 'e4 c5': 'Sizilianische Verteidigung', 'e4 e6': 'Französische Verteidigung', 'e4 c6': 'Caro-Kann-Verteidigung', 'e4 d5': 'Skandinavische Verteidigung', 'e4 d6': 'Pirc-Verteidigung', 'e4 g6': 'Moderne Verteidigung', 'e4 Nf6': 'Aljechin-Verteidigung',
  'e4 e5 f4': 'Königsgambit', 'e4 e5 Nc3': 'Wiener Partie', 'e4 e5 Bc4': 'Läuferspiel', 'e4 e5 Nf3 Nf6': 'Russische Verteidigung', 'e4 e5 Nf3 d6': 'Philidor-Verteidigung',
  'e4 e5 Nf3 Nc6 Bb5': 'Spanische Partie', 'e4 e5 Nf3 Nc6 Bb5 Nf6': 'Spanisch, Berliner Verteidigung', 'e4 e5 Nf3 Nc6 Bc4': 'Italienische Partie', 'e4 e5 Nf3 Nc6 Bc4 Nf6': 'Zweispringerspiel im Nachzug', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4': 'Evans-Gambit', 'e4 e5 Nf3 Nc6 d4': 'Schottische Partie', 'e4 e5 Nf3 Nc6 Nc3 Nf6': 'Vierspringerspiel',
  'e4 c5 Nc3': 'Geschlossener Sizilianer', 'e4 c5 c3': 'Sizilianisch, Alapin', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6': 'Sizilianisch, Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6': 'Sizilianisch, Drachenvariante',
  'e4 e6 d4 d5 e5': 'Französisch, Vorstossvariante', 'e4 e6 d4 d5 Nc3 Bb4': 'Französisch, Winawer', 'e4 c6 d4 d5 e5': 'Caro-Kann, Vorstossvariante',
  'd4 d5 c4': 'Damengambit', 'd4 d5 c4 e6': 'Abgelehntes Damengambit', 'd4 d5 c4 dxc4': 'Angenommenes Damengambit', 'd4 d5 c4 c6': 'Slawische Verteidigung', 'd4 d5 Bf4': 'Londoner System', 'd4 Nf6 Bf4': 'Londoner System', 'd4 d5 Nf3 Nf6 Bf4': 'Londoner System',
  'd4 Nf6': 'Indische Verteidigung', 'd4 f5': 'Holländische Verteidigung', 'd4 Nf6 c4 g6': 'Königsindischer Aufbau', 'd4 Nf6 c4 g6 Nc3 d5': 'Grünfeld-Verteidigung', 'd4 Nf6 c4 e6 Nc3 Bb4': 'Nimzowitsch-Indisch', 'd4 Nf6 c4 e6 Nf3 b6': 'Damenindisch', 'd4 Nf6 c4 c5': 'Benoni-Verteidigung', 'd4 Nf6 Bg5': 'Trompowsky-Angriff'
}).sort((a, b) => b[0].length - a[0].length);
const STARTER = [
  ['s1', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'd1d8', 'Grundreihe'],
  ['s2', 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'h5f7', 'Schwacher Punkt f7'],
  ['s3', '6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1', 'g5f7', 'Ersticktes Matt'],
  ['s4', 'r3k3/pp6/8/3N4/8/8/PP6/4K3 w - - 0 1', 'd5c7', 'Springergabel'],
  ['s5', 'r6k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', 'c4g8', 'Opfer mit Folgen']
].map(([id, fen, best, theme]) => ({ id, fen, best, theme, ok: 0, starter: 1 }));
const BASE = '<path d="M22 90v-7q0-6 7-7h42q7 1 7 7v7z"/>';
const PIECES = {
  p: '<path d="M41 45h18q2 5-3 7 2 15 13 24H31q11-9 13-24-5-2-3-7z"/><circle cx="50" cy="33" r="14"/>' + BASE,
  r: '<path d="M27 17h11v9h7v-9h10v9h7v-9h11v20l-9 9v24l6 6H30l6-6V46l-9-9z"/><path class="in" d="M37 46h26M37 68h26"/>' + BASE,
  b: '<path d="M42 62h16q2 9 11 14H31q9-5 11-14z"/><path d="M50 19C68 32 71 47 61 57H39C29 47 32 32 50 19z"/><path d="M37 56h26v7H37z"/><circle cx="50" cy="14" r="5.5"/><path class="in" d="M50 31v15M43 38h14"/>' + BASE,
  n: '<path d="M32 76C32 60 51 57 51 44 45 50 37 49 32 54 25 60 17 52 21 45L33 28 34 13 46 21C68 20 81 42 75 76z"/><path class="in" d="M57 30C66 38 68 52 67 66"/><circle class="in" cx="40" cy="33" r="1.5"/>' + BASE,
  q: '<path d="M22 30L36 48 37 22 50 45 63 22 64 48 78 30 69 63 72 76H28L31 63z"/><circle cx="20" cy="26" r="5"/><circle cx="37" cy="18" r="5"/><circle cx="63" cy="18" r="5"/><circle cx="80" cy="26" r="5"/><path class="in" d="M33 63h34"/>' + BASE,
  k: '<path d="M46 26v-7h-7v-7h7V5h8v7h7v7h-7v7z"/><path d="M50 36C57 22 82 25 79 44 77 55 68 58 68 64L71 76H29L32 64C32 58 23 55 21 44 18 25 43 22 50 36z"/><path class="in" d="M50 37v20M33 64h34"/>' + BASE };
const NAMES = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };
const LETTER = { p: 'B', n: 'S', b: 'L', r: 'T', q: 'D', k: 'K' };
const pieceSvg = (c, t, style = set.pc) => `<svg class="pc ${c}" viewBox="0 0 100 100" aria-hidden="true">${style === 'text' ? `<circle cx="50" cy="50" r="${t === 'p' ? 30 : 38}"/><text x="50" y="66">${LETTER[t]}</text>` : PIECES[t]}</svg>`;
const de = san => san.replace(/[QRBN]/g, c => ({ Q: 'D', R: 'T', B: 'L', N: 'S' })[c]);
const en = s => s.trim().replace(/0/g, 'O').replace(/[DTLS]/g, c => ({ D: 'Q', T: 'R', L: 'B', S: 'N' })[c]);

/* ---------- Engine ---------- */
class Engine {
  constructor() { this.tail = Promise.resolve(); this.ready = this.boot('engine.js').catch(() => this.boot('engine-asm.js')) }
  boot(file) {
    return new Promise((ok, no) => {
      const w = new Worker(file), t = setTimeout(() => fail(), 25000);
      const fail = () => { clearTimeout(t); w.terminate(); no(new Error('engine')) };
      w.onerror = e => { e.preventDefault?.(); fail() };
      w.onmessage = e => { const l = String(e.data); if (l.startsWith('uciok')) { clearTimeout(t); w.onerror = null; this.w = w; ok() } else this.line?.(l) };
      w.postMessage('uci');
    });
  }
  // job: {fen, go, multi, elo, live, onInfo, valid}. Lines come back scored from White's side.
  async run(job) {
    const prev = this.tail; let free; this.tail = new Promise(r => free = r);
    if (this.cur?.live) this.w.postMessage('stop');
    this.waiting = (this.waiting || 0) + 1;
    try {
      await this.ready; await prev; this.waiting--;
      if (job.valid && !job.valid()) return null;
      const lines = [], sign = job.fen.split(' ')[1] === 'w' ? 1 : -1, w = this.w;
      this.cur = job;
      w.postMessage('setoption name UCI_LimitStrength value ' + !!job.elo);
      if (job.elo) w.postMessage('setoption name UCI_Elo value ' + job.elo);
      w.postMessage('setoption name MultiPV value ' + (job.multi || 1));
      if (job.clear) w.postMessage('setoption name Clear Hash'); // full lines and the same review every time
      w.postMessage('position fen ' + job.fen);
      const best = await new Promise(done => {
        this.line = l => {
          if (l.startsWith('bestmove')) return done(l.split(' ')[1]);
          const m = l.match(/ depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+)(?! (?:upper|lower)bound).* pv (.+)/);
          if (!m) return;
          const v = +m[4] * sign;
          lines[m[2] - 1] = { depth: +m[1], cp: m[3] === 'cp' ? v : null, mate: m[3] === 'mate' ? v : null, pv: m[5].trim().split(' ') };
          job.onInfo?.(lines);
        };
        w.postMessage('go ' + job.go);
        if (job.live && this.waiting) w.postMessage('stop');
      });
      return { best, lines: lines.filter(Boolean) };
    } finally { this.cur = null; this.line = null; free() }
  }
}
const engine = new Engine();
const cpOf = l => l.mate != null ? (l.mate > 0 ? 1 : -1) * (2000 - Math.min(Math.abs(l.mate), 50)) : l.cp;
const win = cp => 100 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp))));
const evTxt = l => l.mate != null ? (l.mate < 0 ? '−' : '') + 'M' + Math.abs(l.mate) : (l.cp > 0 ? '+' : l.cp < 0 ? '−' : '') + (Math.abs(l.cp) / 100).toFixed(1).replace('.', ',');

/* ---------- State ---------- */
const ctx = (start = START) => ({ start, moves: [], ply: 0, flip: false });
let S = { mode: 'play', play: { ...ctx(), color: 'w', level: 2, over: null, id: null, tc: null }, ana: { ...ctx(), you: 'w' }, train: ctx(), learn: ctx(), tg: { ...ctx(), color: 'w', level: 1, id: null, over: null } };
let sel = null, arrows = [], busy = false, playTok = 0, liveTok = 0, liveOn = ls.get('live', true), reviewing = 0, draws = [], pre = [], pen = false, ink = '#f08a00', walk = false, peek = null, lesson = null, stars = [], lState = '', puzzle = null, pState = '', pWhy = '', lastLines = null, linesFen = '';
let games = ls.get('games', []), puzzles = ls.get('puzzles', []), progress = ls.get('progress', []);
const inGame = () => S.mode === 'train' && set.tsub === 'game'; // the training game, as opposed to puzzles
const view = () => S.mode === 'list' ? S.ana : inGame() ? S.tg : S[S.mode];
const fenAt = (c, p = c.ply) => p ? c.moves[p - 1].fen : c.start;
const replay = c => { const g = mk(c.start); c.moves.forEach(m => g.move(m.uci)); return g };
const toMove = (g, uci) => { const m = g.move(uci); return { san: m.san, uci: m.lan, fen: m.after, cap: !!m.captured } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const sanLine = (fen, pv, n = 8) => { const g = mk(fen), out = []; for (const u of pv.slice(0, n)) { try { const w = g.turn() === 'w', no = g.moveNumber(), m = g.move(u); out.push((w ? no + '. ' : out.length ? '' : no + '… ') + de(m.san)) } catch { break } } return out.join(' ') };
const save = () => ls.set('state', { play: S.play, comp: S.comp, tg: S.tg, ana: { ...S.ana, main: undefined }, mode: S.mode });

/* ---------- Storage: local copy at once, shared database when there is one ---------- */
let db = null;
const lists = { games: () => games, puzzles: () => puzzles, progress: () => progress };
const keep = k => ls.set(k, lists[k]());
const clean = o => { const { s, ...r } = o; return JSON.parse(JSON.stringify(r)) };
const kept = {}; // many confirmations at once cause one write
const keepSoon = k => { kept[k] ??= setTimeout(() => { kept[k] = 0; keep(k); redraw() }, 150) };
async function send(k, o) { if (db) try { await db.doc(k + '/' + o.id).set(clean(o)); o.s = 1; keepSoon(k) } catch {} }
async function put(k, o) {
  const L = lists[k](), i = L.findIndex(x => x.id === o.id); o.s = 0; if (i < 0) L.push(o); else L[i] = o; keep(k);
  if (gone.includes(k + '/' + o.id)) setGone(gone.filter(p => p !== k + '/' + o.id));
  await send(k, o);
}
// Deletions wait here until the account has confirmed them
let gone = ls.get('gone', []); const setGone = L => { gone = L; ls.set('gone', L) };
async function wipe(p) { if (db) try { await db.doc(p).delete(); setGone(gone.filter(x => x !== p)) } catch {} }
async function drop(k, id) { const L = lists[k](), i = L.findIndex(x => x.id === id), p = k + '/' + id; if (i >= 0) L.splice(i, 1); keep(k); if (owner) setGone([...gone.filter(x => x !== p), p]); await wipe(p) }
async function sync() {
  if (window.claude) db = await window.claude.use?.('db').catch(() => null) ?? null;
  const from = db; let ok = true; if (!from) return false;
  try { await from.ping?.() } catch { return false }
  for (const p of gone.slice()) await wipe(p);
  for (const k of Object.keys(lists)) try {
    const snap = await from.collection(k).get(); if (db !== from) return false; if (snap.metadata?.fromCache) continue;
    const L = lists[k](), remote = new Map(snap.docs.filter(d => !gone.includes(k + '/' + d.id)).map(d => [d.id, d.data()])), at = new Map(L.map((x, i) => [x.id, i])), add = [];
    for (const [id, d] of remote) { const i = at.get(id); if (i == null) add.push({ ...d, id, s: 1 }); else if (L[i].s) L[i] = { ...d, id, s: 1 } }
    for (let i = L.length - 1; i >= 0; i--) if (L[i].s && !remote.has(L[i].id)) L.splice(i, 1);
    L.push(...add); const open = L.filter(o => !o.s); keep(k);
    if (from.cloud) await Promise.all(open.map(o => send(k, o))); else for (const o of open) await send(k, o);
    if (open.some(o => !o.s)) ok = false;
  } catch { ok = false }
  drawGames(); drawCourse(); return ok;
}

/* ---------- Account: whose data is on this device ---------- */
// owner = account the local lists belong to, null = nobody signed in. Entries without s are not in the account yet.
let owner = ls.get('owner', null);
const pending = () => gone.length + Object.keys(lists).reduce((n, k) => n + lists[k]().filter(o => !o.s).length, 0);
// Clears this device. What the account has not confirmed yet is set aside and returns with the next sign-in of the same person.
function leave(next = null) {
  if (pending()) { const k = 'rest.' + owner, r = ls.get(k, { gone: [] }); for (const n of Object.keys(lists)) { const mine = lists[n]().filter(o => !o.s); r[n] = [...(r[n] || []).filter(o => !mine.some(m => m.id === o.id)), ...mine] } r.gone = [...new Set([...r.gone, ...gone])]; ls.set(k, r) }
  for (const k of [...Object.keys(lists), 'gone', 'state', 'st', 'ccu', 'owner']) localStorage.removeItem('rochade.' + k);
  if (next) ls.set('owner', next);
  db = null; ls.off = true; location.reload();
}
// Returns false when the page reloads because the device held someone else's data
function enter(uid, remote) {
  if (owner && owner !== uid) { leave(uid); return false }
  const r = ls.get('rest.' + uid, null); owner = uid; ls.set('owner', uid);
  if (r) { for (const k of Object.keys(lists)) { const L = lists[k](); for (const o of r[k] || []) { const i = L.findIndex(x => x.id === o.id); if (i < 0) L.push(o); else L[i] = o } keep(k) } setGone([...new Set([...gone, ...r.gone])]); localStorage.removeItem('rochade.rest.' + uid) }
  db = remote; return true;
}

/* ---------- Board ---------- */
const F = 'abcdefgh', board = $('board');
const xy = sq => { const f = F.indexOf(sq[0]), r = 8 - sq[1]; return view().flip ? [7 - f, 7 - r] : [f, r] };
const place = (el, sq) => { const [x, y] = xy(sq); el.style.left = x * 12.5 + '%'; el.style.top = y * 12.5 + '%' };
const canMove = () => {
  const c = view(), g = mk(fenAt(c));
  if (S.mode === 'play') return !c.over && c.id && c.ply === c.moves.length && g.turn() === c.color && !busy ? g : null;
  if (inGame()) return c.id && !c.over && !c.ask && !T.busy && c.ply === c.moves.length && g.turn() === c.color ? g : null;
  if (S.mode === 'train') return puzzle && pState === 'ask' ? g : null;
  if (S.mode === 'learn') return lesson && lState === 'ask' ? g : null;
  return S.mode === 'ana' && !walk ? g : null;
};
const mayPre = () => S.mode === 'play' && set.pre && busy && S.play.id && !S.play.over && S.play.ply === S.play.moves.length;
// Pieces as shown: the position plus queued premoves
function pieceMap() {
  const M = {}; for (const p of mk(peek ? peek.fen : fenAt(view())).board().flat()) if (p) M[p.square] = { color: p.color, type: p.type };
  if (S.mode === 'play') for (const u of pre) { const a = u.slice(0, 2), b = u.slice(2, 4), p = M[a]; if (!p) break; delete M[a]; M[b] = u[4] ? { ...p, type: u[4] } : p; if (p.type === 'k' && Math.abs(F.indexOf(a[0]) - F.indexOf(b[0])) === 2) { const r = b[0] === 'g' ? 'h' : 'a', t = M[r + a[1]]; if (t) { delete M[r + a[1]]; M[(r === 'h' ? 'f' : 'd') + a[1]] = t } } }
  return M;
}
// Premoves only follow how the piece moves; whether it is legal shows once the opponent has moved
function preTargets(M, sq) {
  const p = M[sq], f = F.indexOf(sq[0]), r = +sq[1], out = []; if (!p) return out; const up = p.color === 'w' ? 1 : -1;
  for (let x = 0; x < 8; x++) for (let y = 1; y < 9; y++) {
    const dx = x - f, dy = y - r, ax = Math.abs(dx), ay = Math.abs(dy); if (!ax && !ay) continue; const L = !ax || !ay, D = ax === ay;
    if ({ r: L, b: D, q: L || D, n: ax * ay === 2, k: Math.max(ax, ay) === 1 || (!ay && ax === 2 && f === 4 && r === (up > 0 ? 1 : 8)), p: (dy === up && ax < 2) || (!ax && dy === 2 * up && r === (up > 0 ? 2 : 7)) }[p.type]) out.push(F[x] + y);
  }
  return out;
}
let lastDrawn = '';
function drawBoard() {
  const c = view(), fen = peek ? peek.fen : fenAt(c), g = mk(fen), last = peek || (c.ply ? c.moves[c.ply - 1] : null), PM = pieceMap(), targets = !sel ? [] : canMove() ? g.moves({ square: sel, verbose: true }) : mayPre() ? preTargets(PM, sel).map(to => ({ to, captured: PM[to] })) : [], mark = S.mode === 'ana' && c.review && c.ply ? KL[peek ? 'best' : c.review.marks[c.ply - 1]] : null, preSq = S.mode === 'play' ? pre.join(' ') : '';
  const chk = g.inCheck() ? g.findPiece({ type: 'k', color: g.turn() })[0] : null;
  let h = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const sq = c.flip ? F[7 - x] + (y + 1) : F[x] + (8 - y), k = ['sq'], t = targets.find(m => m.to === sq);
    if ((x + y) % 2) k.push('d'); if (last && last.uci.slice(0, 4).match(/../g).includes(sq)) k.push('last');
    if (preSq.includes(sq)) k.push('pre'); if (sq === sel) k.push('sel'); if (sq === chk) k.push('check'); if (t) k.push(t.captured ? 'to cap' : 'to');
    h += `<div class="${k.join(' ')}" data-sq="${sq}" style="left:${x * 12.5}%;top:${y * 12.5}%${mark && k.includes('last') ? `;background-image:linear-gradient(${mark.c}aa,${mark.c}aa)` : ''}">${x ? '' : `<u>${sq[1]}</u>`}${y < 7 ? '' : `<b>${sq[0]}</b>`}</div>`;
  }
  for (const s in PM) { const [x, y] = xy(s); h += pieceSvg(PM[s].color, PM[s].type).replace('<svg', `<svg data-p="${s}" style="left:${x * 12.5}%;top:${y * 12.5}%"`) }
  if (S.mode === 'learn') for (const s of stars) { const [x, y] = xy(s); h += `<svg class="star" viewBox="0 0 100 100" style="left:${x * 12.5}%;top:${y * 12.5}%"><path d="M50 14l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" fill="#ffd166" stroke="#7a4b00" stroke-width="4" stroke-linejoin="round"/></svg>` }
  if (mark) { const [x, y] = xy(last.uci.slice(2, 4)); h += `<i class="bd mark${y ? '' : ' low'}" style="left:${(x + 1) * 12.5 - (x === 7 ? 1.6 : 0)}%;top:${y * 12.5}%;background:${mark.c}${mark.d ? ';color:#2a1d00' : ''}">${mark.i}</i>` }
  const pr = $('promo'); board.innerHTML = h + '<svg id="arrows" viewBox="0 0 8 8"></svg>'; if (pr) board.append(pr); drawArrows();
  board.setAttribute('aria-label', 'Schachbrett. ' + (g.turn() === 'w' ? 'Weiss' : 'Schwarz') + ' am Zug.' + (last ? ' Letzter Zug ' + de(last.san) : '') + ' FEN ' + fen);
  if (last && fen !== lastDrawn && !noAnim && set.anim && !pre.length && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const el = board.querySelector(`[data-p="${last.uci.slice(2, 4)}"]`), [a, b] = xy(last.uci.slice(0, 2)), [d, e] = xy(last.uci.slice(2, 4));
    el?.animate([{ transform: `translate(${(a - d) * 100}%,${(b - e) * 100}%)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
  }
  $('preX').hidden = S.mode !== 'play' || !pre.length; $('preX').textContent = pre.length > 1 ? `${pre.length} Premoves abbrechen` : 'Premove abbrechen';
  lastDrawn = fen; noAnim = false;
}
function drawArrows() {
  const svg = $('arrows'); if (!svg) return; const all = [...(peek ? [] : arrows).map(([u, c]) => ({ u, c })), ...draws, ...(stroke?.to ? [{ u: stroke.from === stroke.to ? stroke.from : stroke.from + stroke.to, c: ink, tmp: 1 }] : [])], multi = set.num && draws.filter(d => d.u.length > 2).length > 1; let n = 0;
  svg.innerHTML = all.map(({ u, c, tmp }) => {
    const [a, b] = xy(u.slice(0, 2)); if (u.length < 4) return `<circle cx="${a + .5}" cy="${b + .5}" r=".44" fill="none" stroke="${c}" stroke-width=".09" opacity=".9"/>`;
    const [d, e] = xy(u.slice(2, 4)), kn = Math.abs(d - a) * Math.abs(e - b) === 2, cx = kn && Math.abs(d - a) < 2 ? a : d, cy = kn && Math.abs(d - a) < 2 ? e : b, [sx, sy] = kn ? [cx, cy] : [a, b], L = Math.hypot(d - sx, e - sy), ux = (d - sx) / L, uy = (e - sy) / L, X = d + .5, Y = e + .5, mine = draws.some(q => q.u === u && q.c === c) && !tmp; if (mine) n++;
    return `<g opacity=".85" fill="${c}"><path d="M${a + .5} ${b + .5}${kn ? `L${cx + .5} ${cy + .5}` : ''}L${X - ux * .35} ${Y - uy * .35}" fill="none" stroke="${c}" stroke-width=".16" stroke-linejoin="round"/><path d="M${X} ${Y}L${X - ux * .42 - uy * .24} ${Y - uy * .42 + ux * .24}L${X - ux * .42 + uy * .24} ${Y - uy * .42 - ux * .24}z"/></g>` + (multi && mine ? `<circle cx="${a + .5}" cy="${b + .5}" r=".2" fill="${c}" stroke="#fff" stroke-width=".04"/><text x="${a + .5}" y="${b + .6}" font-size=".28" font-weight="700" text-anchor="middle" fill="#fff">${n}</text>` : '');
  }).join('');
}
function addDraw(u) { const i = draws.findIndex(d => d.u === u); if (i >= 0) { const same = draws[i].c === ink; draws.splice(i, 1); if (same) return } draws.push({ u, c: ink }) }
let noAnim = true, drag = null, stroke = null;
const sqAt = e => { const r = board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); if (x < 0 || y < 0 || x > 7 || y > 7) return null; return view().flip ? F[7 - x] + (y + 1) : F[x] + (8 - y) };
board.addEventListener('contextmenu', e => e.preventDefault());
const grab = (sq, e) => { const was = sel === sq; sel = sq; arrows = []; noAnim = true; drawBoard(); const el = board.querySelector(`[data-p="${sq}"]`); el.classList.add('drag'); drag = { sq, el, was, x: e.clientX, y: e.clientY, moved: false }; board.setPointerCapture(e.pointerId) };
board.addEventListener('pointerdown', e => {
  if (e.target.closest('#promo') || S.mode === 'list') return; const sq = sqAt(e); if (!sq || drag || stroke) return;
  if (e.button === 2 || pen && !e.button) { if (e.button === 2 && pre.length) return dropPre(); stroke = { from: sq, to: sq, keep: ink }; if (!pen) ink = e.shiftKey ? '#2e9e44' : e.altKey ? '#2878d8' : e.ctrlKey ? '#d62839' : ink; board.setPointerCapture(e.pointerId); return drawArrows() }
  if (e.button) return;
  const g = canMove(), p = pieceMap()[sq];
  if (g) { if (p?.color === g.turn()) return grab(sq, e); if (sel) return attempt(sel, sq) }
  else if (mayPre()) {
    if (sel && sel !== sq && preTargets(pieceMap(), sel).includes(sq) && (p?.color !== S.play.color)) return addPre(sel, sq);
    if (p?.color === S.play.color) return grab(sq, e);
    if (pre.length || sel) return dropPre();
  }
  if (draws.length && !p) { draws = []; drawArrows() }
});
board.addEventListener('pointermove', e => {
  if (stroke) { const s = sqAt(e); if (s !== stroke.to) { stroke.to = s; drawArrows() } return }
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 5) drag.moved = true; if (drag.moved) drag.el.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`;
});
board.addEventListener('pointerup', e => {
  if (stroke) { const s = stroke; stroke = null; if (s.to) addDraw(s.from === s.to ? s.from : s.from + s.to); ink = s.keep; return drawArrows() }
  if (!drag) return; const d = drag, to = sqAt(e); drag = null; noAnim = true;
  if (d.moved && to && to !== d.sq) { if (canMove()) attempt(d.sq, to); else if (mayPre() && preTargets(pieceMap(), d.sq).includes(to)) addPre(d.sq, to); else { sel = null; drawBoard() } }
  else { if (d.was && !d.moved) sel = null; drawBoard() }
});
board.addEventListener('pointercancel', () => { drag = stroke = null; noAnim = true; drawBoard() });
function addPre(a, b) { const p = pieceMap()[a]; pre.push(a + b + (p.type === 'p' && '18'.includes(b[1]) ? 'q' : '')); sel = null; noAnim = true; drawBoard() }
// Takes back all queued premoves: button below the board, right click, a tap on an empty square or Escape
function dropPre() { pre = []; sel = null; drag = null; noAnim = true; drawBoard() }
$('preX').onclick = dropPre;
function runPre() { if (!pre.length) return; const u = pre.shift(), g = canMove(); let ok = null; if (g) try { ok = g.move(u) } catch {} if (!ok) { pre = []; noAnim = true; return refresh() } noAnim = true; userMove(ok.lan) }
async function attempt(from, to) {
  const g = canMove(), ms = g ? g.moves({ square: from, verbose: true }).filter(m => m.to === to) : []; sel = null;
  if (!ms.length) return drawBoard();
  let uci = from + to; if (ms[0].promotion) { noAnim = true; const q = set.queen ? 'q' : await askPromo(g.turn()); if (!q) return drawBoard(); uci += q }
  userMove(uci);
}
function askPromo(c) {
  drawBoard();
  return new Promise(ok => {
    const d = document.createElement('div'); d.id = 'promo';
    d.innerHTML = ['q', 'r', 'b', 'n'].map(t => `<button data-t="${t}" aria-label="${NAMES[t]}">${pieceSvg(c, t)}</button>`).join('');
    d.onclick = e => { const b = e.target.closest('button'); d.remove(); ok(b?.dataset.t) }; board.append(d); d.firstChild.focus();
  });
}
let ac; function beep(cap) { if (!set.sound) return; try { ac ??= new AudioContext(); const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime; o.type = 'triangle'; o.frequency.setValueAtTime(cap ? 210 : 330, t); o.frequency.exponentialRampToValueAtTime(90, t + .07); v.gain.setValueAtTime(.3, t); v.gain.exponentialRampToValueAtTime(.001, t + .1); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + .1) } catch {} }

/* ---------- Moves ---------- */
function push(c, uci) {
  if (c === view()) draws = []; // own arrows and marks last until the next move
  const m = toMove(mk(fenAt(c)), uci);
  if (c.ply < c.moves.length) { if (c.moves[c.ply].uci === m.uci) { c.ply++; beep(m.cap); return } if (c === S.ana && !c.main) c.main = { moves: c.moves, ply: c.ply, review: c.review }; c.moves = c.moves.slice(0, c.ply); c.review = null }
  else if (c === S.ana && c.review) { c.main ??= { moves: c.moves, ply: c.ply, review: c.review }; c.moves = c.moves.slice(); c.review = null }
  c.moves.push(m); c.ply++; beep(m.cap);
}
function userMove(uci) {
  const c = view(); arrows = [];
  if (inGame()) return tMove(uci);
  if (S.mode === 'train') return checkPuzzle(uci);
  if (S.mode === 'learn') return checkLesson(uci);
  if (S.mode === 'ana') cancelReview();
  push(c, uci);
  if (S.mode === 'play') { if (c.on) { busy = true; online.move(c, uci) } else { tick(true); if (!finish()) reply() } }
  refresh();
}
function outcome(c) {
  const g = replay(c);
  if (g.isCheckmate()) return { res: g.turn() === 'w' ? '0-1' : '1-0', why: 'Matt' };
  const why = g.isStalemate() ? 'Patt' : g.isInsufficientMaterial() ? 'Zu wenig Material' : g.isThreefoldRepetition() ? 'Dreifache Stellungswiederholung' : g.isDrawByFiftyMoves() ? '50-Züge-Regel' : '';
  return why ? { res: '1/2-1/2', why } : null;
}
function finish(reason) {
  const c = S.play; if (c.on) return online.over(c, reason); if (c.over) return true; const r = reason || outcome(c);
  if (!r) return false;
  c.over = r; busy = false; playTok++; pre = [];
  if (c.lesson && r.res === (c.color === 'w' ? '1-0' : '0-1')) markDone(c.lesson);
  if (c.moves.length > 1) put('games', { id: c.id, at: Date.now(), start: c.start, moves: c.moves.map(m => m.uci), you: c.color, white: c.color === 'w' ? 'Du' : LEVELS[c.level].n, black: c.color === 'b' ? 'Du' : LEVELS[c.level].n, res: r.res, why: r.why });
  return true;
}
async function pick(L, fen, ms, valid) {
  const r = await engine.run({ fen, valid, multi: L.t ? 12 : 1, elo: L.elo || 0, go: L.t ? 'depth 6' : 'movetime ' + Math.round(ms) });
  if (!r || !L.t || !r.lines.length) return r?.best;
  // weak levels: pick at random, good moves more often
  const s = fen.split(' ')[1] === 'w' ? 1 : -1, v = r.lines.map(l => Math.max(-1200, Math.min(1200, cpOf(l) * s))), top = Math.max(...v), w = v.map(x => Math.exp((x - top) / L.t));
  let z = Math.random() * w.reduce((a, b) => a + b, 0); return r.lines[Math.max(0, w.findIndex(x => (z -= x) <= 0))].pv[0];
}
async function reply() {
  const c = S.play, L = LEVELS[c.level], tok = ++playTok, valid = () => tok === playTok; busy = true;
  const fen = fenAt(c, c.moves.length), t0 = Date.now(); let ms = 700;
  if (c.tc) ms = Math.max(60, Math.min(700, c.tc[c.color === 'w' ? 'b' : 'w'] / 40));
  try {
    const uci = await pick(L, fen, ms, valid); if (!uci || !valid()) return;
    await new Promise(k => setTimeout(k, Math.max(0, (set.think === 'fast' ? 250 : Math.min(500 + Math.random() * 1700, c.tc ? c.tc[c.color === 'w' ? 'b' : 'w'] / 40 : 1e9)) - (Date.now() - t0))));
    if (!valid()) return;
    c.ply = c.moves.length; arrows = []; sel = null; noAnim = !!drag; push(c, uci); busy = false; tick(true); finish(); refresh(); if (pre.length && !c.over) setTimeout(() => valid() && runPre(), 120);
  } catch { busy = false; $('status').textContent = 'Der Schachcomputer konnte nicht starten. Lade die Seite neu.' }
}
/* clock */
let tLast = Date.now();
function tick(moved) {
  const c = S.play, now = Date.now(), d = now - tLast; tLast = now; if (c.on) { online?.tick(c); if (c.tc && S.mode === 'play') drawWho(); return } if (!c.tc || c.over || !c.id || !c.moves.length) return;
  const turn = c.moves.length % 2 === (c.start.split(' ')[1] === 'w' ? 0 : 1) ? 'w' : 'b', who = moved ? (turn === 'w' ? 'b' : 'w') : turn;
  if (moved && c.moves.length === 1) return;
  c.tc[who] -= d; if (moved) c.tc[who] += c.tc.inc * 1000;
  if (c.tc[who] <= 0) { c.tc[who] = 0; finish({ res: who === 'w' ? '0-1' : '1-0', why: 'Zeit abgelaufen' }); refresh() }
  if (S.mode === 'play') drawWho();
}
setInterval(() => tick(false), 200);
addEventListener('pagehide', save);

/* ---------- Online games: same board, moves come from the friend instead of the engine ---------- */
let online = null;
const foeTurn = c => !c.over && fenAt(c, c.moves.length).split(' ')[1] !== c.color;
const park = () => { if (!S.play.on && S.play.id && !S.play.over && S.play.moves.length) S.comp = S.play }; // the game against the computer waits
function showMatch(m, open) {
  let c = S.play; const here = S.mode === 'play';
  if (open || c.on !== m.id) { park(); playTok++; pre = []; draws = []; arrows = []; sel = null; if (c.on !== m.id) c = S.play = { ...ctx(), id: 'o' + m.id, on: m.id, color: m.side, flip: m.side === 'b', over: null, tc: null }; if (!here) S.mode = 'play'; c.menu = false; noAnim = true }
  Object.assign(c, { foe: m.foe, foeId: m.side === 'w' ? m.b : m.w, tcs: m.tc ? m.tc.base + '+' + m.tc.inc : '0' }); if (m.tc) c.tc ??= { ...m.left };
  if (c.moves.some((x, i) => x.uci !== m.moves[i])) { c.moves = []; c.ply = 0; pre = []; sel = null; noAnim = true } // the server did not take our move
  const n = c.moves.length, back = !c.moves.length && m.moves.length > 1; let foe = false;
  try { for (const u of m.moves.slice(n)) { c.ply = c.moves.length; if (back) c.moves.push(toMove(mk(fenAt(c)), u)), c.ply++; else push(c, u); foe = true } } catch { c.over = { res: '*', why: 'Ungültiger Zug des Gegners' } }
  if (foe) { arrows = []; if (!drag) sel = null; noAnim = back || !!drag }
  if (m.st === 'done') { c.over = { res: m.res, why: m.why }; pre = [] }
  busy = foeTurn(c); online?.tick(c); if (S.mode === 'play') refresh(); else save();
  if (open) $('left').scrollIntoView({ block: 'nearest' });
  if (foe && !busy && pre.length) { const id = c.id; setTimeout(() => S.play.id === id && runPre(), 120) }
}
const saveMatch = m => { const id = 'o' + m.id; if (m.moves.length > 1 && !games.some(g => g.id === id)) put('games', { id, at: m.at.toMillis(), start: START, moves: m.moves, you: m.side, white: m.names.w, black: m.names.b, res: m.res, why: m.why }) };
const locked = fen => !!online?.locked(fen), LOCK = 'Diese Stellung gehört zu einer laufenden Online-Partie. Hilfe gibt es erst nach der Partie.';

/* ---------- Analysis ---------- */
const ended = fen => { const g = mk(fen); return g.isCheckmate() ? { cp: null, mate: g.turn() === 'w' ? -0.5 : 0.5 } : g.isStalemate() || g.isInsufficientMaterial() ? { cp: 0, mate: null } : null };
function drawLines(lines, fen) {
  lastLines = lines; linesFen = fen;
  $('lines').innerHTML = [0, 1, 2].map(i => { const l = lines?.[i]; return `<div class="pv"><b>${l ? evTxt(l) : ''}</b><span>${l ? esc(sanLine(fen, l.pv)) : i || !liveOn ? '' : 'Rechnet …'}</span></div>` }).join('') + `<p class="soft">${lines?.[0] ? 'Tiefe ' + lines[0].depth : '&nbsp;'}</p>`;
  if (lines?.[0]) setBar(win(cpOf(lines[0])), evTxt(lines[0]));
}
const setBar = (p, t) => { $('bar').firstChild.style.height = p + '%'; $('bar').setAttribute('aria-label', 'Bewertung ' + t) };
function live() {
  const tok = ++liveTok; if (engine.cur?.live) engine.w.postMessage('stop');
  if (walk && S.ana.review) return setBar(S.ana.review.win[S.ana.ply], Math.round(S.ana.review.win[S.ana.ply]) + ' %');
  if (S.mode !== 'ana' || !liveOn || reviewing) return;
  const fen = fenAt(S.ana), e = ended(fen); if (locked(fen)) { arrows = []; lastLines = null; $('lines').innerHTML = `<p>${LOCK}</p>`; return setBar(50, 'gesperrt') }
  if (e) { $('lines').innerHTML = `<p>${e.mate ? 'Matt.' : 'Remis.'}</p>`; lastLines = null; return setBar(e.mate ? (e.mate > 0 ? 100 : 0) : 50, e.mate ? 'Matt' : 'Remis') }
  drawLines(null, fen); let t = 0;
  const show = ls_ => { if (tok !== liveTok) return; if (!hintAlt()) arrows = ls_[0] ? [[ls_[0].pv[0], '#0b6b7c']] : []; drawLines(ls_.filter(Boolean), fen); if (!drag) drawArrows() };
  engine.run({ fen, go: 'depth 20', multi: 3, live: true, valid: () => tok === liveTok, onInfo: l => { if (Date.now() - t > 250) { t = Date.now(); show(l) } } }).then(r => r && show(r.lines)).catch(() => { $('lines').textContent = 'Der Schachcomputer konnte nicht starten. Lade die Seite neu.' });
}
// After a weak move, show the better one instead of the engine's next idea
const hintAlt = () => { const c = S.ana, i = c.ply - 1; if (!c.review || i < 0) return false; const k = c.review.marks[i], weak = BAD.includes(k); if (!weak && !(walk && better(c, i))) return walk ? (arrows = [], true) : false; arrows = [[c.review.best[i], '#2e9e44'], ...(weak && c.review.best[i + 1] ? [[c.review.best[i + 1], '#d3323f']] : [])]; return true };
const better = (c, i) => !['book', 'forced', 'best'].includes(c.review.marks[i]) && c.review.best[i] && c.review.best[i] !== c.moves[i].uci;
const cancelReview = () => { if (reviewing) { reviewing = 0; $('prog').hidden = true } };
async function review() {
  if (S.ana.moves.some(m => locked(m.fen))) { $('status').textContent = LOCK; return }
  const c = S.ana, job = reviewing = Date.now(), moves = c.moves, ev = []; if (!moves.length) { reviewing = 0; return }
  arrows = []; refresh(); $('prog').hidden = false; $('prog').value = 0;
  try {
    for (let i = 0; i <= moves.length; i++) {
      const fen = i ? moves[i - 1].fen : c.start, e = ended(fen);
      if (e) ev.push({ ...e, pv: [] });
      else { const r = await engine.run({ fen, go: 'depth 13', multi: 2, clear: true, valid: () => reviewing === job }); if (!r || reviewing !== job) return; ev.push({ ...r.lines[0], second: r.lines[1] ? cpOf(r.lines[1]) : null }) }
      if (reviewing !== job) return; $('prog').value = (i + 1) / (moves.length + 1);
    }
  } catch { reviewing = 0; $('prog').hidden = true; $('status').textContent = 'Auswertung fehlgeschlagen. Versuch es noch einmal.'; return }
  const cp = ev.map(e => e.mate ? cpOf(e) : e.cp), first = c.start.split(' ')[1], marks = [], acc = { w: [], b: [] }, losses = [], sans = moves.map(m => m.san.replace(/[+#]/g, '')); let book = c.start === START;
  moves.forEach((m, i) => {
    const side = (i % 2 === 0) === (first === 'w') ? 'w' : 'b', s = side === 'w' ? 1 : -1, loss = ev[i].pv[0] === m.uci ? 0 : Math.max(0, win(cp[i] * s) - win(cp[i + 1] * s));
    losses.push(loss); if (book) { const line = sans.slice(0, i + 1).join(' ') + ' '; book = OPENINGS.some(o => (o[0] + ' ').startsWith(line)) }
    marks.push(classify({ fen: i ? moves[i - 1].fen : c.start, uci: m.uci, best: ev[i].pv[0], loss, prevLoss: losses[i - 1] ?? 0, second: ev[i].second == null ? null : win(ev[i].second * s), top: win(cp[i] * s), after: win(cp[i + 1] * s), book, prev: moves[i - 1] })); acc[side].push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-.04354 * loss) - 3.1669)));
    if (loss >= 10 && side === c.you) { const fen = i ? moves[i - 1].fen : c.start, id = 'p' + hash(fen + m.uci); if (!puzzles.some(p => p.id === id)) put('puzzles', { id, fen, best: ev[i].pv[0], pv: ev[i].pv.slice(0, 8), played: m.san, at: Date.now(), ok: 0 }) }
  });
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  c.review = { v: 2, pvs: ev.map(e => e.pv.slice(0, 8)), mates: ev.map(e => e.mate || 0), win: cp.map(win), marks, best: ev.map(e => e.pv[0]), acc: { w: avg(acc.w), b: avg(acc.b) } };
  const g = games.find(x => x.id === c.gid); if (g) put('games', { ...g, acc: c.review.acc, review: JSON.stringify(c.review) });
  reviewing = 0; $('prog').hidden = true; refresh();
}
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36) };
function drawGraph() {
  const c = S.ana, r = c.review, svg = $('graph'), W = svg.clientWidth || 300, H = 90, n = r.win.length - 1, x = i => i / n * W, y = v => H - v / 100 * H;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<path fill="#fffaf2" stroke="none" d="M0 ${H}${r.win.map((v, i) => `L${x(i)} ${y(v)}`).join('')}L${W} ${H}z"/><path d="M0 ${H / 2}H${W}" stroke="#d9775a" stroke-dasharray="4 4"/>` + r.marks.map((m, i) => KEY.includes(m) ? `<circle cx="${x(i + 1)}" cy="${Math.max(5, Math.min(H - 5, y(r.win[i + 1])))}" r="4.5" fill="${KL[m].c}" stroke="#fff"/>` : '').join('') + `<path d="M${x(c.ply)} 0V${H}" stroke="#0b8ca3" stroke-width="2.5"/>`;
}
$('graph').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); go(Math.round((e.clientX - r.left) / r.width * S.ana.moves.length)) };
const graphRO = new ResizeObserver(() => { if (S.mode === 'ana' && S.ana.review) drawGraph() }); graphRO.observe($('graph'));

/* ---------- Training ---------- */
const pool = () => { const own = puzzles.filter(p => p.ok < 3); return own.length ? own : STARTER.map(p => ({ ...p, ok: ls.get('st', {})[p.id] || 0 })) };
function nextPuzzle(own) {
  const L = pool().sort((a, b) => a.ok - b.ok || (a.seen || 0) - (b.seen || 0)), p = own?.fen ? own : L.find(x => x.id !== puzzle?.id) || L[0];
  puzzle = p; p.seen = Date.now(); pState = 'ask'; arrows = []; sel = null; noAnim = true;
  S.train = { ...ctx(p.fen), flip: p.fen.split(' ')[1] === 'b' }; chat = []; drawChat(); refresh();
}
async function checkPuzzle(uci) {
  const p = puzzle, c = S.train, s = p.fen.split(' ')[1] === 'w' ? 1 : -1; push(c, uci); pState = 'check'; refresh(); let why = '', good = c.moves[0].uci === p.best || mk(fenAt(c)).isCheckmate();
  if (!good) try { const e = ended(fenAt(c)), a = await engine.run({ fen: p.fen, go: 'depth 13' }), b = e ? { lines: [e] } : await engine.run({ fen: fenAt(c), go: 'depth 13' }); const A = cpOf(a.lines[0]) * s, B = cpOf(b.lines[0]) * s; good = win(A) - win(B) < 4 && !(a.lines[0].mate * s > 0 && !(b.lines[0].mate * s > 0)); if (!good) { const x = explain({ fen: p.fen, uci: c.moves[0].uci, a: a.lines[0], b: b.lines[0], kind: 'mist' }); why = x.bad; if (x.reply) arrows = [[x.reply, '#d3323f']] } } catch {}
  if (puzzle !== p || pState !== 'check') return;
  pWhy = why; if (good) arrows = []; pState = good ? 'ok' : 'no'; const ok = good ? p.ok + 1 : 0;
  if (p.tmp) p.ok = ok; else if (p.starter) { const st = ls.get('st', {}); st[p.id] = ok; ls.set('st', st) } else put('puzzles', { ...p, ok });
  refresh();
}
$('nextP').onclick = nextPuzzle;
$('show').onclick = () => { if (pState === 'no') { S.train.moves = []; S.train.ply = 0; pState = 'ask'; arrows = []; return refresh() } pState = 'shown'; S.train.moves = []; S.train.ply = 0; arrows = [[puzzle.best, '#0b6b7c']]; refresh() };

/* ---------- Training game: warns before blunders, points out chances, offers plans ---------- */
// S.tg.ask holds a move that is on the board but not confirmed yet; T is what belongs to the current turn only
const T = { tok: 0, busy: false, base: null, wait: null, tip: 0, chance: '', plan: false };
const tDraw = () => { if (inGame()) refresh(); else save() };
const pt = (l, side) => win(cpOf(l) * (side === 'w' ? 1 : -1)); // winning chance for one side
const mySans = c => c.moves.filter((_, i) => (i % 2 === 0) === (c.color === 'w')).map(m => m.san);
async function tTurn() { // called whenever it is somebody's turn
  const c = S.tg, tok = ++T.tok, valid = () => tok === T.tok; Object.assign(T, { busy: false, base: null, tip: 0, chance: '', plan: false }); if (!c.id || c.over) return tDraw();
  const r = outcome(c); if (r) return tEnd(r); const fen = fenAt(c, c.moves.length);
  try {
    if (fen.split(' ')[1] !== c.color) {
      T.busy = true; tDraw(); const t0 = Date.now(), uci = await pick(LEVELS[c.level], fen, 500, valid); if (!uci || !valid()) return;
      await new Promise(k => setTimeout(k, Math.max(0, 700 - (Date.now() - t0)))); if (!valid()) return;
      c.ply = c.moves.length; arrows = inGame() ? [] : arrows; sel = null; push(c, uci); return tTurn();
    }
    tDraw(); T.wait = engine.run({ fen, go: 'depth 13', multi: 3, valid }); const b = await T.wait; if (!b || !valid()) return; T.base = b;
    const top = pt(b.lines[0], c.color), second = b.lines[1] ? pt(b.lines[1], c.color) : top, prev = c.moves.at(-1), s = c.color === 'w' ? 1 : -1, best = b.lines[0].pv[0], retake = prev?.cap && best.slice(2, 4) === prev.uci.slice(2, 4);
    if (!retake && !(top > 97 && second > 95)) T.chance = b.lines[0].mate * s > 0 ? 'win' : top - second >= 8 && (net(fen, b.lines[0].pv, c.color) >= 2 || top - (c.last ?? 50) >= 10) ? 'win' : top - second >= 15 ? 'hold' : '';
    if (T.chance === 'win') c.st.seen++; tDraw();
  } catch { T.busy = false; if (inGame()) $('status').textContent = 'Der Schachcomputer konnte nicht starten. Lade die Seite neu.' }
}
async function tMove(uci) {
  const c = S.tg, tok = T.tok, fen = fenAt(c), ok = () => tok === T.tok && c.ask; arrows = []; c.note = ''; push(c, uci); c.ask = { first: !c.again }; tDraw();
  try {
    const base = T.base || await T.wait; if (!ok()) return; const after = fenAt(c), m = c.moves.at(-1), over = outcome(c), a = base.lines[0], isBest = a.pv[0] === m.uci, s = c.color === 'w' ? 1 : -1;
    const b = over ? { cp: over.res === '1/2-1/2' ? 0 : null, mate: over.why === 'Matt' ? s * .5 : null, pv: [] } : (await engine.run({ fen: after, go: 'depth 13', valid: ok }))?.lines[0]; if (!b || !ok()) return;
    const top = pt(a, c.color), now = pt(b, c.color), loss = isBest ? 0 : Math.max(0, top - now), x = explain({ fen, uci: m.uci, a, b, kind: loss >= 10 ? 'mist' : loss >= 5 ? 'inac' : 'good', retake: c.moves.at(-2)?.cap });
    if (loss >= 12 && now < 88) {
      const id = 'p' + hash(fen + m.uci); if (!puzzles.some(p => p.id === id)) put('puzzles', { id, fen, best: a.pv[0], pv: a.pv.slice(0, 8), played: m.san, at: Date.now(), ok: 0 });
      if (set.twarn) { c.st.warn++; c.ask = { ...c.ask, warn: nudge(after, x.reply, b.mate && b.mate * s < 0, x.bad && !x.bad.startsWith('Es geht') && !x.bad.startsWith('Die Stellung')), why: [x.bad].filter(Boolean).join(' ') || 'Der Gegner steht danach deutlich besser.', reply: x.reply, now, loss, san: de(mk(fen).move(a.pv[0]).san), missed: x.missed }; return tDraw() }
    }
    tCommit({ loss, now, x, san: de(mk(fen).move(a.pv[0]).san) });
  } catch { if (c.ask) { c.ask = null; tTurn() } }
}
function tCommit({ loss, now, x, san }) {
  const c = S.tg; if (T.chance === 'win') { if (loss < 4) { if (!c.again) c.st.found++; c.note = 'Gut gesehen, das war die Chance! ' + (x?.good || '') } else c.note = `Hier war mehr drin: ${san}. ${x?.missed || ''}` }
  else c.note = loss >= 12 ? `Besser war ${san}.` : loss < 2 && !c.again ? 'Guter Zug.' : '';
  c.last = now; c.ask = null; c.again = false; arrows = []; tTurn();
}
function tEnd(r) {
  const c = S.tg; T.tok++; Object.assign(T, { busy: false, base: null, chance: '', plan: false }); c.over = r; c.ask = null;
  if (c.moves.length > 1) put('games', { id: c.id, at: Date.now(), start: c.start, moves: c.moves.map(m => m.uci), you: c.color, white: c.color === 'w' ? 'Du' : LEVELS[c.level].n, black: c.color === 'b' ? 'Du' : LEVELS[c.level].n, res: r.res, why: r.why });
  tDraw();
}
function drawTrain() {
  document.querySelectorAll('#tsub button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === set.tsub)); $('tw').checked = set.twarn; $('tc2').checked = set.tchance; if (!inGame()) return;
  const c = S.tg, mine = !c.over && !c.ask && !T.busy, btn = (a, t, k = '') => `<button data-a="${a}" class="${k}">${t}</button>`; if (!c.id) return; let h = '', b = '';
  if (c.over) {
    h = `<p>${c.st.warn ? `Gefährliche Züge erkannt: ${c.st.warn}, davon ${c.st.back} zurückgenommen.` : 'Kein grober Fehler, stark gespielt!'} ${c.st.seen ? `Chancen genutzt: ${c.st.found} von ${c.st.seen}.` : ''}</p>${c.st.warn ? '<p class="soft">Diese Stellungen warten als Aufgaben auf dich.</p>' : ''}`; b = (games.some(g => g.id === c.id) ? btn('review', 'Partie auswerten', 'main') : '');
  } else if (c.ask?.warn) {
    h = `<p>${esc(c.ask.open ? c.ask.why : c.ask.warn)}</p>`; b = btn('back', 'Neu ziehen', 'main') + (c.ask.open ? '' : btn('why', 'Warum?')) + btn('keep', 'Trotzdem spielen');
  } else {
    if (c.note) h += `<p>${esc(c.note)}</p>`;
    if (mine && set.tchance && T.chance) h += `<p class="call">${T.chance === 'win' ? 'Hier gibt es etwas zu holen. Prüf Schachs, Schlagzüge und Drohungen.' : 'Kritischer Moment: Fast jeder Zug verliert etwas. Nimm dir Zeit.'}</p>`;
    if (mine && T.tip && T.base) { const m = mk(fenAt(c, c.moves.length)).move(T.base.best); h += `<p>${T.tip === 1 ? `${NAMES[m.piece] === 'Dame' ? 'Die' : 'Der'} ${NAMES[m.piece]} auf ${m.from} spielt die Hauptrolle.` : `${de(m.san)}: ${esc(idea({ fen: fenAt(c, c.moves.length), uci: m.lan, retake: c.moves.at(-1)?.cap }))}`}</p>` }
    if (mine && T.plan) h += `<ul>${plan(fenAt(c, c.moves.length), mySans(c)).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    b = btn('plan', T.plan ? 'Plan ausblenden' : 'Was ist mein Plan?', 'main') + btn('tip', T.tip ? 'Zug zeigen' : 'Tipp') + btn('undo', 'Zurücknehmen') + btn('end', 'Beenden');
  }
  const list = setup(fenAt(c, c.moves.length), c.color, mySans(c)), n = c.moves.length; if (!c.over && !c.ask && n < 32 && list.some(x => !x[1])) h += `<div class="chkl"><span class="soft">Dein Aufbau</span>${list.map(([t, d]) => `<span class="${d ? 'done' : ''}">${d ? '✓' : '○'} ${t}</span>`).join('')}</div>`;
  $('tmsg').innerHTML = h; $('tbtn').innerHTML = b; $('tbtn').querySelectorAll('[data-a=plan],[data-a=tip],[data-a=undo]').forEach(x => x.disabled = !mine || (x.dataset.a === 'tip' && (!T.base || T.tip > 1)) || (x.dataset.a === 'undo' && mySans(c).length <= (c.pre || 0)));
}
$('tbtn').onclick = e => {
  const c = S.tg, a = e.target.dataset.a, q = c.ask; if (!a) return;
  if (a === 'back') { c.st.back++; c.moves.pop(); c.ply = c.moves.length; c.ask = null; c.again = true; arrows = []; noAnim = true; tDraw() }
  if (a === 'why') { q.open = true; arrows = q.reply ? [[q.reply, '#d3323f']] : []; tDraw() }
  if (a === 'keep') tCommit({ loss: q.loss, now: q.now, san: q.san, x: { missed: q.missed } });
  if (a === 'plan') { T.plan = !T.plan; tDraw() }
  if (a === 'tip') { T.tip++; c.again = true; c.ply = c.moves.length; if (T.tip > 1) arrows = [[T.base.best, '#0b6b7c']]; noAnim = true; tDraw() }
  if (a === 'undo') { let n = c.moves.length - 1; while (n > 0 && fenAt(c, n).split(' ')[1] !== c.color) n--; c.moves = c.moves.slice(0, n); c.ply = n; c.note = ''; c.again = true; arrows = []; noAnim = true; tTurn() }
  if (a === 'end') { if (e.target.dataset.sure) tEnd({ res: '*', why: 'Vorzeitig beendet' }); else { e.target.dataset.sure = 1; e.target.textContent = 'Wirklich beenden?' } }
  if (a === 'review') { const g = games.find(x => x.id === c.id); if (g) openGame(g, true) }
};
$('tsub').onclick = e => { const t = e.target.dataset.t; if (!t) return; set.tsub = t; ls.set('set', set); setMode('train') };
$('tw').onchange = e => { set.twarn = e.target.checked; ls.set('set', set) }; $('tc2').onchange = e => { set.tchance = e.target.checked; ls.set('set', set); refresh() };
$('tl').innerHTML = LEVELS.map((l, i) => `<option value="${i}"${i === 1 ? ' selected' : ''}>${l.n}</option>`).join('');
$('ts').innerHTML = '<option value="">Grundstellung</option>' + COURSE.find(s => s.t === 'Eröffnungen').l.map(l => `<option value="${l.id}">Mittelspiel: ${l.n}</option>`).join('');
$('ts').onchange = e => { const l = ALL.find(x => x.id === e.target.value); $('tcol').disabled = !!l; if (l) $('tcol').value = l.side || 'w' };
$('tnewF').onsubmit = e => {
  e.preventDefault(); const l = ALL.find(x => x.id === $('ts').value), col = l ? l.side || 'w' : $('tcol').value, c = S.tg = { ...ctx(), color: col, flip: col === 'b', level: +$('tl').value, id: 't' + Date.now().toString(36), over: null, ask: null, note: '', st: { warn: 0, back: 0, seen: 0, found: 0 } };
  if (l) { for (const x of l.line.split(' ')) c.moves.push(toMove(mk(fenAt(c, c.moves.length)), mk(fenAt(c, c.moves.length)).move(x).lan)); c.ply = c.moves.length; c.pre = mySans(c).length; c.note = 'Die Eröffnung ist gespielt. Jetzt brauchst du einen Plan.' }
  chat = []; drawChat(); arrows = []; draws = []; sel = null; noAnim = true; tTurn(); $('left').scrollIntoView({ block: 'nearest' });
};

/* ---------- Lessons ---------- */
const ALL = COURSE.flatMap(s => s.l), isDone = id => progress.some(p => p.id === id), markDone = id => { if (!isDone(id)) put('progress', { id, at: Date.now() }); drawCourse() };
const lSide = () => lesson?.side || 'w', sans = () => lesson.line.split(' ');
const say = () => { const n = S.learn.moves.filter((_, i) => (i % 2 === 0) === (S.learn.start.split(' ')[1] === lSide())).length; return lesson.say[lState === 'done' ? lesson.say.length - 1 : n] };
function drawCourse() {
  $('ldone').textContent = `${ALL.filter(l => isDone(l.id)).length} von ${ALL.length} geschafft`;
  $('ll').innerHTML = COURSE.map(s => `<h3>${s.t}</h3>` + s.l.map(l => `<button data-l="${l.id}" class="${l === lesson ? 'on' : ''}"><span>${l.n}</span>${isDone(l.id) ? '<b aria-label="geschafft">✓</b>' : ''}</button>`).join('')).join('');
}
function openLesson(l, scroll) {
  if (l.play) { setMode('play'); newGame(7, 'w', '0', l); S.play.go = true; return refresh() }
  lesson = l; lState = 'ask'; stars = [...(l.stars || [])]; S.learn = { ...ctx(l.fen), flip: lSide() === 'b' }; arrows = []; draws = []; sel = null; noAnim = true; chat = []; drawChat();
  if (l.line && l.fen.split(' ')[1] !== lSide()) replyLesson(); drawCourse(); refresh(); if (scroll) $('left').scrollIntoView({ block: 'nearest' });
}
function replyLesson() { const l = lesson, c = S.learn; lState = 'wait'; setTimeout(() => { if (lesson !== l || S.learn !== c) return; const g = mk(fenAt(c, c.moves.length)); c.ply = c.moves.length; push(c, g.move(sans()[c.moves.length]).lan); lState = 'ask'; refresh() }, 700) }
function checkLesson(uci) {
  const c = S.learn; if (lesson.stars) {
    push(c, uci); const m = c.moves.at(-1); m.fen = m.fen.replace(' b ', ' w '); stars = stars.filter(s => s !== uci.slice(2, 4)); if (!stars.length) { lState = 'done'; markDone(lesson.id) } return refresh();
  }
  const want = mk(fenAt(c)).move(sans()[c.moves.length]), got = mk(fenAt(c)), m = got.move(uci), last = c.moves.length === sans().length - 1;
  if (m.lan !== want.lan && !(last && want.san.endsWith('#') && got.isCheckmate())) { noAnim = true; refresh(); $('status').textContent = de(m.san) + ' passt hier nicht. Versuch es noch einmal.'; return }
  push(c, uci); if (last) { lState = 'done'; markDone(lesson.id) } else replyLesson(); refresh();
}
// Shortest way through the stars, for the hint and the target number of moves
function starPath(fen, st) {
  const Q = [[fen.split(' ')[0], st, []]], seen = new Set();
  while (Q.length) { const [f, s, path] = Q.shift(); if (!s.length) return path; for (const m of mk(f + ' w - - 0 1').moves({ verbose: true })) { const n = m.after.split(' ')[0], r = s.filter(x => x !== m.to), k = n + r; if (!seen.has(k)) { seen.add(k); Q.push([n, r, [...path, m.lan]]) } } }
  return [];
}
$('ll').onclick = e => { const l = ALL.find(x => x.id === e.target.closest('button')?.dataset.l); if (l) openLesson(l, true) };
$('lr').onclick = () => openLesson(lesson);
$('ln').onclick = () => openLesson(ALL[(ALL.indexOf(lesson) + 1) % ALL.length]);
$('lh').onclick = () => { const c = S.learn; if (lState !== 'ask' || c.ply !== c.moves.length) return; arrows = [[lesson.stars ? starPath(fenAt(c), stars)[0] : mk(fenAt(c)).move(sans()[c.moves.length]).lan, '#2e9e44']]; drawArrows() };

/* ---------- Drawing ---------- */
const clock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
function drawWho() {
  const c = view(), top = c.flip ? 'w' : 'b', bot = c.flip ? 'b' : 'w', val = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, m = { w: 0, b: 0 };
  mk(fenAt(c)).board().flat().forEach(p => p && (m[p.color] += val[p.type]));
  const vs = (S.mode === 'play' || inGame()) && c.id, stock = { p: 8, n: 2, b: 2, r: 2, q: 1 }, have = {}; if (S.mode === 'play') mk(fenAt(c)).board().flat().forEach(p => p && (have[p.color + p.type] = (have[p.color + p.type] || 0) + 1));
  const name = s => { const o = s === 'w' ? 'b' : 'w', foe = vs && s !== c.color, n = foe ? c.on ? c.foe : LEVELS[c.level].n : vs ? 'Du' : (S.mode === 'ana' && c.names?.[s]) || (s === 'w' ? 'Weiss' : 'Schwarz'), d = m[s] - m[o], more = d > 0 && S.mode !== 'learn' ? '+' + d : '';
    if (!vs || S.mode !== 'play') return esc(n) + (more ? `<small>${more}</small>` : '');
    const [a, b] = c.on ? [n] : n.split(', '); return ava(a, foe && !c.on ? c.level : foe ? 4 : 6) + `<span>${esc(a)}${b ? ` <small>${esc(b)}</small>` : ''}<small class="cap">${'pnbrq'.split('').map(t => pieceSvg(o, t).repeat(Math.max(0, stock[t] - (have[o + t] || 0)))).join('')}${more ? `<i>${more}</i>` : ''}</small></span>` };
  for (const [el, s] of [[$('topN'), top], [$('botN'), bot]]) { const t = name(s); if (el.last !== t) el.innerHTML = el.last = t }
  const turn = fenAt(c, c.moves.length).split(' ')[1];
  for (const [el, s] of [[$('topT'), top], [$('botT'), bot]]) { el.hidden = !(S.mode === 'play' && c.tc); if (c.tc) { el.textContent = clock(c.tc[s]); el.classList.toggle('on', !c.over && s === turn); el.classList.toggle('low', !c.over && s === turn && c.tc[s] < 20000) } }
}
const badge = k => { const m = KL[k]; return `<i class="bd" title="${m.n}" style="background:${m.c}${m.d ? ';color:#2a1d00' : ''}">${m.i}</i>` };
function drawMoves() {
  const c = view(), off = c.start.split(' ')[1] === 'b' ? 1 : 0, n0 = +c.start.split(' ')[5] || 1; let h = '';
  c.moves.forEach((m, i) => { const k = i + off; if (k % 2 === 0 || !i) h += `<span>${n0 + (k >> 1)}.</span>` + (k % 2 ? '<span>…</span>' : ''); h += `<button data-i="${i + 1}" class="${i + 1 === c.ply ? 'on' : ''}">${de(m.san)}${c.review ? badge(c.review.marks[i]) : ''}</button>` });
  const M = $('moves'); M.innerHTML = h; M.hidden = !h; const on = M.querySelector('.on'); if (on) M.scrollTop = on.offsetTop - M.clientHeight / 2;
  const line = c.start === START ? c.moves.slice(0, c.ply).map(m => m.san.replace(/[+#]/g, '')).join(' ') + ' ' : ''; $('open').textContent = OPENINGS.find(o => line.startsWith(o[0] + ' '))?.[1] || ''; $('open').hidden = !$('open').textContent;
}
function status() {
  const c = view(), g = mk(fenAt(c));
  if (S.mode === 'play') {
    if (!c.id) return 'Wähle einen Gegner und starte die Partie.';
    if (c.over) { if (c.over.res === '*') return c.over.why; const d = c.over.res === '1/2-1/2', won = c.over.res === (c.color === 'w' ? '1-0' : '0-1'); return (d ? 'Remis' : won ? 'Du hast gewonnen' : 'Du hast verloren') + ': ' + c.over.why }
    return c.on && online?.offer(c) === 'foe' ? c.foe + ' bietet Remis an' : busy ? (c.on ? c.foe + ' ist am Zug' : LEVELS[c.level].n.split(',')[0] + ' überlegt …') : c.ply < c.moves.length ? 'Du blätterst zurück' : g.inCheck() ? 'Schach! Du bist am Zug' : c.goal && !c.moves.length ? c.goal : 'Du bist am Zug';
  }
  if (inGame()) {
    if (!c.id) return 'Starte eine Übungspartie.'; if (c.over) { const d = c.over.res === '1/2-1/2', won = c.over.res === (c.color === 'w' ? '1-0' : '0-1'); return (d ? 'Remis' : won ? 'Du hast gewonnen' : 'Partie beendet') + ': ' + c.over.why }
    if (c.ask) return c.ask.warn ? `Sicher? ${de(c.moves.at(-1).san)} ist riskant.` : 'Dein Zug wird geprüft …';
    return T.busy ? LEVELS[c.level].n.split(',')[0] + ' überlegt …' : c.ply < c.moves.length ? 'Du blätterst zurück' : 'Du bist am Zug';
  }
  if (S.mode === 'train') {
    if (!puzzle) return ''; const best = de(new Chess(puzzle.fen).move(puzzle.best).san), side = puzzle.fen.split(' ')[1] === 'w' ? 'Weiss' : 'Schwarz';
    return { ask: side + ' am Zug: Finde den besten Zug.' + (puzzle.starter ? ' Thema: ' + puzzle.theme : ` In der Partie kam ${de(puzzle.played)}.`), check: 'Wird geprüft …', ok: 'Richtig, starker Zug!', no: 'Das ist noch nicht der beste Zug.', shown: 'Lösung: ' + (puzzle.pv ? sanLine(puzzle.fen, puzzle.pv, 5) : best) }[pState];
  }
  if (S.mode === 'learn') { if (!lesson) return 'Wähle eine Lektion.'; if (lState === 'done') return lesson.stars ? `Geschafft in ${c.moves.length} Zügen, möglich sind ${starPath(lesson.fen, lesson.stars).length}.` : 'Geschafft!'; return lesson.stars ? `Noch ${stars.length} ${stars.length === 1 ? 'Stern' : 'Sterne'}` : lState === 'wait' ? 'Gut, weiter so.' : 'Du bist am Zug' }
  if (reviewing) return 'Partie wird ausgewertet …';
  if (c.review && c.ply) { const i = c.ply - 1, k = c.review.marks[i], f = fenAt(c, i), b = c.review.best[i]; return `${de(c.moves[i].san)} ist ${KL[k].t}.` + (BAD.includes(k) ? ` Besser war ${de(mk(f).move(b).san)}.` : '') }
  return g.isCheckmate() ? 'Matt' : g.isDraw() ? 'Remis' : (g.turn() === 'w' ? 'Weiss' : 'Schwarz') + ' am Zug';
}
// Reason for the current move, with the change in winning chances and how play continues
function drawWhy() {
  const c = view(), W = $('why'); let h = '';
  if (S.mode === 'train' && !inGame() && pState === 'no' && pWhy) h = `<p>${esc(pWhy)}</p>`;
  if (walk && !c.ply) h = `<p>Geh die Partie mit den Pfeilen unter dem Brett oder den Pfeiltasten durch. Zu jedem Zug steht hier, warum er gut oder schlecht war und was der beste Zug gewesen wäre.</p><p class="soft">Genauigkeit: Weiss ${Math.round(c.review.acc.w ?? 0)} %, Schwarz ${Math.round(c.review.acc.b ?? 0)} %</p>`;
  if (S.mode === 'ana' && !reviewing && c.review && c.ply) {
    const i = c.ply - 1, R = c.review, k = R.marks[i], fen = fenAt(c, i), white = fen.split(' ')[1] === 'w', retake = i > 0 && c.moves[i - 1].cap, x = explain({ fen, uci: c.moves[i].uci, a: { pv: R.pvs[i], mate: R.mates?.[i] }, b: { pv: R.pvs[i + 1], mate: R.mates?.[i + 1] }, kind: k, retake }), pc = v => Math.round(white ? v : 100 - v), weak = BAD.includes(k), alt = better(c, i);
    const ai = walk && set.ai && window.claude, note = ai && (R.notes?.[c.ply] || (aiBusy?.R === R && aiBusy.part[c.ply])), own = [x.bad, x.missed, x.good].filter(Boolean);
    h = (note ? [note] : own.length ? own : [idea({ fen, uci: c.moves[i].uci, retake })]).map(t => `<p style="white-space:pre-wrap">${esc(t)}</p>`).join('');
    if (ai && !note) h += aiErr ? `<p class="soft">${esc(aiErr)} Du siehst die eingebaute Erklärung. <button data-w="ai" style="min-height:32px;padding:2px 10px">Nochmals versuchen</button></p>` : '<p class="soft">Claude schreibt die ausführliche Erklärung …</p>';
    if (walk && alt) h += `<div><button data-w="peek">${peek ? 'Zurück zum gespielten Zug' : `Besten Zug ${esc(de(mk(fen).move(R.best[i]).san))} auf dem Brett zeigen`}</button></div>`;
    if (weak || (walk && alt)) h += `<p class="soft"><b style="color:var(--ink)">Grün</b> ${weak ? 'war besser' : 'war noch genauer'}: ${esc(sanLine(fen, R.pvs[i], 5))}${weak && R.pvs[i + 1][0] ? `<br><b style="color:var(--ink)">Rot</b> ist die starke Antwort: ${esc(sanLine(c.moves[i].fen, R.pvs[i + 1], 5))}` : ''}</p>`;
    if (weak) h += `<p class="soft">Gewinnchance von ${white ? 'Weiss' : 'Schwarz'}: ${pc(R.win[i])} % → ${pc(R.win[i + 1])} %</p>`;
  }
  W.innerHTML = h; W.hidden = !h;
}
/* walkthrough */
let sample, aiErr = '', aiBusy = null;
function drawWalk() {
  const c = S.ana, L = stops(c), n = L.indexOf(c.ply) + 1; $('wn').textContent = set.keys ? L.length ? `Schlüsselmoment ${n || '–'} von ${L.length}` : 'Keine Schlüsselmomente in dieser Partie' : `Zug ${c.ply} von ${c.moves.length}`;
  $('wk').checked = set.keys; $('wa').checked = set.ai; $('wal').hidden = !window.claude; if (set.ai && window.claude) notes();
}
// Claude explains several moves per request, a little ahead of the reader. Finished texts are stored with the game.
async function notes() {
  const c = S.ana, R = c.review; if (aiBusy || aiErr || !R) return; const N = R.notes ??= {}, L = stops(c), at = L.findIndex(p => p >= Math.max(1, c.ply)); if (at < 0 || !L.slice(at, at + 3).some(p => !N[p])) return;
  const want = L.slice(at).filter(p => !N[p]).slice(0, 6); aiBusy = { R, want, part: {} };
  try {
    sample ??= await window.claude?.use?.('sample') ?? null; if (!sample) throw { code: 'none' };
    const facts = want.map(p => {
      const i = p - 1, m = c.moves[i], fen = fenAt(c, i), w = fen.split(' ')[1] === 'w', k = R.marks[i], x = explain({ fen, uci: m.uci, a: { pv: R.pvs[i], mate: R.mates?.[i] }, b: { pv: R.pvs[i + 1], mate: R.mates?.[i + 1] }, kind: k, retake: i > 0 && c.moves[i - 1].cap }), pc = v => Math.round(w ? v : 100 - v);
      return `#${p}\nZug: ${sanLine(fen, [m.uci], 1)} (${w ? 'Weiss' : 'Schwarz'}, ${(w ? 'w' : 'b') === c.you ? 'der Schüler' : 'der Gegner'})\nEinstufung: ${KL[k].n}\nStellung davor (FEN): ${fen}\nGewinnchance des Ziehenden: ${pc(R.win[i])} % vorher, ${pc(R.win[i + 1])} % nachher\nBester Zug laut Engine mit Fortsetzung: ${sanLine(fen, R.pvs[i], 6) || 'keiner'}\nFortsetzung nach dem gespielten Zug: ${sanLine(m.fen, R.pvs[i + 1], 6) || 'Partieende'}\nGeprüfte Begründung: ${[x.bad, x.missed, x.good].filter(Boolean).join(' ') || idea({ fen, uci: m.uci, retake: i > 0 && c.moves[i - 1].cap })}`;
    }).join('\n\n');
    const parse = t => { const o = {}, q = t.split(/^#(\d+)[ :.]*/m); for (let i = 1; i < q.length; i += 2) if (want.includes(+q[i])) o[q[i]] = q[i + 1].trim(); return o };
    const r = await sample(`Du bist ein freundlicher Schachtrainer und gehst mit einem Schüler dessen Partie Zug für Zug durch. Erkläre zu jedem Zug unten in zwei bis drei kurzen Sätzen, warum er diese Einstufung verdient: Welche Idee steckt dahinter, was droht oder was geht schief? Bei Zügen, die nicht die besten waren, sag auch, was der beste Zug bewirkt hätte. Buchzüge und einfache gute Züge brauchen nur ein bis zwei Sätze.
Sprich den Schüler mit du an; Züge des Gegners beschreibst du als Züge des Gegners. Schreib Deutsch in Schweizer Schreibweise (ss), reinen Text ohne Markdown, Züge in deutscher Notation (K D T L S). Stütz dich nur auf die Daten und erfinde keine Varianten, Drohungen oder Figuren. Nenn keine Prozentzahlen.
Antworte genau in diesem Format, jeder Zug beginnt auf einer neuen Zeile mit seiner Nummer:
#1
Erklärung

Eröffnung: ${OPENINGS.find(o => c.start === START && (c.moves.map(m => m.san.replace(/[+#]/g, '')).join(' ') + ' ').startsWith(o[0] + ' '))?.[1] || 'unbekannt'}

${facts}`, { modelTier: 'default', cache: false, onText: ({ text }) => { if (aiBusy?.R !== R) return; aiBusy.part = parse(text); if (walk && S.ana.review === R) drawWhy() } });
    const o = parse(r.text); if (r.truncated) delete o[Object.keys(o).at(-1)]; if (!Object.keys(o).length) throw 0; Object.assign(N, o);
    const g = games.find(x => x.id === c.gid); if (g) put('games', { ...g, review: JSON.stringify(R) }); save();
  } catch (e) { aiErr = e?.code === 'rate_limited' ? 'Claude hat gerade zu viele Anfragen.' : e?.code === 'not_granted' ? 'Claude braucht deine Erlaubnis für die Erklärungen.' : e?.code === 'none' ? 'Claude ist hier nicht verfügbar.' : 'Claude konnte gerade nicht antworten.' }
  aiBusy = null; if (walk && S.ana.review === R) { drawWhy(); notes() }
}
function drawGames() {
  $('gl').innerHTML = games.length ? games.slice().sort((a, b) => b.at - a.at).map(g => `<div class="item" data-id="${esc(g.id)}"><div><strong>${esc(g.white)} – ${esc(g.black)}</strong><br><span class="soft">${new Date(g.at).toLocaleDateString('de-CH')} · ${esc(g.res)} · ${Math.ceil(g.moves.length / 2)} Züge${g.acc?.[g.you] != null ? ' · Genauigkeit ' + Math.round(g.acc[g.you]) + ' %' : ''}</span></div><div class="row"><button data-a="open">Analysieren</button><button data-a="del">Löschen</button></div></div>`).join('') : '<p class="soft">Noch keine Partien. Beendete und geladene Partien erscheinen hier.</p>';
}
function refresh() {
  const m = S.mode, c = view(); if (walk && (m !== 'ana' || !c.review)) walk = false; if (!walk) peek = null; drawBoard(); drawWho(); drawMoves(); $('status').textContent = status(); drawWhy();
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
  const show = (id, on) => $(id).hidden = !on, ana = m === 'ana';
  const run = c.id && !c.over && (c.go || c.on || c.moves.length); show('new', m === 'play' && (!run || c.menu)); show('panel', m !== 'play' || run || c.moves.length); $('panel').classList.toggle('play', m === 'play'); show('load', ana && !walk || m === 'list'); show('games', m === 'list'); show('coach', m !== 'list' && m !== 'play' && !(m === 'learn' && (!lesson || lesson.stars))); show('course', m === 'learn'); show('lesson', m === 'learn' && lesson); show('key', ana && c.review); show('retry', ana && c.review && c.ply && BAD.includes(c.review.marks[c.ply - 1])); $('pen').setAttribute('aria-pressed', pen); $('draw').hidden = !pen;
  if (m === 'learn' && lesson) { $('lt').textContent = lesson.stars ? lesson.text : say(); $('lh').hidden = lState === 'done' } show('playBtns', m === 'play' && c.id); show('anaBtns', ana && !walk); show('walk', ana && walk); show('goWalk', c.moves.length && (c.review || !c.main)); show('trainBtns', m === 'train' && !inGame()); show('tsub', m === 'train'); show('tgame', inGame() && c.id); show('tnew', inGame()); if (m === 'train') drawTrain(); show('bar', ana && (liveOn || walk) && set.bar); show('lines', ana && liveOn && !reviewing && !walk); show('typed', set.typed && m !== 'list' && !(ana && walk)); show('result', ana && c.review && !walk);
  const on = c.on && !c.over, off = on ? online?.offer(c) : ''; show('undo', !c.over && !c.on); show('resign', !c.over); show('toAna', c.over && c.moves.length); show('rematch', c.over && c.on); show('offer', on && off !== 'me'); show('nodraw', off === 'foe'); show('newBtn', !c.menu && run); $('offer').textContent = off === 'foe' ? 'Remis annehmen' : 'Remis anbieten';
  if (!$('new').hidden) drawNew(); show('back', ana && c.main); show('review', ana && c.moves.length && !c.review && !c.main);
  $('goWalk').disabled = !!reviewing; if (walk) drawWalk();
  $('undo').disabled = c.moves.length < 1; $('review').disabled = !!reviewing; $('live').textContent = liveOn ? 'Engine aus' : 'Engine ein';
  $('show').textContent = pState === 'no' ? 'Nochmals versuchen' : 'Lösung zeigen'; $('show').disabled = !['ask', 'no'].includes(pState); $('bar').classList.toggle('flip', c.flip);
  if (ana && c.review) { $('accW').textContent = c.review.acc.w == null ? '–' : Math.round(c.review.acc.w) + ' %'; $('accB').textContent = c.review.acc.b == null ? '–' : Math.round(c.review.acc.b) + ' %'; drawCount(); drawGraph() }
  live(); if (ana && hintAlt()) drawArrows(); save();
}

function drawCount() {
  const c = S.ana, f = c.start.split(' ')[1] === 'w' ? 0 : 1, n = { w: {}, b: {} }; c.review.marks.forEach((k, i) => { const s = (i + f) % 2 ? 'b' : 'w'; n[s][k] = (n[s][k] || 0) + 1 });
  $('cnt').innerHTML = Object.keys(KL).filter(k => n.w[k] || n.b[k]).map(k => `<span>${n.w[k] || 0}</span>${badge(k)}<span>${n.b[k] || 0}<span>${KL[k].n}</span></span>`).join('');
}

/* ---------- Controls ---------- */
// Next or previous stop; the walkthrough can skip to key moments
const stops = c => c.moves.map((_, i) => i + 1).filter(p => !set.keys || KEY.includes(c.review.marks[p - 1]));
const near = d => { const c = view(); if (!walk || !set.keys) return c.ply + d; const L = stops(c); return d > 0 ? L.find(p => p > c.ply) ?? c.ply : L.findLast(p => p < c.ply) ?? 0 };
function go(p) { const c = view(); sel = null; peek = null; arrows = []; pre = []; if (S.mode !== 'play') draws = []; noAnim = p !== c.ply + 1; c.ply = Math.max(0, Math.min(c.moves.length, p)); refresh() }
function setMode(m) { S.mode = m; walk = false; peek = null; sel = null; arrows = []; pre = []; draws = []; noAnim = true; if (m !== 'ana') cancelReview(); if (m === 'list') drawGames(); if (m === 'train' && !inGame() && !puzzle) nextPuzzle(); else if (m === 'learn' && !lesson) openLesson(ALL.find(l => !l.play && !isDone(l.id)) || ALL[0]); else { if (m === 'learn') drawCourse(); refresh() } }
$('nav').onclick = e => { const m = e.target.closest('button')?.dataset.m; if (m) { setMode(m); scrollTo(0, 0) } };
[...$('nav').children].forEach((b, i) => b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 100 100" aria-hidden="true">${PIECES['pqnbr'[i]]}</svg>`));
$('steps').onclick = e => { const s = e.target.dataset.s, c = view(); if (s === 'flip') { c.flip = !c.flip; noAnim = true; refresh() } else if (s === 'draw') { pen = !pen; sel = null; refresh() } else if (s) go({ first: 0, prev: near(-1), next: near(1), last: c.moves.length }[s]) };
$('moves').onclick = e => e.target.dataset.i && go(+e.target.dataset.i);
addEventListener('keydown', e => { if (e.key === 'Escape' && S.mode === 'play' && (pre.length || sel)) return dropPre(); if (e.target.closest('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return; const c = view(), p = { ArrowLeft: near(-1), ArrowRight: near(1), Home: 0, End: c.moves.length }[e.key]; if (p != null) { e.preventDefault(); go(p) } });
const HUES = ['#2e7d4f', '#a3541d', '#8e3a68', '#2b6ca3', '#6b4fa0', '#9c3030', '#3d5a66', '#444444'], ava = (n, i) => `<span class="ava" style="background:${HUES[i % 8]}">${esc(n[0].toUpperCase())}</span>`;
$('levels').innerHTML = LEVELS.map((l, i) => { const [n, x] = l.n.split(', '); return `<label><input type="radio" name="level" value="${i}"><span>${ava(n, i)}<b>${n}<small>${x || 'Stockfish'}</small></b></span></label>` }).join('');
$('colors').innerHTML = [['w', 'Weiss'], ['r', 'Zufall'], ['b', 'Schwarz']].map(([v, n]) => `<label><input type="radio" name="color" value="${v}"${v === 'w' ? ' checked' : ''}><span>${v === 'r' ? '' : pieceSvg(v, 'k', 'rochade')}${n}</span></label>`).join('');
const newVals = () => ['level', 'color', 'tc'].map(n => $('newF').elements[n].value);
let rival = ls.get('rival', 'comp');
function drawNew() { const fr = rival === 'friend' && !window.claude; for (const b of $('who').children) b.setAttribute('aria-pressed', b.dataset.w === rival); $('lvF').hidden = $('goComp').hidden = fr; $('friends').hidden = !fr; $('goOn').hidden = fr || !S.comp || !S.play.on; if (S.comp) $('goOn').textContent = 'Weiter gegen ' + LEVELS[S.comp.level].n.split(',')[0] }
$('who').onclick = e => { const w = e.target.closest('button')?.dataset.w; if (w) { rival = w; ls.set('rival', w); drawNew(); if (w === 'friend') online?.show() } };
$('goOn').onclick = () => { S.play = S.comp; S.comp = null; S.play.menu = false; pre = []; draws = []; sel = null; busy = false; tLast = Date.now(); noAnim = true; if (foeTurn(S.play)) reply(); refresh() };
$('offer').onclick = () => online.draw(S.play); $('nodraw').onclick = () => online.draw(S.play, true);
$('rematch').onclick = () => { online.rematch(S.play); rival = 'friend'; ls.set('rival', rival); refresh() };
$('newBtn').onclick = () => { S.play.menu = true; refresh(); $('new').scrollIntoView({ block: 'nearest' }) };
function newGame(level, col, tc, les) {
  S.comp = null;
  playTok++; busy = false; if (col === 'r') col = Math.random() < .5 ? 'w' : 'b'; const [b, i] = tc.split('+').map(Number);
  S.play = { ...ctx(les?.fen), lesson: les?.id, goal: les?.text, color: col, flip: col === 'b', level, over: null, id: 'g' + Date.now().toString(36), tc: b ? { w: b * 1000, b: b * 1000, inc: i || 0 } : null };
  chat = []; drawChat(); arrows = []; draws = []; pre = []; sel = null; noAnim = true; tLast = Date.now(); if (col === 'b') reply(); refresh();
}
$('newF').onsubmit = e => { e.preventDefault(); const v = newVals(); ls.set('new', v); newGame(+v[0], v[1], v[2]); S.play.go = true; refresh(); $('left').scrollIntoView({ block: 'nearest' }) };
$('undo').onclick = () => { const c = S.play; playTok++; busy = false; let n = c.moves.length; do n--; while (n > 0 && (fenAt(c, n).split(' ')[1] !== c.color)); c.moves = c.moves.slice(0, Math.max(0, n)); c.ply = c.moves.length; arrows = []; pre = []; sel = null; noAnim = true; if (fenAt(c).split(' ')[1] !== c.color) reply(); refresh() };
$('resign').onclick = e => { const b = e.currentTarget; if (b.dataset.sure) { finish({ res: S.play.color === 'w' ? '0-1' : '1-0', why: 'Aufgegeben' }); delete b.dataset.sure; b.textContent = 'Aufgeben'; refresh() } else { b.dataset.sure = 1; b.textContent = 'Wirklich?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Aufgeben' }, 3000) } };
$('toAna').onclick = () => { const g = games.find(x => x.id === S.play.id); if (g) openGame(g, true) };
$('review').onclick = review;
$('back').onclick = () => { Object.assign(S.ana, S.ana.main, { main: null }); arrows = []; noAnim = true; refresh() };
$('live').onclick = () => { liveOn = !liveOn; ls.set('live', liveOn); arrows = []; refresh() };
$('key').onclick = () => { const M = S.ana.review.marks, n = M.length; for (let i = 0; i < n; i++) { const p = (S.ana.ply + i) % n; if (KEY.includes(M[p])) return go(p + 1) } };
$('goWalk').onclick = async () => { const c = S.ana; if (!c.review) await review(); if (S.ana !== c || !c.review || S.mode !== 'ana') return; walk = true; sel = null; draws = []; aiErr = ''; go(0); $('left').scrollIntoView({ block: 'nearest' }) };
$('endWalk').onclick = () => { walk = false; peek = null; arrows = []; noAnim = true; refresh() };
$('wk').onchange = e => { set.keys = e.target.checked; ls.set('set', set); refresh() };
$('wa').onchange = e => { set.ai = e.target.checked; aiErr = ''; ls.set('set', set); refresh() };
$('why').onclick = e => {
  const a = e.target.dataset.w, c = S.ana, i = c.ply - 1; if (a === 'ai') { aiErr = ''; return refresh() } if (a !== 'peek') return;
  if (peek) { peek = null; noAnim = true } else { const m = mk(fenAt(c, i)).move(c.review.best[i]); peek = { fen: m.after, uci: m.lan, san: m.san } } lastDrawn = ''; drawBoard(); drawWhy(); $('why').querySelector('[data-w=peek]')?.focus({ preventScroll: true }); $('wrap').scrollIntoView({ block: 'nearest' });
};
$('retry').onclick = () => { const c = S.ana, i = c.ply - 1, f = fenAt(c, i); puzzle = { tmp: 1, id: 'tmp', fen: f, best: c.review.best[i], pv: c.review.pvs[i], played: c.moves[i].san, ok: 0 }; set.tsub = 'puzzle'; setMode('train'); nextPuzzle(puzzle) };
$('wipe').onclick = () => { draws = []; drawArrows() };
$('draw').insertAdjacentHTML('afterbegin', [['#f08a00', 'Orange'], ['#2e9e44', 'Grün'], ['#2878d8', 'Blau'], ['#d62839', 'Rot']].map(([c, n]) => `<button data-c="${c}" aria-label="${n}" aria-pressed="${c === ink}" style="background:${c}"></button>`).join(''));
$('draw').addEventListener('click', e => { if (!e.target.dataset.c) return; ink = e.target.dataset.c; $('draw').querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === ink)) });
/* settings dialog */
function drawSet() {
  const btn = (k, id, inner, n) => `<button data-k="${k}" data-v="${id}" aria-pressed="${set[k] === id}">${inner}${n}</button>`, sq = (a, b) => `<span class="sw">${[a, b, b, a].map(c => `<i style="background:${c}"></i>`).join('')}</span>`;
  $('pb').innerHTML = Object.entries(BOARDS).map(([id, [n, a, b]]) => btn('board', id, sq(a, b), n)).join('');
  $('pp').innerHTML = Object.entries(SETS).map(([id, n]) => btn('pc', id, `<span data-pc="${id}" style="background:var(--dunkel);border-radius:4px;display:flex">${pieceSvg('w', 'n', id)}${pieceSvg('b', 'q', id)}</span>`, n)).join('');
  $('pu').innerHTML = Object.entries(UIS).map(([id, [n, a, b]]) => btn('ui', id, sq(a, b), n)).join('');
  $('tg').innerHTML = [['pre', 'Premoves erlauben'], ['num', 'Eigene Pfeile nummerieren'], ['queen', 'Bauern immer in Dame umwandeln'], ['dots', 'Mögliche Züge anzeigen'], ['coords', 'Koordinaten anzeigen'], ['anim', 'Züge animieren'], ['bar', 'Bewertungsbalken in der Analyse'], ['typed', 'Züge eintippen'], ['sound', 'Ton']].map(([k, n]) => `<label for="s-${k}">${n}<input type="checkbox" id="s-${k}" data-k="${k}"${set[k] ? ' checked' : ''}></label>`).join('') + `<label for="s-think">Tempo des Gegners<select id="s-think" data-k="think"><option value="normal">Menschlich</option><option value="fast"${set.think === 'fast' ? ' selected' : ''}>Schnell</option></select></label>`;
}
const setTo = (k, v) => { set[k] = v; ls.set('set', set); look(); noAnim = true; if (k === 'sound') beep(); refresh() };
$('gear').onclick = () => { drawSet(); $('set').showModal() }; $('setx').onclick = () => $('set').close(); $('set').onclick = e => { if (e.target === $('set')) $('set').close(); const b = e.target.closest('button[data-k]'); if (b) { setTo(b.dataset.k, b.dataset.v); drawSet(); $('set').querySelector(`[data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`).focus() } };
$('tg').onchange = e => setTo(e.target.dataset.k, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
const flash = (b, t) => { const o = b.dataset.o ??= b.textContent; b.textContent = t; setTimeout(() => b.textContent = o, 2000) };
$('bx').onclick = async e => { const b = e.currentTarget, t = JSON.stringify({ rochade: 1, games: games.map(clean), puzzles: puzzles.map(clean), progress: progress.map(clean) }); $('bk').value = t; try { await navigator.clipboard.writeText(t); flash(b, 'Kopiert') } catch { $('bk').select(); flash(b, 'Bitte markierten Text kopieren') } };
$('bi').onclick = async e => { const b = e.currentTarget; try { const d = JSON.parse($('bk').value); if (!d.rochade) throw 0; let n = 0; for (const k of Object.keys(lists)) for (const o of d[k] || []) if (/^[\w-]{1,40}$/.test(o.id) && !lists[k]().some(x => x.id === o.id)) { if (k === 'games') { const g = mk(o.start); o.moves.forEach(u => g.move(u)) } if (k === 'puzzles') new Chess(o.fen).move(o.best); const sent = put(k, o); if (!db?.cloud) await sent; n++ } drawGames(); drawCourse(); flash(b, n + ' Einträge übernommen') } catch { flash(b, 'Keine gültige Sicherung') } };
$('copy').onclick = async e => { const b = e.currentTarget, c = S.ana, g = replay(c); if (c.names) { g.setHeader('White', c.names.w); g.setHeader('Black', c.names.b) } if (c.res) g.setHeader('Result', c.res); try { await navigator.clipboard.writeText(g.pgn()); b.textContent = 'Kopiert' } catch { $('pgn').value = g.pgn(); b.textContent = 'Steht unten im Feld' } setTimeout(() => b.textContent = 'PGN kopieren', 2000) };
function openGame(g, rev) {
  cancelReview(); const c = S.ana = { ...ctx(g.start), you: g.you, gid: g.id, names: { w: g.white, b: g.black }, res: g.res, flip: g.you === 'b' }, b = new Chess(g.start); c.moves = g.moves.map(u => toMove(b, u)); c.ply = rev ? c.moves.length : 0;
  try { const R = JSON.parse(g.review || 'null'); if (R?.v === 2 && R.mates && R.marks.length === c.moves.length && R.pvs.length === R.marks.length + 1 && R.marks.every(k => KL[k])) c.review = R } catch {}
  chat = []; drawChat(); setMode('ana'); if (rev && !c.review) review();
}
$('gl').onclick = e => { const id = e.target.closest('.item')?.dataset.id, a = e.target.dataset.a, g = games.find(x => x.id === id); if (!g || !a) return; if (a === 'open') openGame(g); else if (e.target.dataset.sure) { drop('games', id); drawGames() } else { e.target.dataset.sure = 1; e.target.textContent = 'Wirklich löschen?' } };
function loadGame(t, you) {
  const g = new Chess(); g.loadPgn(t); const h = g.getHeaders(), mv = g.history({ verbose: true }); if (!mv.length) throw 0; const nm = (x, d) => (x && x !== '?' ? x : d).slice(0, 60);
  const o = { id: 'g' + hash(mv.map(m => m.lan).join() + h.White + h.Date), at: Date.now(), start: mv[0].before, moves: mv.map(m => m.lan), you, white: nm(h.White, 'Weiss'), black: nm(h.Black, 'Schwarz'), res: h.Result || '*' };
  if (!games.some(x => x.id === o.id)) put('games', o); openGame(games.find(x => x.id === o.id)); scrollTo(0, 0);
}
// Finished games from chess.com's public API. Claude's page sandbox blocks other hosts, so this only shows in the installed web version.
let ccGames = []; $('cc').hidden = !!window.claude; $('ccu').value = ls.get('ccu', '');
$('cc').onsubmit = async e => {
  e.preventDefault(); const u = $('ccu').value.trim().toLowerCase(), msg = $('loadMsg'); if (!/^[\w-]{2,30}$/.test(u)) { msg.textContent = 'Bitte einen gültigen Benutzernamen eingeben.'; return } ls.set('ccu', u); msg.textContent = 'Partien werden geholt …';
  try {
    const j = async x => { const r = await fetch(x); if (!r.ok) throw r.status; return r.json() }, { archives } = await j(`https://api.chess.com/pub/player/${u}/games/archives`); ccGames = [];
    for (const a of archives.slice(-3).reverse()) { if (ccGames.length >= 15) break; ccGames.push(...(await j(a.replace(/^http:/, 'https:'))).games.filter(g => g.rules === 'chess' && g.pgn).reverse()) }
    ccGames = ccGames.slice(0, 15); msg.textContent = ccGames.length ? 'Die letzten Partien:' : 'Keine Partien gefunden.';
    $('ccl').innerHTML = ccGames.map((g, i) => `<div class="item"><div><strong>${esc(g.white.username)} (${esc(g.white.rating)}) – ${esc(g.black.username)} (${esc(g.black.rating)})</strong><br><span class="soft">${new Date(g.end_time * 1000).toLocaleDateString('de-CH')} · ${esc(g.time_class)}</span></div><button data-i="${i}">Laden</button></div>`).join('');
  } catch (x) { msg.textContent = x === 404 ? 'Diesen Benutzer gibt es auf chess.com nicht.' : 'chess.com ist gerade nicht erreichbar.' }
};
$('ccl').onclick = e => { const g = ccGames[e.target.dataset.i]; if (!g) return; try { loadGame(g.pgn, g.black.username.toLowerCase() === ls.get('ccu') ? 'b' : 'w') } catch { $('loadMsg').textContent = 'Diese Partie konnte ich nicht lesen.' } };
$('loadF').onsubmit = e => {
  e.preventDefault(); const t = $('pgn').value.trim(), you = $('mine').value, msg = $('loadMsg'); if (!t) return;
  try {
    if (/^([pnbrqkPNBRQK1-8]+\/){7}/.test(t)) { cancelReview(); const p = t.split(/\s+/), fen = new Chess([p[0], p[1] || 'w', p[2] || '-', p[3] || '-', p[4] || 0, p[5] || 1].join(' ')).fen(); S.ana = { ...ctx(fen), you, flip: you === 'b' }; chat = []; drawChat(); setMode('ana') }
    else {
      loadGame(t, you);
    }
    $('pgn').value = ''; msg.textContent = 'Geladen.';
  } catch { msg.textContent = 'Das konnte ich nicht lesen. Füge eine einzelne Partie als PGN oder eine Stellung als FEN ein.' }
};
$('typed').onsubmit = e => { e.preventDefault(); const g = canMove(), i = $('san'); if (!g || !i.value.trim()) return; try { const m = g.move(en(i.value)); i.value = ''; sel = null; userMove(m.lan) } catch { $('status').textContent = `„${i.value}“ ist hier kein gültiger Zug.` } };

/* ---------- Coach ---------- */
let chat = [], asking = false;
function drawChat(t) { const C = $('chat'); C.replaceChildren(...chat.map(m => { const p = document.createElement('p'); p.className = m.role === 'user' ? 'me' : ''; p.textContent = m.show; return p })); C.hidden = !chat.length; C.scrollTop = 1e6 }
async function ask(q) {
  if (asking || !q.trim()) return; if (locked(fenAt(view()))) { chat.push({ role: 'assistant', show: LOCK }); return drawChat() } asking = true; $('send').disabled = true;
  const mode = S.mode, c = view(), fen = fenAt(c), mine = chat, a = { role: 'assistant', show: 'Stellung wird berechnet …' }; mine.push({ role: 'user', show: q }, a); drawChat();
  const upd = t => { a.show = t; if (chat === mine) drawChat() };
  try {
    sample ??= await window.claude?.use?.('sample') ?? null;
    const an = async f => { const e = ended(f); if (e) return e.mate ? 'Matt' : 'Remis'; const L = linesFen === f && lastLines?.[0]?.depth > 13 ? lastLines : (await engine.run({ fen: f, go: 'depth 14', multi: 3 })).lines; return L.map(l => evTxt(l) + ': ' + sanLine(f, l.pv)).join('\n') };
    const now = await an(fen), before = c.ply ? await an(fenAt(c, c.ply - 1)) : '', g = mk(fen);
    const pieces = ['w', 'b'].map(s => (s === 'w' ? 'Weiss: ' : 'Schwarz: ') + g.board().flat().filter(p => p?.color === s).map(p => NAMES[p.type] + ' ' + p.square).join(', ')).join('\n');
    const you = mode === 'play' || inGame() ? c.color : mode === 'ana' ? c.you : mode === 'learn' ? lSide() : c.start.split(' ')[1];
    const sys = `Du bist ein freundlicher Schachtrainer. Antworte auf Deutsch (Schweizer Schreibweise mit ss), in höchstens 120 Wörtern, als reiner Text ohne Markdown. Züge in deutscher Notation (K D T L S). Stütze jede konkrete Aussage auf die Engine-Daten unten und erfinde keine Varianten. Erkläre Ideen, nicht nur Zahlen.${mode === 'train' && !inGame() && ['ask', 'no'].includes(pState) ? ' Der Schüler löst gerade diese Aufgabe: Gib nur einen Denkanstoss und verrate den Lösungszug nicht.' : ''}${mode === 'learn' ? ` Lektion: ${lesson.n}. ${say()}` : ''}${mode === 'ana' && c.review && c.ply ? ` Die Auswertung stuft den letzten Zug ein als: ${KL[c.review.marks[c.ply - 1]].n}.` : ''}
Der Schüler spielt ${you === 'w' ? 'Weiss' : 'Schwarz'}. Am Zug: ${g.turn() === 'w' ? 'Weiss' : 'Schwarz'}.
FEN: ${fen}
${pieces}
Bisherige Züge: ${c.ply ? sanLine(c.start, c.moves.slice(0, c.ply).map(m => m.uci), 400) : 'keine'}
Engine jetzt (Bewertung aus Sicht von Weiss in Bauern, M = Matt in):
${now}${before ? `\nLetzter Zug: ${de(c.moves[c.ply - 1].san)}. Engine vor diesem Zug:\n${before}` : ''}`;
    const hist = mine.slice(0, -2).filter(m => m.done).slice(-6).map(m => ({ role: m.role, content: m.show }));
    if (!sample) { try { await navigator.clipboard.writeText(sys + '\n\nFrage: ' + q); upd('Ausserhalb von Claude antwortet der Coach nicht direkt. Ich habe deine Frage samt Stellung und Engine-Daten kopiert: Füge sie in einem Claude-Chat ein.') } catch { upd('Der Coach antwortet nur, wenn du die App in Claude öffnest.') } return }
    upd('Denkt nach …');
    const r = await sample([{ role: 'user', content: sys }, { role: 'assistant', content: 'Verstanden.' }, ...hist, { role: 'user', content: q }], { onText: ({ text }) => upd(text), modelTier: 'default', cache: false });
    upd(r.text); mine.at(-2).done = a.done = true;
  } catch (e) { upd(e?.code === 'rate_limited' ? 'Gerade zu viele Anfragen. Versuch es in ein paar Minuten wieder.' : e?.code === 'not_granted' ? 'Der Coach braucht deine Erlaubnis, Claude zu fragen.' : 'Das hat nicht geklappt. Versuch es noch einmal.') }
  finally { asking = false; $('send').disabled = false }
}
$('ask').onclick = e => e.target.dataset.q && ask(e.target.dataset.q);
$('chatF').onsubmit = e => { e.preventDefault(); const q = $('q').value; if (!asking) { $('q').value = ''; ask(q) } };

/* ---------- Start ---------- */
function start(d) {
  look(); drawCourse();
  const s = d?.play ? d : ls.get('state'), n = ls.get('new', ['2', 'w', '0']); ['level', 'color', 'tc'].forEach((k, i) => { $('newF').elements[k].value = n[i] });
  if (s?.play?.id) { S.play = s.play; S.ana = { ...S.ana, ...s.ana }; if (S.ana.review && (S.ana.review.v !== 2 || !S.ana.review.mates)) S.ana.review = null; S.mode = ['play', 'ana', 'train', 'learn', 'list'].includes(s.mode) ? s.mode : 'play'; if (s.tg?.id) { S.tg = s.tg; if (S.tg.ask) { S.tg.moves.pop(); S.tg.ply = S.tg.moves.length; S.tg.ask = null } setTimeout(tTurn, 800) } tLast = Date.now(); S.comp = s.comp; if (S.play.on) busy = foeTurn(S.play); else if (foeTurn(S.play)) reply(); setMode(S.mode) }
  else newGame(+n[0], n[1], n[2]);
  drawChat();
  mountBar({ sound: { get: () => set.sound, set: on => setTo('sound', on) }, settings: $('gear').onclick });
  if (window.claude) sync(); else {
    online = mountOnline({
      play: () => S.play, show: showMatch, save: saveMatch, outcome, vals: newVals, visible: () => S.mode === 'play' && !document.hidden,
      gone() { const g = games.find(x => x.id === S.play.id); S.play.over = g ? { res: g.res, why: g.why } : { res: '*', why: 'Die Partie wurde abgebrochen.' }; busy = false; pre = []; if (S.mode === 'play') refresh(); else save() },
      fen: L => { const g = mk(START); try { L.forEach(u => g.move(u)) } catch {} return g.fen() },
      idle: () => S.mode === 'play' && (S.play.over || !S.play.moves.length),
      badge(n) { const b = $('nav').firstElementChild; b.querySelector('.dot')?.remove(); if (n) b.insertAdjacentHTML('beforeend', `<span class="dot" aria-label="${n} offen">${n}</span>`); document.title = (n ? `(${n}) ` : '') + 'Rochade Schach' },
      msg: t => { $('status').textContent = t },
    });
    mountKonto({ owner: () => owner, enter, leave: () => leave(), sync, pending, online: online.connect });
  }
  if (window.claude) $('who').hidden = true; refresh();
}
const hot = window.claude?.hot; hot?.snapshot?.(() => JSON.parse(JSON.stringify({ play: S.play, tg: S.tg, ana: { ...S.ana, main: undefined }, mode: S.mode })));
hot?.ready ? hot.ready(start) : start(hot?.data);

/* installable web app: only outside Claude, where service workers are allowed */
if (!window.claude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
let prompt_; addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt_ = e; $('inst').hidden = $('insth').hidden = false });
$('inst').onclick = async () => { await prompt_?.prompt(); $('inst').hidden = $('insth').hidden = true };
