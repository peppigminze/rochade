/* online.js – Freunde und Online-Partien (pm-cloud.js, pm-friends.js).
   Eine Partie = ein Dokument apps/rochade/matches/{id}:
     w, b (uid), names { w, b }, from (wer eingeladen hat), open [uid] (wer sie noch in der Liste hat),
     st 'ask' | 'play' | 'done', moves [uci], at (Serverzeit des letzten Zugs), draw '' | 'w' | 'b',
     tc null | { base, inc } in Sekunden, left { w, b } in ms, res, why
   Die Regeln (firestore.rules) prüfen Reihenfolge, Farbe und Uhr. Ob ein Zug erlaubt ist, prüfen beide Browser.

   app: { play(), show(m), gone(), save(m), outcome(c), fen(moves), vals(), idle(), badge(n), msg(t) } – Brettlogik in app.js */
const SDK = 'https://www.gstatic.com/firebasejs/12.19.0/'; // gleiche Version wie pm-cloud.js, sonst gibt es zwei Firebase-Instanzen
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const M = new Map(), other = s => s === 'w' ? 'b' : 'w';
let app, cloud = null, F, db, me = '', handle = '', fr = null, L = { friends: [], asked: [], sent: [] }, first = true, sent = null, skew = 0, note = '', bad = false, state = '';
try { skew = +localStorage.getItem('rochade.skew') || 0 } catch {}

const ref = id => F.doc(db, 'apps', 'rochade', 'matches', id);
const side = m => m.w === me ? 'w' : 'b', turn = m => m.moves.length % 2 ? 'b' : 'w', foe = m => m.names[other(side(m))];
const lose = s => s === 'w' ? '0-1' : '1-0';
const tcTxt = m => m.tc ? m.tc.base / 60 + (m.tc.inc ? ' + ' + m.tc.inc : ' Min') : 'ohne Uhr';
// Restzeit einer Seite; die Uhr läuft, sobald beide einmal gezogen haben
const left = (m, s) => m.left[s] - (m.st === 'play' && m.moves.length > 1 && turn(m) === s ? Date.now() + skew - m.at.toMillis() : 0);
const say = (t, b = false) => { note = t; bad = b; draw() };
const text = e => fr?.errorText?.(e) || cloud?.errorText(e) || String(e);

async function write(id, o) {
  if (o.at) sent = { id, n: (o.moves || M.get(id).moves).length, t: Date.now() };
  await F.updateDoc(ref(id), o);
}
// Uhr dieses Geräts gegen die Serverzeit: genau, wenn der eigene Zug bestätigt zurückkommt, sonst nur als Untergrenze (at liegt nie in der Zukunft)
function sync(m) {
  const now = Date.now(), at = m.at.toMillis(), mine = sent?.id === m.id && sent.n === m.moves.length; let s = Math.max(skew, at - now);
  if (mine) { if (now - sent.t < 3000) s = at - (sent.t + now) / 2; sent = null }
  if (s !== skew) { skew = Math.round(s); try { localStorage.setItem('rochade.skew', skew) } catch {} }
}
const act = (id, o) => write(id, o).catch(e => { app.msg(text(e)); say(text(e), true) });
// Der Letzte räumt das Dokument weg
const archive = m => (m.open.length < 2 ? F.deleteDoc(ref(m.id)) : F.updateDoc(ref(m.id), { open: F.arrayRemove(me) })).catch(() => {});

function changed(snap) {
  for (const ch of snap.docChanges()) {
    const id = ch.doc.id, old = M.get(id), c = app.play();
    if (old?.st === 'ask' && old.from === me && ch.type !== 'added') { note = ch.type === 'removed' ? `Die Einladung an ${old.foe} ist nicht mehr offen.` : ''; bad = false }
    if (ch.type === 'removed') { M.delete(id); if (c.on === id && !c.over) app.gone(); continue }
    const m = { id, ...ch.doc.data({ serverTimestamps: 'estimate' }) }; m.side = side(m); m.foe = foe(m); M.set(id, m);
    if (!snap.metadata.fromCache && !ch.doc.metadata.hasPendingWrites) sync(m);
    m.fen = m.st === 'play' && m.moves.length > 5 ? app.fen(m.moves) : '';
    if (m.st === 'done') app.save(m);
    if (c.on === id) app.show(m);
    else if (old?.st === 'ask' && m.st === 'play' && m.from === me && app.idle()) open(id);
    if (m.st === 'done' && app.play().on === id) archive(m);
  }
  const c = app.play(); if (first && !snap.metadata.fromCache) { first = false; if (c.on && !c.over && !M.has(c.on)) app.gone() }
  draw();
}
function open(id) { const m = M.get(id); if (!m) return; app.show(m, true); if (m.st === 'done') archive(m) }

