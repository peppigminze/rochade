/* konto.js – peppigminze-Konto für Rochade (pm-cloud.js, App-ID „rochade“).
   Ohne Anmeldung wird nichts von Google geladen: Das Firebase-SDK kommt erst, wenn jemand
   das Konto-Fenster öffnet oder auf diesem Gerät schon angemeldet ist.

   app: { owner(), enter(uid, remote), leave(), sync(), pending(), online(cloud) } – Datenlogik in app.js */
const $ = id => document.getElementById(id);
const EMU = ['127.0.0.1', 'localhost'].includes(location.hostname) && new URLSearchParams(location.search).has('emu')
  ? { auth: 'http://127.0.0.1:9099', host: '127.0.0.1', port: 8089 } : null; // nur lokale Tests

let cloud = null, loading = null, app = null, user = null, name = '', busy = false, mode = 'in', state = '', last = 0;

// Gleiche Form wie die Datenbank in Claude, damit app.js nur einen Abgleich kennt
const remote = () => ({
  cloud: true,
  // Kommt erst zurück, wenn der Server geantwortet hat. So wird nie ein leerer Zwischenspeicher für den echten Stand gehalten.
  ping: () => cloud.data.set('state', 'sync', { at: Date.now() }),
  doc: path => { const [k, id] = path.split('/'); return { set: o => cloud.data.set(k, id, o), delete: () => cloud.data.del(k, id) } },
  collection: k => ({ get: async () => ({ docs: (await cloud.data.list(k)).map(({ id, ...d }) => ({ id, data: () => d })) }) })
});

function load() {
  return loading ??= (async () => {
    if (!window.PMCloud) throw new Error('Das Konto ist gerade nicht verfügbar.');
    try { cloud = await PMCloud.init({ app: 'rochade', emulator: EMU }) } catch { throw new Error('Keine Verbindung zum Konto. Prüfe dein Internet und lade die Seite neu.') }
    cloud.onUser(u => { if (!busy) change(u) });
  })().catch(e => { loading = null; throw e });
}

async function change(u) {
  if (!u) { user = null; name = ''; draw(); if (app.owner()) app.leave(); return }
  if (user?.uid === u.uid) return;
  user = u; name = u.email; draw();
  if (!app.enter(u.uid, remote())) return; // die Seite lädt neu
  run(); app.online(cloud);
  try { const p = await cloud.profile(); if (p && user?.uid === u.uid) { name = p.handle; draw() } } catch {}
}

async function run() {
  if (!user || state === 'run') return;
  state = 'run'; last = Date.now(); draw();
  state = await app.sync() ? 'ok' : 'err'; draw();
}

function draw() {
  const b = $('acct'); b.textContent = user ? name : 'Anmelden'; b.title = user ? 'peppigminze-Konto: ' + name : 'Mit dem peppigminze-Konto anmelden';
  $('aForm').hidden = !!user; $('aUser').hidden = !user;
  if (user) {
    const n = app.pending(), t = `${n} ${n === 1 ? 'Eintrag wartet' : 'Einträge warten'} noch auf den Abgleich.`;
    $('aName').textContent = name; $('aMail').textContent = name === user.email ? '' : user.email;
    $('aState').textContent = state === 'err' ? 'Der Abgleich hat nicht geklappt. Deine Daten sind auf diesem Gerät gespeichert.' : !navigator.onLine ? 'Du bist offline. Der Abgleich folgt, sobald du wieder online bist.' : state === 'run' ? 'Wird abgeglichen …' : n ? t : 'Alles ist im Konto gespeichert.';
    $('aSync').disabled = state === 'run';
  } else {
    const up = mode === 'up';
    $('aIn').setAttribute('aria-pressed', !up); $('aUp').setAttribute('aria-pressed', up);
    $('aHandleL').hidden = !up; $('aHandle').required = up; $('aForgot').hidden = up;
    $('aPw').autocomplete = up ? 'new-password' : 'current-password'; $('aGo').textContent = up ? 'Konto erstellen' : 'Anmelden';
  }
}
const say = (t, bad) => { $('aMsg').textContent = t; $('aMsg').classList.toggle('bad', !!bad) };

export function mountKonto(api) {
  app = api; $('acct').hidden = false; draw();
  const D = $('acc');
  $('acct').onclick = () => { say(''); draw(); D.showModal(); load().catch(e => say(e.message, true)) };
  $('accx').onclick = () => D.close(); D.addEventListener('mousedown', e => { if (e.target === D) D.close() });
  $('aIn').onclick = () => { mode = 'in'; say(''); draw() }; $('aUp').onclick = () => { mode = 'up'; say(''); draw() };
  $('aHandle').oninput = e => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, '') };
  $('aForm').onsubmit = async e => {
    e.preventDefault(); if (busy) return; busy = true; $('aGo').disabled = true; say('Einen Moment …');
    try {
      await load(); const m = $('aEmail').value, p = $('aPw').value;
      const u = mode === 'up' ? await cloud.signUp(m, p, { handle: $('aHandle').value }) : await cloud.signIn(m, p);
      $('aPw').value = ''; say(''); change(u);
    } catch (x) { say(x.message || String(x), true) }
    busy = false; $('aGo').disabled = false;
  };
  $('aForgot').onclick = async () => {
    if (!$('aEmail').value.trim()) { say('Gib zuerst deine E-Mail-Adresse ein.', true); return $('aEmail').focus() }
    try { await load(); await cloud.resetPassword($('aEmail').value); say('Falls es dazu ein Konto gibt, ist ein Link zum Zurücksetzen unterwegs.') } catch (x) { say(x.message, true) }
  };
  $('aSync').onclick = run;
  $('aOut').onclick = async () => { try { await cloud.signOut() } catch (x) { say(x.message, true) } }; // danach meldet onUser „niemand“
  addEventListener('online', draw); addEventListener('offline', draw);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && user && Date.now() - last > 60000) run() });
  if (app.owner()) load().catch(() => {}); // sonst bleibt die App ganz ohne Google
}
export const redraw = () => app && draw();
