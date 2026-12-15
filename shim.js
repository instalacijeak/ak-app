/* AK Instalacije – sloj koji zamjenjuje Claudeov runtime (claude.use) Supabaseom.
   Aplikacija (index.html) ostaje ista; ovdje su prijava, baza, datoteke, diktiranje, AI i preuzimanja. */
(function () {
  'use strict';
  const VAPID = 'BIV6P3p0XlnGJJmHWd9gqsSkDHnhCh72rLQXjGZnEvFc4VOY0HR-AaQ9ifjsUpJyQ0GOo_AD7hnahzbLa9qypOM';
  const CFG = {
    url: 'https://zbisdrsexfxmcmqdrspt.supabase.co',
    key: 'sb_publishable__Cu8RGo6HNhQJxl7pXw-Fg_N-hOa_Em',
    domena: 'ak-instalacije.app', // korisničko ime "damir" -> damir@ak-instalacije.app
    lib: window.AK_SUPABASE_LIB || 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm'
  };
  // stari Claude ID-jevi -> imena (podaci prije prelaska)
  const STARI = { 'u_KJ4LFzPHBjBOX6gdBUcOSg': 'Antonio' };

  if (location.hash === '#satnica') { try { localStorage.setItem('ak_mod', 'satnica'); } catch (e) { } history.replaceState(null, '', location.pathname); }
  let sb = null, sesija = null, profil = null;
  let gotovo; const spreman = new Promise(r => (gotovo = r));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rid = () => { const a = new Uint8Array(10); crypto.getRandomValues(a); return Array.from(a, b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''); };

  /* ---------------- prijava ---------------- */
  const css = document.createElement('style');
  css.textContent = `#ak-login{position:fixed;inset:0;z-index:9999;background:#14161a;color:#fff;display:grid;place-items:center;padding:20px;font:16px/1.5 Barlow,system-ui,sans-serif}
#ak-login form,#ak-login .box{width:min(380px,100%);background:#1f2329;border-radius:14px;padding:26px 22px;box-shadow:0 20px 60px #0008}
#ak-login h2{font:700 30px/1.05 'Barlow Condensed',system-ui;margin:0 0 4px}#ak-login p{margin:0 0 18px;color:#b9c0c9}
#ak-login label{display:block;font-size:14px;color:#b9c0c9;margin:12px 0 4px}
#ak-login input{width:100%;font:16px Barlow,system-ui;padding:12px;border-radius:9px;border:1px solid #3a414b;background:#121418;color:#fff}
#ak-login button{width:100%;margin-top:18px;min-height:50px;font:600 18px Barlow,system-ui;border:0;border-radius:9px;background:#e8541e;color:#fff}
#ak-login .err{color:#ff9c86;min-height:22px;margin-top:10px;font-size:14px}
.ak-modal{position:fixed;inset:0;z-index:9998;background:#000a;display:grid;place-items:center;padding:16px}
.ak-modal .in{background:var(--bg,#fff);color:var(--ink,#111);width:min(560px,100%);max-height:88vh;overflow:auto;border-radius:12px;padding:20px}
.ak-modal h3{margin:0 0 10px}.ak-modal .r{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid #8883}
.ak-modal button{min-height:44px;padding:0 14px;border-radius:8px}
#ak-izbor{margin-left:8px}`;
  document.head.appendChild(css);

  function ekranPrijave(poruka) {
    let el = document.getElementById('ak-login');
    if (!el) { el = document.createElement('div'); el.id = 'ak-login'; document.body.appendChild(el); }
    el.innerHTML = `<form autocomplete="on"><h2>AK Instalacije</h2><p>Prijavi se svojim korisničkim imenom.</p>
<label for="ak-u">Korisničko ime</label><input id="ak-u" name="username" autocomplete="username" autocapitalize="none" required>
<label for="ak-p">Lozinka</label><input id="ak-p" name="password" type="password" autocomplete="current-password" required>
<button type="submit">Prijava</button><div class="err" id="ak-err">${esc(poruka || '')}</div></form>`;
    el.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const u = el.querySelector('#ak-u').value.trim(), p = el.querySelector('#ak-p').value;
      const email = u.includes('@') ? u : `${u.toLowerCase()}@${CFG.domena}`;
      el.querySelector('#ak-err').textContent = 'Prijavljujem…';
      const { error } = await sb.auth.signInWithPassword({ email, password: p });
      if (error) el.querySelector('#ak-err').textContent = 'Krivo korisničko ime ili lozinka.';
    };
  }
  function ekranCekanja() {
    let el = document.getElementById('ak-login');
    if (!el) { el = document.createElement('div'); el.id = 'ak-login'; document.body.appendChild(el); }
    el.innerHTML = `<div class="box"><h2>Čeka odobrenje</h2><p>Račun je napravljen, ali ga Antonio još nije odobrio. Javi mu se pa osvježi stranicu.</p><button id="ak-odj">Odjava</button></div>`;
    el.querySelector('#ak-odj').onclick = () => sb.auth.signOut();
  }

  async function ucitajProfil() {
    const { data } = await sb.from('profili').select('*').eq('id', sesija.user.id).maybeSingle();
    return data;
  }

  async function start() {
    let mod;
    try { mod = await import(CFG.lib); } catch (e) {
      document.body.insertAdjacentHTML('beforeend', '<div id="ak-login"><div class="box"><h2>Nema veze</h2><p>Aplikacija se ne može spojiti. Provjeri internet pa osvježi.</p></div></div>');
      return;
    }
    sb = mod.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true } });
    window.AK_SB = sb;
    let pokrenuto = false;
    sb.auth.onAuthStateChange(async (ev, s) => {
      if (ev === 'SIGNED_OUT') { location.reload(); return; }
      if (!s || pokrenuto) return;
      sesija = s;
      if (ev === 'TOKEN_REFRESHED') return;
      setTimeout(async () => {
        profil = await ucitajProfil();
        if (!profil || !profil.aktivan) { ekranCekanja(); return; }
        pokrenuto = true;
        window.AK_ULOGA = profil.uloga;
        const ping = () => { if (!document.hidden) sb.rpc('ping').then(() => {}, () => {}); };
        ping(); setInterval(ping, 120000); document.addEventListener('visibilitychange', ping);
        const el = document.getElementById('ak-login'); if (el) el.remove();
        dodajGumbe();
        obavijestiStart();
        gotovo();
      }, 0);
    });
    const { data } = await sb.auth.getSession();
    if (!data.session) ekranPrijave();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  /* ---------------- baza (Firestore-sličan API nad tablicom dokumenti) ---------------- */
  const CACHE = new Map();   // kol -> Map(id -> data)
  const SLUS = new Map();    // kol -> Set(listener)
  const DOCSLUS = new Map(); // 'kol/id' -> Set(listener)
  let kanal = null;

  const snapKol = (kol, filt) => {
    const m = CACHE.get(kol) || new Map();
    let docs = [...m.entries()].map(([id, d]) => ({ id, exists: true, data: () => JSON.parse(JSON.stringify(d)) }));
    if (filt) docs = docs.filter(x => filt(x.data()));
    return { docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f), metadata: { fromCache: false, hasPendingWrites: false } };
  };
  const snapDoc = (kol, id) => {
    const d = (CACHE.get(kol) || new Map()).get(id);
    return { id, exists: d !== undefined, data: () => d === undefined ? undefined : JSON.parse(JSON.stringify(d)), metadata: { fromCache: false } };
  };
  function javi(kol, id) {
    for (const l of SLUS.get(kol) || []) { try { l.cb(snapKol(kol, l.filt)); } catch (e) { console.error(e); } }
    for (const l of DOCSLUS.get(kol + '/' + id) || []) { try { l(snapDoc(kol, id)); } catch (e) { console.error(e); } }
  }
  function lokalno(kol, id, data) {
    if (!CACHE.has(kol)) return;
    const m = CACHE.get(kol);
    if (data === null) m.delete(id); else m.set(id, data);
    javi(kol, id);
  }
  function osigurajKanal() {
    if (kanal) return;
    kanal = sb.channel('dokumenti')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dokumenti' }, p => {
        if (p.eventType === 'DELETE') { const o = p.old || {}; if (o.kol) lokalno(o.kol, o.id, null); }
        else { const n = p.new || {}; if (n.kol) lokalno(n.kol, n.id, n.data || {}); }
      })
      .subscribe(st => { if (st === 'SUBSCRIBED') osvjeziSve(); });
  }
  const ucitano = new Map(); // kol -> Promise
  async function povuci(kol) {
    const m = new Map(); let od = 0;
    for (;;) {
      const { data, error } = await sb.from('dokumenti').select('id,data').eq('kol', kol).range(od, od + 999);
      if (error) throw error;
      for (const r of data) m.set(r.id, r.data || {});
      if (data.length < 1000) break; od += 1000;
    }
    return m;
  }
  function ucitaj(kol) {
    if (!ucitano.has(kol)) ucitano.set(kol, povuci(kol).then(m => { CACHE.set(kol, m); return m; }));
    return ucitano.get(kol);
  }
  async function osvjeziSve() { // nakon ponovnog spajanja povuci svježe
    for (const kol of [...CACHE.keys()]) { try { const m = await povuci(kol); CACHE.set(kol, m); javi(kol, ''); } catch (e) { } }
  }
  let zadnjiPad = 0;
  window.addEventListener('online', () => osvjeziSve());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - zadnjiPad > 3000) { zadnjiPad = Date.now(); osvjeziSve(); } });

  function greska(e) { const x = new Error((e && e.message) || 'Greška baze'); x.code = (e && e.code) || 'db_error'; return x; }

  function docRef(kol, id) {
    return {
      id, path: kol + '/' + id,
      async get() { await ucitaj(kol); return snapDoc(kol, id); },
      async set(d, opt) {
        const data = (opt && opt.merge) ? { ...((CACHE.get(kol) || new Map()).get(id) || {}), ...d } : { ...d };
        const staro = (CACHE.get(kol) || new Map()).get(id);
        lokalno(kol, id, data);
        const { error } = await sb.from('dokumenti').upsert({ kol, id, data });
        if (error) { lokalno(kol, id, staro === undefined ? null : staro); throw greska(error); }
      },
      async update(d) {
        const staro = (CACHE.get(kol) || new Map()).get(id);
        if (staro !== undefined) lokalno(kol, id, { ...staro, ...d });
        const { data, error } = await sb.rpc('dok_update', { p_kol: kol, p_id: id, p_patch: d });
        if (error || data === false) { if (staro !== undefined) lokalno(kol, id, staro); throw greska(error || { message: 'Zapis ne postoji', code: 'not-found' }); }
      },
      async delete() {
        const staro = (CACHE.get(kol) || new Map()).get(id);
        lokalno(kol, id, null);
        const { error } = await sb.from('dokumenti').delete().eq('kol', kol).eq('id', id);
        if (error) { if (staro !== undefined) lokalno(kol, id, staro); throw greska(error); }
      },
      onSnapshot(cb, err) {
        const k = kol + '/' + id; if (!DOCSLUS.has(k)) DOCSLUS.set(k, new Set()); DOCSLUS.get(k).add(cb);
        osigurajKanal(); ucitaj(kol).then(() => cb(snapDoc(kol, id)), e => err && err(greska(e)));
        return () => DOCSLUS.get(k).delete(cb);
      }
    };
  }
  function upit(kol, filt) {
    return {
      where(f, op, v) {
        const t = x => { const a = x ? x[f] : undefined; switch (op) { case '==': return a === v; case '!=': return a !== v; case '<': return a < v; case '<=': return a <= v; case '>': return a > v; case '>=': return a >= v; case 'in': return (v || []).includes(a); case 'array-contains': return Array.isArray(a) && a.includes(v); } return true; };
        return upit(kol, filt ? x => filt(x) && t(x) : t);
      },
      orderBy() { return upit(kol, filt); }, limit() { return upit(kol, filt); },
      async get() { await ucitaj(kol); return snapKol(kol, filt); },
      onSnapshot(cb, err) {
        if (!SLUS.has(kol)) SLUS.set(kol, new Set()); const l = { cb, filt }; SLUS.get(kol).add(l);
        osigurajKanal(); ucitaj(kol).then(() => cb(snapKol(kol, filt)), e => { console.error(e); err && err(greska(e)); });
        return () => SLUS.get(kol).delete(l);
      }
    };
  }
  const DB = {
    collection(kol) {
      const q = upit(kol);
      return {
        ...q,
        doc: id => docRef(kol, id || rid()),
        async add(d) { const r = docRef(kol, rid()); await r.set(d); return r; }
      };
    },
    doc(p) { const [kol, id] = String(p).split('/'); return docRef(kol, id); }
  };

  /* ---------------- korisnik ---------------- */
  const IMENA = new Map();
  const USER = {
    id: async () => sesija.user.id,
    isOwner: async () => !!(profil && profil.uloga === 'vlasnik'),
    can: async () => !!(profil && profil.aktivan),
    async profiles(ids) {
      const out = {}; const treba = [];
      for (const i of ids) { if (STARI[i]) out[i] = { name: STARI[i] }; else if (IMENA.has(i)) out[i] = { name: IMENA.get(i) }; else if (/^[0-9a-f-]{36}$/.test(i)) treba.push(i); }
      if (treba.length) { const { data } = await sb.from('profili').select('id,ime').in('id', treba); for (const r of data || []) { IMENA.set(r.id, r.ime); out[r.id] = { name: r.ime }; } }
      return out;
    }
  };

  /* ---------------- datoteke ---------------- */
  const URLS = new Map(), TRAZI = new Set(); let tmr = 0;
  function blobUrl(id) {
    id = String(id || ''); if (!id) return '';
    if (URLS.has(id)) return URLS.get(id);
    TRAZI.add(id); clearTimeout(tmr); tmr = setTimeout(dohvatiUrlove, 30);
    return 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  }
  async function dohvatiUrlove() {
    const ids = [...TRAZI]; TRAZI.clear(); if (!ids.length || !sb) return;
    const { data } = await sb.storage.from('datoteke').createSignedUrls(ids.map(i => 'd/' + i), 60 * 60 * 24 * 6);
    for (const r of data || []) if (r.signedUrl) URLS.set(r.path.slice(2), r.signedUrl);
    window.dispatchEvent(new Event('akblob'));
  }
  async function blobFetch(id) {
    const { data, error } = await sb.storage.from('datoteke').download('d/' + id);
    if (error) throw error; return data;
  }
  window.akBlob = blobUrl; window.akBlobFetch = blobFetch;
  const ASSETS = {
    async upload(blob) {
      const id = rid() + rid();
      const { error } = await sb.storage.from('datoteke').upload('d/' + id, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
      if (error) throw greska(error);
      URLS.set(id, URL.createObjectURL(blob));
      return { id };
    }
  };

  /* ---------------- preuzimanja ---------------- */
  const DOWNLOADS = {
    async save({ filename, data }) {
      const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = document.createElement('a'); a.href = u; a.download = filename || 'datoteka'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 30000);
    }
  };

  /* ---------------- AI (preko edge funkcije, treba Anthropic API ključ) ---------------- */
  const b64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });
  let aiStanje = null;
  async function aiPoziv(body) {
    const { data, error } = await sb.functions.invoke('ai', { body });
    if (error) {
      let c = 'unavailable'; try { const j = await error.context.json(); c = j.error || c; } catch (e) { }
      const x = new Error(c); x.code = c; throw x;
    }
    return data;
  }
  const SAMPLE = {
    async limits() { if (!aiStanje) aiStanje = await aiPoziv({ limits: true }).catch(() => ({ images: false, enabled: false })); return aiStanje; },
    async json(prompt, opt = {}) {
      const images = [];
      for (const i of opt.images || []) images.push(await b64(i));
      const r = await aiPoziv({ prompt, images, tier: opt.modelTier || 'quick' });
      return r.json;
    }
  };

  /* ---------------- diktiranje (prepoznavanje govora u pregledniku) ---------------- */
  function napraviDiktat() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    const ls = { state: [], partial: [], final: [] };
    let rec = null, aktivno = false;
    const emit = (t, v) => ls[t].forEach(f => { try { f(v); } catch (e) { } });
    return {
      onState: f => ls.state.push(f), onPartial: f => ls.partial.push(f), onFinal: f => ls.final.push(f),
      active: () => aktivno,
      start(o = {}) {
        return new Promise((res, rej) => {
          try {
            rec = new SR(); rec.lang = (o.language || 'hr') === 'hr' ? 'hr-HR' : o.language; rec.interimResults = true; rec.continuous = true;
            rec.onstart = () => { aktivno = true; emit('state', { state: 'listening' }); res(); };
            rec.onresult = ev => {
              let par = '';
              for (let i = ev.resultIndex; i < ev.results.length; i++) {
                const r = ev.results[i]; if (r.isFinal) emit('final', { text: (r[0].transcript || '').replace(/^\s*/, ' ') }); else par += r[0].transcript;
              }
              emit('partial', { text: par });
            };
            rec.onerror = e => { const c = e.error === 'not-allowed' ? 'not_granted' : e.error === 'aborted' ? 'stopped' : 'unavailable'; if (!aktivno) { const x = new Error(c); x.code = c; rej(x); } };
            rec.onend = () => { aktivno = false; emit('state', { state: 'idle' }); };
            rec.start();
          } catch (e) { const x = new Error('unavailable'); x.code = 'unavailable'; rej(x); }
        });
      },
      stop() { return new Promise(res => { if (!rec || !aktivno) return res(); const s = rec.onend; rec.onend = () => { s && s(); res(); }; rec.stop(); }); }
    };
  }

  /* ---------------- claude.use ---------------- */
  window.claude = {
    async use(n) {
      await spreman;
      switch (n) {
        case 'db': return DB;
        case 'user': return USER;
        case 'assets': return ASSETS;
        case 'downloads': return DOWNLOADS;
        case 'sample': { const l = await SAMPLE.limits(); return l && l.enabled ? SAMPLE : null; }
        case 'dictation': return napraviDiktat();
        default: return null;
      }
    }
  };

  /* ---------------- gumbi u zaglavlju: Korisnici (vlasnik), Odjava ---------------- */
  function dodajGumbe() {
    const hd = document.querySelector('header'); if (!hd || document.getElementById('ak-gear')) return;
    if (!document.getElementById('ak-gear-css')) { const st = document.createElement('style'); st.id = 'ak-gear-css';
      st.textContent = 'header{position:relative}#ak-gear{position:absolute;top:8px;right:10px;width:42px;height:42px;border-radius:50%;border:0;background:transparent;color:inherit;font-size:24px;line-height:42px;padding:0;cursor:pointer;opacity:.75;z-index:30}#ak-ref{position:absolute;top:8px;right:56px;width:42px;height:42px;border-radius:50%;border:0;background:transparent;color:inherit;font-size:24px;line-height:42px;padding:0;cursor:pointer;opacity:.75;z-index:30}#ak-ref:hover{opacity:1;background:rgba(127,127,127,.18)}#ak-gear:hover,#ak-gear[aria-expanded=true]{opacity:1;background:rgba(255,255,255,.12)}#ak-meni{position:absolute;top:54px;right:10px;background:#fff;color:#1d1d1b;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.3);padding:8px;min-width:230px;z-index:31;display:flex;flex-direction:column;gap:6px}#ak-meni[hidden]{display:none}#ak-meni .ime{font-size:13px;color:#777;padding:4px 8px 2px}#ak-meni button{width:100%;text-align:left}#ak-meni #ak-odjava.potvrdi{background:#b3261e;color:#fff;border-color:#b3261e}header h1{padding-right:96px}body:has(#pv:not(.hide)) #ak-gear,body:has(#pv:not(.hide)) #ak-ref,body:has(#pv:not(.hide)) #ak-meni{display:none!important}';
      document.head.appendChild(st); }
    const g = document.createElement('button'); g.id = 'ak-gear'; g.type = 'button'; g.title = 'Postavke i odjava'; g.setAttribute('aria-label', 'Postavke i odjava'); g.setAttribute('aria-expanded', 'false'); g.textContent = '⚙';
    const m = document.createElement('div'); m.id = 'ak-meni'; m.hidden = true;
    m.innerHTML = `<div class="ime">Prijavljen: <b>${esc(profil.ime)}</b></div>` + '<button class="sm" id="ak-osv" type="button">↻ Osvježi aplikaciju</button>' + (profil.uloga === 'vlasnik' ? '<button class="sm" id="ak-kor" type="button">Postavke</button>' : '') + '<button class="sm" id="ak-odjava" type="button">Odjava iz aplikacije</button>';
    const rf = document.createElement('button'); rf.id = 'ak-ref'; rf.type = 'button'; rf.title = 'Osvježi aplikaciju'; rf.setAttribute('aria-label', 'Osvježi aplikaciju'); rf.textContent = '↻';
    rf.onclick = async () => { rf.disabled = true; try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); } catch (e) { } location.reload(); };
    hd.appendChild(rf); hd.appendChild(g); hd.appendChild(m);
    const zatvori = () => { m.hidden = true; g.setAttribute('aria-expanded', 'false'); const o = m.querySelector('#ak-odjava'); o.classList.remove('potvrdi'); o.textContent = 'Odjava iz aplikacije'; delete o.dataset.c; };
    g.onclick = e => { e.stopPropagation(); if (m.hidden) { m.hidden = false; g.setAttribute('aria-expanded', 'true'); } else zatvori(); };
    m.onclick = e => e.stopPropagation();
    document.addEventListener('click', () => { if (!m.hidden) zatvori(); });
    const o = m.querySelector('#ak-odjava');
    o.onclick = () => { if (!o.dataset.c) { o.dataset.c = 1; o.classList.add('potvrdi'); o.textContent = 'Sigurno se odjaviti iz aplikacije?'; return; } sb.auth.signOut(); };
    m.querySelector('#ak-osv').onclick = async () => { try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); } catch (e) { } location.reload(); };
    const k = m.querySelector('#ak-kor'); if (k) k.onclick = () => { zatvori(); postavke(); };
  }
  function zadnje(t) {
    if (!t) return 'još nije otvarao aplikaciju';
    const d = new Date(t), min = Math.round((Date.now() - d) / 60000);
    if (min < 3) return '🟢 sada u aplikaciji';
    if (min < 60) return 'aktivan prije ' + min + ' min';
    const dan = d.toLocaleDateString('hr-HR', { day: 'numeric', month: 'numeric' }), sat = d.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' });
    return 'zadnje aktivan ' + (new Date().toDateString() === d.toDateString() ? 'danas' : dan) + ' u ' + sat;
  }
  async function postavke() {
    const m = document.createElement('div'); m.className = 'ak-modal';
    m.innerHTML = '<div class="in"><h3>Korisnici</h3><div id="ak-kl">Učitavam…</div><h3 style="margin-top:22px">Obavijesti</h3><p class="mut">Podsjetnik za odjavu stiže u 20:00 svakome tko se taj dan nije odjavio.</p><button id="ak-test">Pošalji meni probnu obavijest</button> <span id="ak-ts" class="mut"></span><h3 style="margin-top:22px">Uvoz iz stare aplikacije</h3><p class="mut">Odaberi datoteku <b>AK_izvoz_….json</b> koju si spremio iz stare aplikacije (gumb „Izvezi sve” na kartici Zalihe).</p><input type="file" id="ak-uf" accept=".json,application/json"><p id="ak-us"></p><div class="row" style="margin-top:16px"><button id="ak-zat" class="pri">Zatvori</button></div></div>';
    document.body.appendChild(m);
    m.querySelector('#ak-zat').onclick = () => m.remove();
    m.querySelector('#ak-test').onclick = async () => { const t = m.querySelector('#ak-ts'); t.textContent = 'Šaljem…'; try { if (Notification.permission !== 'granted') { const p = await Notification.requestPermission(); if (p !== 'granted') { t.textContent = 'Obavijesti nisu dopuštene na ovom uređaju.'; return; } } const r = await window.akProbnaObavijest(); t.textContent = r && r.poslano ? 'Poslano – trebala bi stići za par sekundi.' : 'Nije poslano (nema pretplate).'; } catch (e) { t.textContent = 'Greška: ' + (e.message || e); } };
    m.onclick = e => { if (e.target === m) m.remove(); };
    const lista = async () => {
      const { data } = await sb.from('profili').select('*').order('created_at');
      const el = m.querySelector('#ak-kl');
      el.innerHTML = (data || []).map(p => `<div class="r"><div><b>${esc(p.ime)}</b><br><span class="mut">${p.uloga === 'vlasnik' ? 'vlasnik' : p.uloga === 'satnica' ? 'samo satnica' : 'radnik'} · ${p.aktivan ? 'odobren' : 'čeka odobrenje'}</span><br><span class="mut">${zadnje(p.zadnje_aktivan)}</span></div>${p.uloga === 'vlasnik' ? '' : `<span style="display:flex;gap:6px;flex-wrap:wrap"><select data-u="${esc(p.id)}" aria-label="Uloga"><option value="radnik" ${p.uloga === 'radnik' ? 'selected' : ''}>Radnik</option><option value="satnica" ${p.uloga === 'satnica' ? 'selected' : ''}>Samo satnica</option></select><button data-id="${esc(p.id)}" data-a="${p.aktivan ? 0 : 1}">${p.aktivan ? 'Zabrani pristup' : 'Odobri'}</button></span>`}</div>`).join('') + '<p class="mut" style="margin-top:10px">Novog radnika dodaješ u Supabaseu: Authentication → Users → Add user (e-mail <b>ime@' + CFG.domena + '</b>, lozinka po želji, uključi Auto Confirm). Zatim ga ovdje odobri.</p>';
      el.querySelectorAll('select[data-u]').forEach(x => x.onchange = async () => { await sb.from('profili').update({ uloga: x.value }).eq('id', x.dataset.u); lista(); });
      el.querySelectorAll('button[data-id]').forEach(b => b.onclick = async () => { b.disabled = true; await sb.from('profili').update({ aktivan: b.dataset.a === '1' }).eq('id', b.dataset.id); lista(); });
    };
    lista();
    m.querySelector('#ak-uf').onchange = async e => {
      const f = e.target.files[0]; if (!f) return; const st = m.querySelector('#ak-us');
      try { await uvoz(JSON.parse(await f.text()), t => st.textContent = t); } catch (er) { console.error(er); st.textContent = 'Uvoz nije uspio: ' + (er.message || er); }
    };
  }

  /* ---------------- obavijesti (web push) ---------------- */
  const b64u = t => { const p = '='.repeat((4 - t.length % 4) % 4); const r = atob((t + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const pushPodrzan = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  async function pretplati() {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) });
    const j = sub.toJSON();
    await sb.from('push_pretplate').upsert({ endpoint: j.endpoint, sub: j, korisnik: sesija.user.id });
  }
  function obavijestiStart() {
    if (!pushPodrzan()) return;
    if (Notification.permission === 'granted') { pretplati().catch(() => { }); return; }
    if (Notification.permission === 'denied') return;
    try { if (localStorage.getItem('ak_obav_ne') === '1') return; } catch (e) { }
    const iosBezIkone = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
    if (iosBezIkone) return; // na iPhoneu obavijesti rade tek kad je aplikacija dodana na početni zaslon
    const d = document.createElement('div');
    d.id = 'ak-obav';
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:96px;z-index:30;background:#14161a;color:#fff;border-radius:12px;padding:14px;box-shadow:0 10px 30px #0006;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font:15px/1.4 Barlow,system-ui,sans-serif';
    d.innerHTML = '<span style="flex:1 1 200px">🔔 Uključi obavijesti da te aplikacija podsjeti na odjavu i nove poslove.</span><button id="ak-obav-da" style="min-height:44px;padding:0 16px;border:0;border-radius:8px;background:#e8541e;color:#fff;font-weight:600">Uključi</button><button id="ak-obav-ne" style="min-height:44px;padding:0 12px;border:0;border-radius:8px;background:#333;color:#fff">Ne sad</button>';
    document.body.appendChild(d);
    d.querySelector('#ak-obav-ne').onclick = () => { try { localStorage.setItem('ak_obav_ne', '1'); } catch (e) { } d.remove(); };
    d.querySelector('#ak-obav-da').onclick = async () => {
      try { const p = await Notification.requestPermission(); if (p === 'granted') { await pretplati(); d.remove(); } else d.remove(); }
      catch (e) { d.querySelector('span').textContent = 'Obavijesti nisu uspjele: ' + (e.message || e); }
    };
  }
  window.akProbnaObavijest = async () => { await pretplati(); const { data, error } = await sb.functions.invoke('podsjetnik', { body: { test: true } }); if (error) throw error; return data; };

  /* ---------------- uvoz ---------------- */
  async function uvoz(j, st) {
    if (!j || !j.kolekcije) throw new Error('To nije datoteka izvoza.');
    const moj = sesija.user.id;
    const zamijeni = s => { let t = JSON.stringify(s); for (const k of Object.keys(STARI)) if (STARI[k] === 'Antonio') t = t.split(k).join(moj); return JSON.parse(t); };
    const blobs = j.blobs || {}; const bk = Object.keys(blobs); let n = 0;
    for (const id of bk) {
      st(`Prenosim slike ${++n}/${bk.length}…`);
      const bin = Uint8Array.from(atob(blobs[id].b64), c => c.charCodeAt(0));
      const { error } = await sb.storage.from('datoteke').upload('d/' + id, new Blob([bin], { type: blobs[id].type || 'image/jpeg' }), { upsert: true, contentType: blobs[id].type || 'image/jpeg' });
      if (error) console.warn('slika', id, error.message);
    }
    const redovi = [];
    for (const [kol, docs] of Object.entries(j.kolekcije)) if (kol !== 'vezanja') for (const d of docs) {
      let data = zamijeni(d.data || {});
      if (kol === 'radnici') data.uid = ''; // radnici se ponovno vežu u novoj aplikaciji
      redovi.push({ kol, id: String(d.id), data });
    }
    for (let i = 0; i < redovi.length; i += 200) {
      st(`Upisujem zapise ${Math.min(i + 200, redovi.length)}/${redovi.length}…`);
      const { error } = await sb.from('dokumenti').upsert(redovi.slice(i, i + 200));
      if (error) throw error;
    }
    st(`Gotovo: ${redovi.length} zapisa i ${bk.length} slika. Osvježi stranicu.`);
  }
})();