async function invite(uid, name, color, tc) {
  const s = color === 'r' ? 'wb'[Math.random() * 2 | 0] : color, [base, inc] = tc.split('+').map(Number);
  try {
    await F.addDoc(F.collection(db, 'apps', 'rochade', 'matches'), { w: s === 'w' ? me : uid, b: s === 'w' ? uid : me, names: { w: s === 'w' ? handle : name, b: s === 'w' ? name : handle }, from: me, open: [me, uid], st: 'ask', moves: [], at: F.serverTimestamp(), draw: '', tc: base ? { base, inc: inc || 0 } : null, left: { w: base * 1000, b: base * 1000 }, res: '', why: '' });
    say(`${name} ist eingeladen. Die Partie startet, sobald ${name} annimmt.`);
  } catch (e) { say(text(e), true) }
}

/* ---------- Bereich „Freunde“ ---------- */
const row = (h, small, btns, id) => `<div class="fr" data-id="${esc(id)}"><div>${h}${small ? `<small>${small}</small>` : ''}</div>${btns.map(([a, t, main]) => `<button type="button" data-a="${a}"${a === 'rm' ? ' aria-label="Freund entfernen" title="Freund entfernen"' : ''}${main ? ' class="main"' : ''}>${t}</button>`).join('')}</div>`;
function draw() {
  const all = [...M.values()].sort((a, b) => b.at.toMillis() - a.at.toMillis()), asks = all.filter(m => m.st === 'ask' && m.from !== me), mine = m => m.st === 'play' && turn(m) === m.side, c = app.play();
  app.badge(asks.length + L.asked.length + all.filter(m => mine(m) && !(c.on === m.id && app.visible())).length);
  const E = $('friends'); if (!E.firstChild) build(E);
  $('flogin').hidden = !!cloud; $('fname').hidden = state !== 'name'; $('fmain').hidden = state !== 'ok'; $('fload').hidden = !cloud || state === 'name' || state === 'ok';
  $('fload').firstChild.textContent = state === 'err' ? 'Freunde sind gerade nicht erreichbar.' : 'Freunde werden geladen …'; $('fagain').hidden = state !== 'err';
  $('fmsg').textContent = note; $('fmsg').style.color = bad ? 'var(--rot)' : '';
  const games = all.map(m => m.st === 'ask' ? m.from === me ? row(esc(m.foe), 'Einladung offen · ' + tcTxt(m), [['cancel', 'Zurückziehen']], m.id) : row(`${esc(m.foe)} lädt dich ein`, `Du spielst ${m.side === 'w' ? 'Weiss' : 'Schwarz'} · ${tcTxt(m)}`, [['yes', 'Annehmen', 1], ['cancel', 'Ablehnen']], m.id)
    : m.st === 'done' ? row(esc(m.foe), m.res === '1/2-1/2' ? 'Remis' : m.res === lose(m.side) ? 'Du hast verloren' : 'Du hast gewonnen', [['open', 'Ansehen']], m.id)
    : row(esc(m.foe), `${mine(m) ? 'Du bist am Zug' : 'Wartet auf den Gegner'} · ${tcTxt(m)}`, c.on === m.id ? [['open', 'Zum Brett']] : [['open', 'Spielen', mine(m)]], m.id));
  $('fgames').innerHTML = games.length ? '<h3>Partien</h3>' + games.join('') : '';
  $('flist').innerHTML = (L.asked.length ? '<h3>Anfragen</h3>' + L.asked.map(f => row(esc(f.name), 'möchte dein Freund sein', [['ok', 'Annehmen', 1], ['no', 'Ablehnen']], f.id)).join('') : '')
    + '<h3>Freunde</h3>' + (L.friends.length || L.sent.length ? '' : '<p class="soft">Noch keine Freunde. Füge jemanden über den Benutzernamen hinzu.</p>')
    + L.friends.map(f => row(esc(f.name), '', [['play', 'Einladen', 1], ['rm', '✕']], f.id)).join('') + L.sent.map(f => row(esc(f.name), 'Anfrage gesendet', [['no', 'Zurückziehen']], f.id)).join('');
}
function build(E) {
  E.innerHTML = `<div id="flogin" style="display:grid;gap:12px"><p>Mit dem peppigminze-Konto spielst du online gegen Freunde.</p><button type="button" class="main" id="fin">Anmelden</button></div>
<div id="fload"><p class="soft"></p><button type="button" id="fagain" hidden>Nochmals versuchen</button></div>
<form id="fname" class="row"><label style="flex:1 1 200px">Wähle einen Benutzernamen, damit Freunde dich finden<input id="fhandle" minlength="3" maxlength="24" required autocapitalize="off" spellcheck="false"></label><button class="main">Speichern</button></form>
<p id="fmsg" role="status"></p>
<div id="fmain"><div id="fgames"></div><div id="flist"></div><form id="fadd" class="row" style="margin-top:12px"><input id="fwho" style="flex:1 1 150px" placeholder="Benutzername" aria-label="Benutzername" maxlength="24" autocapitalize="off" autocomplete="off" spellcheck="false" required><button>Hinzufügen</button></form></div>`;
  $('fin').onclick = () => $('acct').click(); $('fagain').onclick = () => connect(cloud);
  $('fname').onsubmit = async e => { e.preventDefault(); try { await cloud.claimHandle($('fhandle').value); say(''); connect(cloud) } catch (x) { say(text(x), true) } };
  $('fadd').onsubmit = async e => { e.preventDefault(); const n = $('fwho').value.trim().toLowerCase(); try { const r = await fr.ask(n); $('fwho').value = ''; say(r === 'friends' ? `Du bist jetzt mit ${n} befreundet.` : `Anfrage an ${n} gesendet.`) } catch (x) { say(text(x), true) } };
  $('fmain').onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const id = b.closest('.fr').dataset.id, a = b.dataset.a, f = L.friends.find(x => x.id === id);
    if (a === 'rm' && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Wirklich?'; return }
    b.disabled = true;
    try {
      if (a === 'open') open(id);
      if (a === 'play') { const [, color, tc] = app.vals(); await invite(f.uid, f.name, color, tc) }
      if (a === 'yes') { await write(id, { st: 'play', at: F.serverTimestamp() }); say(''); open(id) }
      if (a === 'cancel') await F.deleteDoc(ref(id));
      if (a === 'ok') { await fr.accept(id); say('') }
      if (a === 'no' || a === 'rm') { await fr.remove(id); say('') }
    } catch (x) { say(text(x), true) }
    b.disabled = false;
  };
}

