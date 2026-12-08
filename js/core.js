/* core.js — mesin frontend turbo2: API client, Data (SWR + batcher + dedupe + epoch + prefetch), Router, UI helper. Tanpa CDN. */
(function (W) {
  'use strict';
  const D = document;
  const $ = (s, r) => (r || D).querySelector(s);
  const $$ = (s, r) => Array.from((r || D).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (n, c) => '<svg class="i ' + (c || '') + '"><use href="#i-' + n + '"/></svg>';
  const fmt = (n) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(Number(n) || 0);
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const fd = (s) => (s && s.length >= 10 ? s.slice(8, 10) + ' ' + BLN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4) : s || '');
  const fdt = (s) => (s && s.length >= 16 ? fd(s) + ', ' + s.slice(11, 16) : fd(s));
  const LS = (st) => ({ get(k) { try { return JSON.parse(st.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { st.setItem(k, JSON.stringify(v)); } catch (e) { } }, del(k) { try { st.removeItem(k); } catch (e) { } } });
  const L = LS(W.localStorage), S = LS(W.sessionStorage);
  const debounce = (fn, ms) => { let t; return function () { const a = arguments, c = this; clearTimeout(t); t = setTimeout(() => fn.apply(c, a), ms); }; };

  /** Bersihkan payload: urut kunci, buang kosong → kunci cache stabil (klien & server). */
  function clean(p) {
    if (Array.isArray(p)) return p.map(clean);
    if (p && typeof p === 'object') { const o = {}; Object.keys(p).sort().forEach((k) => { const v = p[k]; if (v === '' || v == null || (Array.isArray(v) && !v.length && k !== 'items')) return; o[k] = clean(v); }); return o; }
    return p;
  }
  const keyOf = (a, p) => a + '|' + JSON.stringify(clean(p || {}));

  class ApiError extends Error { constructor(code, msg, fields) { super(msg); this.code = code; this.fields = fields || null; } }
  const toErr = (r) => new ApiError((r && r.error && r.error.code) || 'NETWORK', (r && r.error && r.error.message) || 'Koneksi bermasalah. Periksa jaringan lalu coba lagi.', r && r.error && r.error.fields);

  /* ===================== Sesi ===================== */
  const Sess = {
    token: L.get('hs:tok') || '', me: L.get('hs:me') || null, boot: L.get('hs:boot') || null,
    set(token, me) { this.token = token; this.me = me; L.set('hs:tok', token); L.set('hs:me', me); },
    setBoot(b) { this.boot = b; L.set('hs:boot', b); },
    clear() { this.token = ''; this.me = null; this.boot = null; L.del('hs:tok'); L.del('hs:me'); L.del('hs:boot'); L.del('hs:hdr'); Data.reset(true); },
    onExpire: null
  };

  /* ===================== API ===================== */
  const API = {
    stat: { calls: 0 },
    url() { return (W.CONFIG && W.CONFIG.GAS_API_URL) || ''; },
    async post(body, timeout) {
      const url = this.url(); if (!url) throw new ApiError('CONFIG', 'GAS_API_URL belum diisi di js/config.js.');
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout || 45000);
      this.stat.calls++;
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ac.signal, redirect: 'follow' });
        return await r.json();
      } catch (e) { throw new ApiError('NETWORK', e.name === 'AbortError' ? 'Server terlalu lama menjawab. Coba lagi.' : 'Koneksi bermasalah. Periksa jaringan lalu coba lagi.'); }
      finally { clearTimeout(t); }
    },
    /** Panggilan dasar → envelope. Ulang otomatis: baca (jaringan) & SERVER_BUSY (aman: belum ada yang tertulis). */
    async call(action, payload, opt) {
      opt = opt || {}; const isRead = opt.read !== false; let lastErr, n = 0;
      for (;;) {
        try {
          const res = await this.post({ action, token: Sess.token, payload: payload || {} });
          if (res && res.tokenBaru) { Sess.token = res.tokenBaru; L.set('hs:tok', res.tokenBaru); }
          if (res && res.nq) Notif.jadwal();
          const bad = !res.ok ? res : Array.isArray(res.data) && action === 'batch' ? res.data.find((x) => x && !x.ok && x.error && x.error.code === 'AUTH_REQUIRED') : null;
          if (bad && bad.error && bad.error.code === 'AUTH_REQUIRED' && action !== 'auth.login') { if (Sess.onExpire) Sess.onExpire(); throw toErr(bad); }
          if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && n < 3) { n++; await new Promise((r) => setTimeout(r, 500 * n)); continue; }
          return res;
        } catch (e) {
          lastErr = e;
          if (e instanceof ApiError && e.code === 'NETWORK' && isRead && n < 2) { n++; await new Promise((r) => setTimeout(r, 600 * n)); continue; }
          throw e;
        }
      }
    },
    /** Tulis (+ baca sesudahnya dalam 1 panggilan). Mengosongkan cache lalu mengisi dari `sesudah`. */
    async send(action, payload, after) {
      after = (after || []).concat([['auth.boot', {}]]);
      const p = Object.assign({}, payload || {}, { _sesudah: after.map((c) => [c[0], clean(c[1] || {})]) });
      const res = await this.call(action, p, { read: false });
      if (!res.ok) throw toErr(res);
      Data.bump();
      (res.sesudah || []).forEach((r, i) => { if (r && r.ok) Data.put(keyOf(after[i][0], after[i][1]), r.data); });
      const b = (res.sesudah || [])[after.length - 1]; if (b && b.ok) App.onBoot(b.data);
      return res.data;
    }
  };

  /* ===================== Notifikasi (kuras antrean diam-diam) ===================== */
  const Notif = { t: null, jadwal() { clearTimeout(this.t); this.t = setTimeout(() => { if (Sess.token) API.call('notif.kuras', {}, { read: false }).catch(() => { }); }, 700); } };

  /* ===================== Data: SWR + batcher + dedupe ===================== */
  const Data = {
    c: new Map(), infl: new Map(), q: [], timer: null, epoch: 0, TTL: 30000, saveT: null,
    peek(a, p) { return this.c.get(keyOf(a, p)) || null; },
    isFresh(e) { return !!e && Date.now() - e.t < this.TTL; },
    put(k, d) { this.c.set(k, { d, t: Date.now() }); this.simpan(); },
    bump() { this.epoch++; this.c.clear(); this.simpan(); },
    reset(hapusStorage) { this.epoch++; this.c.clear(); this.infl.clear(); if (hapusStorage) { try { Object.keys(W.sessionStorage).filter((k) => k.indexOf('hs:c:') === 0).forEach((k) => W.sessionStorage.removeItem(k)); } catch (e) { } } },
    hydrate() {
      if (!Sess.me) return; const raw = S.get('hs:c:' + Sess.me.email); if (!raw) return;
      Object.keys(raw).forEach((k) => { this.c.set(k, raw[k]); });
    },
    simpan() {
      if (!Sess.me) return; clearTimeout(this.saveT);
      this.saveT = setTimeout(() => {
        const o = {}; let n = 0; const ks = Array.from(this.c.keys()).slice(-60);
        ks.forEach((k) => { const e = this.c.get(k), s = JSON.stringify(e); if (s.length < 300000 && n + s.length < 2000000) { o[k] = e; n += s.length; } });
        S.set('hs:c:' + Sess.me.email, o);
      }, 400);
    },
    get(a, p, force) { const k = keyOf(a, p), e = this.c.get(k); if (e && !force && this.isFresh(e)) return Promise.resolve(e.d); return this.fetch(a, p); },
    fetch(a, p) {
      const k = keyOf(a, p); if (this.infl.has(k)) return this.infl.get(k);
      const pr = new Promise((res, rej) => { this.q.push({ a, p: clean(p || {}), k, res, rej }); if (!this.timer) this.timer = setTimeout(() => this.flush(), 3); });
      this.infl.set(k, pr); const done = () => this.infl.delete(k); pr.then(done, done); return pr;
    },
    async flush() {
      this.timer = null; const items = this.q.splice(0); if (!items.length) return; const ep = this.epoch;
      for (let i = 0; i < items.length; i += 10) {
        const grp = items.slice(i, i + 10);
        try {
          let rs;
          if (grp.length === 1) rs = [await API.call(grp[0].a, grp[0].p)];
          else { const r = await API.call('batch', { calls: grp.map((g) => ({ action: g.a, payload: g.p })) }); if (!r.ok) throw toErr(r); rs = r.data; }
          grp.forEach((g, j) => { const r = rs[j]; if (r && r.ok) { if (ep === this.epoch) this.put(g.k, r.data); g.res(r.data); } else g.rej(toErr(r)); });
        } catch (e) { grp.forEach((g) => g.rej(e)); }
      }
    },
    /** Ambil lebih dulu (diam-diam): daftar spec [[aksi,payload]]. */
    prefetch(specs) { specs.forEach((s) => { const e = this.peek(s[0], s[1]); if (!this.isFresh(e)) this.get(s[0], s[1]).catch(() => { }); }); }
  };

  /* ===================== UI helper ===================== */
  const UI = {
    toast(msg, type) {
      const el = D.createElement('div'); el.className = 'toast ' + (type || ''); el.textContent = msg; $('#toasts').appendChild(el);
      setTimeout(() => { el.style.opacity = 0; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, type === 'bad' ? 6000 : 3200);
    },
    modal(o) {
      const ovl = D.createElement('div'); ovl.className = 'ovl';
      ovl.innerHTML = '<div class="modal ' + (o.wide ? 'wide' : '') + '" role="dialog" aria-modal="true"><div class="mh">' + (o.title || '') + '<button class="x" type="button" aria-label="Tutup">' + ic('x') + '</button></div><div class="mb2">' + (o.body || '') + '</div><div class="mf"></div></div>';
      $('#modal').appendChild(ovl);
      const close = () => { ovl.remove(); if (o.onClose) o.onClose(); };
      ovl.addEventListener('mousedown', (e) => { if (e.target === ovl) close(); });
      $('.x', ovl).onclick = close;
      const foot = $('.mf', ovl);
      (o.buttons || []).forEach((b) => {
        const el = D.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.innerHTML = b.label;
        el.onclick = async () => {
          if (!b.fn) return close();
          el.classList.add('load'); UI.clearErr(ovl);
          try { await b.fn(ovl, close); } catch (e) { UI.showErr(ovl, e); } finally { el.classList.remove('load'); }
        };
        foot.appendChild(el);
      });
      if (!(o.buttons || []).length) foot.remove();
      if (o.onMount) o.onMount(ovl, close);
      const f = $('input,select,textarea', ovl); if (f && !o.noFocus && W.innerWidth > 700) f.focus();
      return { el: ovl, close };
    },
    drawer(o) {
      const ovl = D.createElement('div'); ovl.className = 'ovl'; ovl.style.justifyContent = 'flex-end'; ovl.style.padding = '0';
      ovl.innerHTML = '<div class="drawer" role="dialog"><div class="modal" style="width:100%;height:100%;border-radius:0;max-height:none"><div class="mh">' + (o.title || '') + '<button class="x" type="button" aria-label="Tutup">' + ic('x') + '</button></div><div class="mb2">' + (o.body || '') + '</div><div class="mf"></div></div></div>';
      const dr = $('.drawer', ovl); dr.style.animation = 'din .16s ease-out'; dr.style.position = 'relative'; dr.style.boxShadow = 'none';
      $('#modal').appendChild(ovl);
      const close = () => { ovl.remove(); if (o.onClose) o.onClose(); };
      ovl.addEventListener('mousedown', (e) => { if (e.target === ovl) close(); }); $('.x', ovl).onclick = close;
      const foot = $('.mf', ovl);
      (o.buttons || []).forEach((b) => { const el = D.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.innerHTML = b.label; el.onclick = async () => { if (!b.fn) return close(); el.classList.add('load'); UI.clearErr(ovl); try { await b.fn(ovl, close); } catch (e) { UI.showErr(ovl, e); } finally { el.classList.remove('load'); } }; foot.appendChild(el); });
      if (!(o.buttons || []).length) foot.remove();
      if (o.onMount) o.onMount(ovl, close);
      return { el: ovl, close };
    },
    confirm(msg, okLabel, cls) { return new Promise((res) => { let done = false; const m = UI.modal({ title: ic('alert') + ' Konfirmasi', body: '<p>' + esc(msg) + '</p>', noFocus: true, onClose: () => { if (!done) res(false); }, buttons: [{ label: 'Batal', cls: 'sec', fn: null }, { label: okLabel || 'Ya, lanjutkan', cls: cls || '', fn: (o, close) => { done = true; res(true); close(); } }] }); }); },
    clearErr(root) { $$('.inp.bad', root).forEach((e) => e.classList.remove('bad')); $$('.fld .err', root).forEach((e) => e.remove()); const a = $('.alert.js', root); if (a) a.remove(); },
    showErr(root, e) {
      const msg = e && e.message ? e.message : 'Terjadi kesalahan.'; let tampil = false;
      if (e && e.fields) Object.keys(e.fields).forEach((k) => { const inp = $('[name="' + k + '"]', root); if (inp) { inp.classList.add('bad'); const f = inp.closest('.fld'); if (f) { const s = D.createElement('div'); s.className = 'err'; s.textContent = e.fields[k]; f.appendChild(s); } tampil = true; } });
      const box = $('.mb2', root) || root; const a = D.createElement('div'); a.className = 'alert js'; a.textContent = msg; box.insertBefore(a, box.firstChild); if (!tampil) { /* pesan umum sudah ditampilkan */ }
    },
    /** Jalankan aksi pada tombol: loading + toast galat. */
    async run(btn, fn, okMsg) {
      if (btn) btn.classList.add('load');
      try { const r = await fn(); if (okMsg) UI.toast(okMsg); return r; } catch (e) { UI.toast(e.message || 'Gagal.', 'bad'); return undefined; } finally { if (btn) btn.classList.remove('load'); }
    },
    form(root) { const o = {}; $$('[name]', root).forEach((e) => { if (e.type === 'checkbox') o[e.name] = e.checked; else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else o[e.name] = e.value; }); return o; },
    badge(txt, t) { return '<span class="badge ' + (t || '') + '">' + esc(txt) + '</span>'; },
    sk(h, w) { return '<div class="sk" style="height:' + h + 'px;' + (w ? 'width:' + w + ';' : '') + '"></div>'; },
    tipeBadge: {
      order: { DIAJUKAN: 'info', DIPROSES: 'warn', DIKIRIM: 'pur', DITERIMA: 'ok', DITOLAK: 'bad', DIBATALKAN: '' },
      sj: { Terbit: 'info', Ditandatangani: 'ok', Batal: 'bad' },
      apr: { MENUNGGU: 'warn', DISETUJUI: 'ok', DITOLAK: 'bad', DITUTUP: '' },
      mut: { MASUK: 'ok', KELUAR: 'warn', MUTASI: 'info', RETUR: 'pur', TERIMA: 'ok' }
    }
  };
  D.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const o = $$('#modal .ovl'); if (o.length) o[o.length - 1].remove(); } });

  /* ===================== Router ===================== */
  const Pages = {};
  const Router = {
    seq: 0, cur: '', states: {}, lastJson: '', ctx: null,
    parse() { const h = (location.hash || '').replace(/^#\/?/, ''), i = h.indexOf('?'); return { id: (i < 0 ? h : h.slice(0, i)) || 'dashboard', q: new URLSearchParams(i < 0 ? '' : h.slice(i + 1)) }; },
    allowed(id) { const m = (Sess.boot && Sess.boot.menu) || []; return !!Pages[id] && m.some((x) => x.id === id); },
    stateOf(id) { return this.states[id] || (this.states[id] = Pages[id].init ? Pages[id].init() : {}); },
    specsOf(id) { const pg = Pages[id]; return pg && pg.q ? pg.q(this.stateOf(id), { me: Sess.me, boot: Sess.boot, q: new URLSearchParams('') }) : []; },
    go(id) { if (location.hash === '#/' + id) this.render(); else location.hash = '#/' + id; },
    async render(opt) {
      opt = opt || {}; const seq = ++this.seq, p = this.parse();
      let id = p.id; if (!this.allowed(id)) { id = 'dashboard'; if (location.hash !== '#/dashboard') history.replaceState(null, '', '#/dashboard'); }
      const pg = Pages[id], st = this.stateOf(id), ctx = { me: Sess.me, boot: Sess.boot, q: p.q, id }; this.ctx = ctx;
      const changed = this.cur !== id; this.cur = id; App.markNav(id); D.title = (pg.title || id) + ' · HarStock PLTD';
      const view = $('#view'); const specs = pg.q ? pg.q(st, ctx) : [];
      const cached = specs.map((s) => Data.peek(s[0], s[1])), instant = cached.every(Boolean);
      let skT = null;
      if (!instant) { if (opt.keep && !changed) view.classList.add('busy'); else skT = setTimeout(() => { if (seq === this.seq) view.innerHTML = pg.skeleton ? pg.skeleton() : Router.defSkel(); }, 90); }
      const paint = (data, silent) => {
        if (seq !== this.seq) return; const js = JSON.stringify(data); if (silent && js === this.lastJson) return;
        const ae = D.activeElement; if (silent && ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && view.contains(ae)) return;
        this.lastJson = js; const sc = W.scrollY, fid = ae && ae.id && view.contains(ae) ? ae.id : '', cs = fid && ae.selectionStart != null ? ae.selectionStart : null;
        view.innerHTML = pg.view(st, data, ctx); view.dataset.page = id; view.classList.remove('busy'); if (pg.mount) pg.mount(st, view, data, ctx);
        if (fid) { const ne = D.getElementById(fid); if (ne) { ne.focus(); if (cs != null && ne.setSelectionRange) { try { ne.setSelectionRange(cs, cs); } catch (e) { } } } }
        if (silent || opt.keep) W.scrollTo(0, sc); else W.scrollTo(0, 0);
        App.afterPaint(id, data);
      };
      try {
        let data;
        if (instant) {
          data = cached.map((e) => e.d);
          if (cached.some((e) => !Data.isFresh(e))) Promise.all(specs.map((s) => Data.fetch(s[0], s[1]))).then((arr) => paint(arr, true)).catch(() => { });
        } else data = await Promise.all(specs.map((s) => Data.get(s[0], s[1])));
        clearTimeout(skT); paint(data, false);
      } catch (e) {
        clearTimeout(skT); if (seq !== this.seq) return; view.classList.remove('busy');
        view.innerHTML = '<div class="panel"><div class="ph">' + ic('alert') + ' Tidak dapat memuat</div><div class="pb center"><p class="mb">' + esc(e.message) + '</p><button class="btn" data-act="__retry">' + ic('refresh') + ' Coba lagi</button></div></div>';
      }
    },
    defSkel() { return '<div class="kpis">' + '<div class="sk" style="height:112px"></div>'.repeat(6) + '</div><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">' + '<div class="sk" style="height:250px"></div>'.repeat(3) + '</div>'; },
    refresh(keep) { this.render({ keep: keep !== false }); }
  };

  /* delegasi event global */
  D.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act;
    if (a === '__retry') return Router.render();
    const pg = Pages[Router.cur], fn = (pg && pg.acts && pg.acts[a]) || (App.acts && App.acts[a]);
    if (fn) { e.preventDefault(); fn(el, e, Router.stateOf(Router.cur)); }
  });
  const onIn = (attr, ev, ms) => D.addEventListener(ev, (e) => {
    const el = e.target.closest('[' + attr + ']'); if (!el) return; const a = el.getAttribute(attr), pg = Pages[Router.cur];
    const fn = (pg && pg.acts && pg.acts[a]) || (App.acts && App.acts[a]); if (!fn) return;
    if (ms) { clearTimeout(el._t); el._t = setTimeout(() => fn(el, e, Router.stateOf(Router.cur)), ms); } else fn(el, e, Router.stateOf(Router.cur));
  });
  onIn('data-in', 'input', 160); onIn('data-ch', 'change', 0);
  W.addEventListener('hashchange', () => { if (Sess.token) Router.render(); });

  const App = { acts: {}, onBoot() { }, markNav() { }, afterPaint() { } };
  W.HS = { $, $$, esc, ic, fmt, fd, fdt, L, S, debounce, clean, keyOf, ApiError, Sess, API, Data, UI, Pages, Router, App, Notif, BLN };
})(window);
