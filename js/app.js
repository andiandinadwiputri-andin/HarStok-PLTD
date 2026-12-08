/* app.js — cangkang aplikasi: login, header/nav/footer, boot instan (F5 tanpa menunggu), prefetch, PWA. */
(function (W) {
  'use strict';
  const { $, $$, esc, ic, fmt, L, Sess, API, Data, UI, Router, Pages, App, keyOf } = W.HS;
  const SHORT = { mutasi: 'Masuk/Keluar', notifikasi: 'Notifikasi & CRM', 'order-baru': 'Order Baru', 'surat-jalan': 'Surat Jalan' };
  const PRIO = { TEKNISI: ['dashboard', 'stok', 'order-baru', 'order'], ADMIN: ['dashboard', 'stok', 'order', 'surat-jalan'], MANAGER: ['dashboard', 'approval', 'order', 'laporan'], TAMU: ['dashboard', 'stok', 'laporan', 'order'] };
  const TAG = 'DATA AKURAT · STOK TERJAGA · MESIN ANDAL';
  let installEv = null;

  const lbl = (m) => SHORT[m.id] || m.label;
  const badgeFor = (id, b) => { const x = b || {}; if (id === 'approval' && x.approval > 0 && Sess.me.role !== 'TEKNISI') return '<span class="bdg" data-b="approval">' + x.approval + '</span>'; if (id === 'order' && x.tindak > 0) return '<span class="bdg o" data-b="order">' + x.tindak + '</span>'; if (id === 'stok' && x.kritis > 0) return '<span class="bdg" data-b="stok">' + x.kritis + '</span>'; return ''; };

  /* ---------- login ---------- */
  function login(pesan) {
    Sess.clear(); $('#app').innerHTML = '<div class="login"><div class="lcard"><div class="lt"><img src="./assets/pln-services.png" alt="PLN Services"><h1>HarStock PLTD</h1><p>Inventori &amp; distribusi sparepart fast-moving Har — Gudang UL Kit</p></div>' +
      '<form id="lf" autocomplete="on">' + (pesan ? '<div class="alert info">' + esc(pesan) + '</div>' : '') + '<div class="fld"><label for="lu">Username atau email</label><input class="inp" id="lu" name="username" autocomplete="username" autocapitalize="none" required></div><div class="fld"><label for="lp">Kata sandi</label><input class="inp" id="lp" name="sandi" type="password" autocomplete="current-password" required></div><div id="lerr"></div><button class="btn" id="lb" type="submit" style="min-height:42px">' + ic('key') + ' Masuk</button><div id="gbtn" style="display:grid;justify-items:center"></div><div class="atau"><span>ATAU</span></div><button class="btn sec" id="lt" type="button" style="min-height:42px">' + ic('user') + ' Masuk sebagai tamu (hanya lihat)</button>' + (API.url() ? '' : '<div class="alert warn">Alamat backend belum diisi: edit <b>js/config.js</b> (GAS_API_URL).</div>') + '</form><div class="lf">' + TAG + '</div></div></div>';
    $('#lf').onsubmit = async (e) => {
      e.preventDefault(); const b = $('#lb'), f = UI.form($('#lf')); b.classList.add('load'); $('#lerr').innerHTML = '';
      try { await masuk('auth.login', { username: f.username.trim(), sandi: f.sandi }); } catch (x) { $('#lerr').innerHTML = '<div class="alert">' + esc(x.message) + '</div>'; } finally { b.classList.remove('load'); }
    };
    $('#lt').onclick = async () => { const b = $('#lt'); b.classList.add('load'); $('#lerr').innerHTML = ''; try { await masuk('auth.tamu', {}); } catch (x) { $('#lerr').innerHTML = '<div class="alert">' + esc(x.message) + '</div>'; } finally { b.classList.remove('load'); } };
    if (API.url() && W.CONFIG.GOOGLE_LOGIN) API.call('auth.config', {}).then((r) => { if (r.ok && r.data.googleClientId) googleBtn(r.data.googleClientId); }).catch(() => { });
  }
  /** Login + boot + meta + dashboard dalam SATU panggilan (_sesudah). */
  async function masuk(action, payload) {
    const after = [['auth.boot', {}], ['meta.get', {}], ['dash.data', { periode: '1tahun' }]];
    const res = await API.call(action, Object.assign({}, payload, { _sesudah: after }), { read: false });
    if (!res.ok) throw new W.HS.ApiError(res.error.code, res.error.message);
    Sess.set(res.data.token, res.data.me); Data.reset(); Data.hydrate();
    (res.sesudah || []).forEach((r, i) => { if (r && r.ok) Data.put(keyOf(after[i][0], after[i][1]), r.data); });
    const b = (res.sesudah || [])[0]; if (!b || !b.ok) throw new W.HS.ApiError('SERVER', 'Gagal memuat data awal.');
    Sess.setBoot(b.data); location.hash = '#/dashboard'; shell(); Router.render(); idle();
  }
  function googleBtn(cid) {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => { try { W.google.accounts.id.initialize({ client_id: cid, callback: (r) => masuk('auth.google', { idToken: r.credential }).catch((x) => { $('#lerr').innerHTML = '<div class="alert">' + esc(x.message) + '</div>'; }) }); W.google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'large', text: 'signin_with', width: 300 }); } catch (e) { } };
    document.head.appendChild(s);
  }

  /* ---------- cangkang ---------- */
  function shell() {
    const me = Sess.me, bt = Sess.boot, hd = L.get('hs:hdr') || {};
    $('#app').innerHTML = '<header class="hdr"><div class="hdr-in"><a class="brand" href="#/dashboard"><span class="lg">' + ic('logo') + '</span><div><h1 id="hTitle">HarStock PLTD – Dashboard</h1><div class="sub">Stok <b>|</b> Distribusi <b>|</b> Pemakaian</div></div></a><div class="hdr-r">' +
      '<div class="hblk opt">' + ic('calendar') + '<div><small>Periode Laporan</small><b id="hPer">' + esc(hd.per || '—') + '</b></div></div><div class="hblk opt">' + ic('target') + '<div><small>Total Item Terdaftar</small><b id="hTot">' + esc(hd.tot == null ? '—' : hd.tot) + '</b></div></div>' +
      '<img class="plnlogo" src="./assets/pln-services.png" alt="PLN Services"><div class="userchip"><span class="tx"><b>' + esc(me.nama) + '</b><small>' + esc(me.role_label) + (me.lokasi ? ' · ' + esc(me.lokasi) : '') + '</small></span><button class="iconbtn" id="btnInstall" title="Pasang aplikasi" style="display:none">' + ic('download') + '</button><button class="iconbtn" data-act="logout" title="Keluar" aria-label="Keluar">' + ic('logout') + '</button></div></div></div>' +
      '<nav class="nav" aria-label="Menu utama"><div class="nav-in" id="nav"></div></nav></header><main id="view"></main><footer class="foot">' + ic('logo') + '<span id="fTag">' + esc((bt.setting && bt.setting.tagline) || TAG) + '</span></footer><nav class="bnav" id="bnav" aria-label="Menu"></nav>';
    navs(); if (installEv) $('#btnInstall').style.display = '';
    const bi = $('#btnInstall'); if (bi) bi.onclick = async () => { if (!installEv) return; installEv.prompt(); await installEv.userChoice; installEv = null; bi.style.display = 'none'; };
    const nv = $('#nav'); ['mouseover', 'touchstart', 'focusin'].forEach((ev) => nv.addEventListener(ev, (e) => { const a = e.target.closest('a[data-id]'); if (a && Pages[a.dataset.id]) Data.prefetch(Router.specsOf(a.dataset.id)); }, { passive: true }));
  }
  function navs() {
    const m = Sess.boot.menu, b = Sess.boot.badge;
    $('#nav').innerHTML = m.map((x) => '<a href="#/' + x.id + '" data-id="' + x.id + '">' + ic(x.ikon) + '<span>' + esc(lbl(x)) + '</span>' + badgeFor(x.id, b) + '</a>').join('');
    const pr = (PRIO[Sess.me.role] || PRIO.MANAGER).filter((id) => m.some((x) => x.id === id)), byId = {}; m.forEach((x) => { byId[x.id] = x; });
    $('#bnav').innerHTML = pr.map((id) => '<a href="#/' + id + '" data-id="' + id + '">' + ic(byId[id].ikon) + '<span>' + esc(lbl(byId[id]).split(' ')[0]) + '</span>' + badgeFor(id, b) + '</a>').join('') + '<button data-act="more">' + ic('menu') + '<span>Menu</span></button>';
    markNav(Router.cur);
  }
  function markNav(id) {
    $$('#nav a, #bnav a').forEach((a) => a.classList.toggle('on', a.dataset.id === id));
    const m = ((Sess.boot && Sess.boot.menu) || []).find((x) => x.id === id), t = $('#hTitle'); if (t && m) t.textContent = 'HarStock PLTD – ' + (SHORT[id] && id !== 'order-baru' && id !== 'surat-jalan' ? m.label : m.label);
    const a = $('#nav a.on'); if (a && a.scrollIntoView) { try { a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { } }
  }
  let lastMenu = '';
  function onBoot(b) {
    Sess.setBoot(b); const js = JSON.stringify(b.menu) + JSON.stringify(b.badge); if (js === lastMenu || !$('#nav')) return; lastMenu = js; navs();
    const ft = $('#fTag'); if (ft && b.setting && b.setting.tagline) ft.textContent = b.setting.tagline;
  }
  function afterPaint(id, d) { if (id === 'dashboard' && d[0] && d[0].kpi) { const per = d[0].periode.label, tot = d[0].kpi.total_item, a = $('#hPer'), t = $('#hTot'); if (a) a.textContent = per; if (t) t.textContent = tot; L.set('hs:hdr', { per, tot }); } }

  Object.assign(App, { onBoot, markNav, afterPaint });
  Object.assign(App.acts, {
    logout() { API.call('auth.keluar', {}, { read: false }).catch(() => { }); login(); location.hash = ''; },
    more() { const m = Sess.boot.menu; UI.modal({ title: ic('menu') + ' Semua Menu', noFocus: true, body: '<div class="grid" style="grid-template-columns:repeat(2,1fr)">' + m.map((x) => '<a class="btn sec" style="justify-content:flex-start;text-decoration:none" href="#/' + x.id + '" data-id="' + x.id + '" onclick="document.querySelector(\'#modal .ovl\').remove()">' + ic(x.ikon) + ' ' + esc(lbl(x)) + '</a>').join('') + '</div>' }); }
  });

  /* ---------- prefetch idle + segarkan saat tab aktif ---------- */
  function idle() {
    const wave = (skipSet, onlySet) => { if (!Sess.token) return; const sp = []; (Sess.boot.menu || []).forEach((m) => { if (m.id === Router.cur || !Pages[m.id]) return; const heavy = !!HEAVY[m.id]; if (heavy === onlySet) Router.specsOf(m.id).forEach((s) => sp.push(s)); }); Data.prefetch(sp); };
    const ric = W.requestIdleCallback || ((f) => setTimeout(f, 900));
    ric(() => wave(null, false), { timeout: 2500 });                 // gelombang 1: menu ringan (1 batch)
    setTimeout(() => wave(null, true), 3500);                        // gelombang 2: laporan, notifikasi, pengguna (1 batch)
  }
  const HEAVY = { laporan: 1, notifikasi: 1, pengguna: 1 };
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (Sess.token && Date.now() - hiddenAt > 45000) { Data.fetch('auth.boot', {}).then(onBoot).catch(() => { }); Router.render({ keep: true }); }
  });
  W.addEventListener('online', () => { if (Sess.token) Router.render({ keep: true }); });
  W.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; const b = $('#btnInstall'); if (b) b.style.display = ''; });

  /* ---------- start ---------- */
  Sess.onExpire = () => { if (!$('.login')) { login('Sesi berakhir. Silakan masuk kembali.'); } };
  function start() {
    if (Sess.token && Sess.me && Sess.boot) {
      Data.hydrate(); shell(); Router.render(); idle();
      Data.get('auth.boot', {}).then(onBoot).catch(() => { });          // segarkan lencana di latar (tidak menahan layar)
    } else login();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') && !/[?&]nosw/.test(location.search)) navigator.serviceWorker.register('./sw.js').catch(() => { });
  }
  start();
})(window);