async function connect(c) {
  cloud = c; me = c.user.uid; state = ''; draw();
  try {
    const p = await c.profile(); if (!p) { state = 'name'; return draw() } handle = p.handle;
    const [a, f] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]); F = f; db = F.getFirestore(a.getApp('pm-cloud'));
    fr ??= await PMFriends.init({ cloud }); fr.watch(l => { if (l.friends.length !== L.friends.length) note = ''; L = l; draw() });
    F.onSnapshot(F.query(F.collection(db, 'apps', 'rochade', 'matches'), F.where('open', 'array-contains', me)), changed, () => { state = 'err'; draw() });
    state = 'ok';
  } catch { state = 'err' }
  draw();
}

export function mountOnline(api) {
  app = api; draw();
  return {
    connect, show: draw,
    move(c) {
      const m = M.get(c.on), s = c.color, r = app.outcome(c); if (!m) return;
      const o = { moves: c.moves.map(x => x.uci), at: F.serverTimestamp(), draw: m.draw === s ? s : '' };
      if (m.tc && m.moves.length > 1) o.left = { ...m.left, [s]: Math.max(0, Math.round(left(m, s))) + m.tc.inc * 1000 };
      if (r) Object.assign(o, { st: 'done', res: r.res, why: r.why, draw: '' });
      act(m.id, o); // lehnt der Server ab, stellt der nächste Stand das Brett zurück
    },
    // Aufgeben; vor dem zweiten Zug wird die Partie nur abgebrochen
    over(c, r) { const m = M.get(c.on); if (!m || !r) return !!c.over; if (m.moves.length < 2) F.deleteDoc(ref(m.id)).catch(e => app.msg(text(e))); else act(m.id, { st: 'done', res: lose(c.color), why: 'Aufgegeben', draw: '' }); return true },
    offer: c => { const d = M.get(c.on)?.draw; return !d ? '' : d === c.color ? 'me' : 'foe' },
    draw(c, no) { const m = M.get(c.on); if (!m) return; act(m.id, no ? { draw: '' } : m.draw && m.draw !== c.color ? { st: 'done', res: '1/2-1/2', why: 'Remis vereinbart', draw: '' } : { draw: c.color }) },
    tick(c) {
      const m = M.get(c.on); if (!m?.tc || c.over) return; c.tc = { w: Math.max(0, left(m, 'w')), b: Math.max(0, left(m, 'b')) };
      const s = turn(m); if (m.st === 'play' && left(m, s) < -1500 && Date.now() - (m.claim || 0) > 4000) { m.claim = Date.now(); write(m.id, { st: 'done', res: lose(s), why: 'Zeit abgelaufen', draw: '' }).catch(() => {}) }
    },
    rematch(c) { const f = L.friends.find(x => x.uid === c.foeId); if (!f) return app.msg('Dafür müsst ihr befreundet sein.'); invite(f.uid, f.name, other(c.color), c.tcs) },
    // Die Stellung einer laufenden Online-Partie bekommt nirgends in der App Hilfe
    locked: fen => [...M.values()].some(m => m.fen && m.fen.split(' ')[0] === fen.split(' ')[0]),
  };
}
