/* pages-dash.js — tabel generik, Dashboard (replika referensi Sales MIS), Cek Stok, Laporan. */
(function (W) {
  'use strict';
  const { $, $$, esc, ic, fmt, fd, fdt, Data, API, UI, Pages, Router, Sess, App, Charts, Export } = W.HS;
  const isTek = () => Sess.me && Sess.me.role === 'TEKNISI';
  const hari = (n) => { const d = new Date(Date.now() + (n || 0) * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* ---------- tabel generik (sortir + paginasi di klien → klik instan) ---------- */
  const Tbl = {
    html(name, cfg, st) {
      st.tb = st.tb || {}; const s = st.tb[name] = st.tb[name] || { k: cfg.sortK || null, dir: cfg.sortDir || 1, page: 0 };
      let rows = cfg.rows.slice();
      if (s.k) { const c = cfg.cols.find((x) => x.k === s.k), v = (r) => (c && c.v ? c.v(r) : r[s.k]); rows.sort((a, b) => { const x = v(a), y = v(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x == null ? '' : x).localeCompare(String(y == null ? '' : y), 'id')) * s.dir; }); }
      const ps = cfg.pageSize || 25, pages = Math.max(1, Math.ceil(rows.length / ps)); s.page = Math.min(s.page, pages - 1);
      const sl = rows.slice(s.page * ps, s.page * ps + ps);
      const head = cfg.cols.map((c) => '<th class="' + (c.n ? 'n ' : '') + (c.sort === false ? '' : 'sort') + '" ' + (c.sort === false ? '' : 'data-act="tsort" data-tb="' + name + '" data-k="' + c.k + '"') + '>' + esc(c.t) + (s.k === c.k ? (s.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('');
      const body = sl.map((r) => '<tr' + (cfg.rowAct ? ' class="click" data-act="' + cfg.rowAct + '" data-id="' + esc(r[cfg.idKey]) + '"' : '') + '>' + cfg.cols.map((c) => '<td class="' + (c.n ? 'n ' : '') + (c.cls || '') + '">' + (c.f ? c.f(r) : esc(r[c.k])) + '</td>').join('') + '</tr>').join('');
      return '<div class="tw"><table class="t"><thead><tr>' + head + '</tr></thead><tbody>' + (body || '<tr><td colspan="' + cfg.cols.length + '" class="empty">' + esc(cfg.empty || 'Tidak ada data.') + '</td></tr>') + '</tbody></table></div>' +
        '<div class="pager"><span>' + fmt(rows.length) + ' baris' + (pages > 1 ? ' · halaman ' + (s.page + 1) + '/' + pages : '') + '</span>' + (pages > 1 ? '<span><button class="btn sm sec" data-act="tpage" data-tb="' + name + '" data-d="-1" ' + (s.page ? '' : 'disabled') + '>‹ Sebelumnya</button> <button class="btn sm sec" data-act="tpage" data-tb="' + name + '" data-d="1" ' + (s.page < pages - 1 ? '' : 'disabled') + '>Berikutnya ›</button></span>' : '') + '</div>';
    }
  };
  Object.assign(App.acts, {
    tsort(el, e, st) { const s = (st.tb = st.tb || {})[el.dataset.tb] = (st.tb || {})[el.dataset.tb] || { k: null, dir: 1, page: 0 }; if (s.k === el.dataset.k) s.dir = -s.dir; else { s.k = el.dataset.k; s.dir = 1; } s.page = 0; Router.refresh(); },
    tpage(el, e, st) { const s = st.tb[el.dataset.tb]; s.page += +el.dataset.d; Router.refresh(); }
  });
  W.HS.Tbl = Tbl;

  /* ---------- filter bersama (Dashboard & Laporan) ---------- */
  const payload = (st) => { const p = { periode: st.periode }; if (st.periode === 'kustom') { if (st.dari && st.sampai) { p.dari = st.dari; p.sampai = st.sampai; } else p.periode = '1tahun'; } if (st.tipe) p.tipe = st.tipe; if (st.kategori) p.kategori = st.kategori; if (st.sites && !isTek()) p.sites = st.sites; return p; };
  const initFilter = () => ({ periode: '1tahun', tipe: '', kategori: '', sites: null, dari: hari(-29), sampai: hari(0), fopen: false, q: '' });
  function filterPanel(st, meta, o) {
    o = o || {}; const sites = meta.lokasi.filter((l) => l.jenis === 'Site PLTD');
    const seg = '<div class="seg">' + [['1bulan', '1 Bulan'], ['1tahun', '1 Tahun'], ['kustom', 'Kustom']].map((x) => '<button data-act="per" data-v="' + x[0] + '" class="' + (st.periode === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      (st.periode === 'kustom' ? '<div class="frow" style="grid-template-columns:1fr"><input class="inp" type="date" id="fDari" value="' + st.dari + '" data-ch="fdate"><input class="inp" type="date" id="fSampai" value="' + st.sampai + '" data-ch="fdate"></div>' : '');
    return '<aside class="panel filters ' + (st.fopen ? 'open' : '') + '"><div class="fh">' + ic('filter') + ' Filters</div>' +
      '<div class="fgroup"><div class="gt">' + ic('calendar') + ' Periode</div><div class="gb">' + seg + '</div></div>' +
      '<div class="fgroup"><div class="gt">' + ic('boxes') + ' Tipe Mesin</div><div class="gb"><select class="inp" data-ch="ftipe"><option value="">Semua Tipe Mesin</option>' + meta.tipe.map((t) => '<option value="' + esc(t.id) + '"' + (st.tipe === t.id ? ' selected' : '') + '>' + esc(t.nama) + '</option>').join('') + '</select></div></div>' +
      '<div class="fgroup"><div class="gt">' + ic('inventory') + ' Kategori Part</div><div class="gb"><select class="inp" data-ch="fkat"><option value="">Semua Kategori</option>' + meta.kategori.map((k) => '<option' + (st.kategori === k ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select></div></div>' +
      (isTek() ? '' : '<div class="fgroup"><div class="gt">' + ic('pin') + ' Site PLTD</div><div class="gb">' + sites.map((s) => '<label class="chk"><input type="checkbox" data-ch="fsite" value="' + esc(s.id) + '"' + (!st.sites || st.sites.indexOf(s.id) >= 0 ? ' checked' : '') + '>' + esc(s.nama) + '</label>').join('') + '</div></div>') +
      '</aside>';
  }
  const filterActs = {
    per(el, e, st) { st.periode = el.dataset.v; Router.refresh(); },
    ftipe(el, e, st) { st.tipe = el.value; Router.refresh(); },
    fkat(el, e, st) { st.kategori = el.value; Router.refresh(); },
    fdate(el, e, st) { st.dari = $('#fDari').value || st.dari; st.sampai = $('#fSampai').value || st.sampai; Router.refresh(); },
    fsite(el, e, st) { const all = $$('input[data-ch=fsite]').map((i) => i.value), sel = $$('input[data-ch=fsite]:checked').map((i) => i.value); st.sites = sel.length === all.length ? null : (sel.length ? sel : null); Router.refresh(); },
    ftog(el, e, st) { st.fopen = !st.fopen; const f = $('.filters'); if (f) f.classList.toggle('open', st.fopen); }
  };

  /* ===================== DASHBOARD ===================== */
  const delta = (v, suf) => (v >= 0 ? '<span>' + ic('up') + ' ' + fmt(Math.abs(v)) + (suf || '%') + '</span>' : '<span>' + ic('down') + ' ' + fmt(Math.abs(v)) + (suf || '%') + '</span>');
  const kpi = (cls, icon, lb, nm, sub, small, subCls) => '<div class="kpi ' + cls + '"><div class="top">' + ic(icon) + '<div class="lb">' + lb + '</div><div class="nm">' + nm + '</div></div><div class="sub ' + (subCls || '') + '">' + sub + '<small>' + small + '</small></div></div>';
  const KAT_IC = { Filter: ['filter', '#2F80ED'], 'Seal & Gasket': ['settings', '#27AE60'], Belt: ['refresh', '#9B51E0'], Injector: ['target', '#F2994A'], Lainnya: ['boxes', '#17B3A6'] };
  const panel = (icon, title, body, cls) => '<section class="panel ' + (cls || '') + '"><div class="ph">' + ic(icon) + ' ' + title + '</div><div class="pb"><div class="chartbox">' + body + '</div></div></section>';

  Pages.dashboard = {
    title: 'Dashboard',
    init: initFilter,
    q: (st) => [['dash.data', payload(st)], ['meta.get', {}]],
    skeleton() { return '<div class="kpis">' + '<div class="sk" style="height:118px"></div>'.repeat(6) + '</div><div class="dgrid">' + '<div class="sk" style="height:290px"></div>'.repeat(3) + '<div class="sk" style="grid-row:1/3;grid-column:4"></div>' + '<div class="sk" style="height:290px"></div>'.repeat(3) + '</div><div class="sk" style="height:76px;margin-top:12px"></div>'; },
    view(st, d) {
      const [x, meta] = d, k = x.kpi, tek = x.scope === 'site', sdel = k.order_selesai - k.order_selesai_prev;
      const kp = '<div class="kpis">' +
        kpi('k1', 'target', 'Total Item<br>Sparepart', fmt(k.total_item), '100%', 'item aktif terdaftar', 'nt') +
        kpi('k2', 'coin', tek ? 'Saldo Stok<br>Site Anda' : 'Total Saldo Stok<br>Gudang UL Kit', fmt(k.saldo_total), delta(k.saldo_delta), 'perubahan periode ini', k.saldo_delta < 0 ? 'dn' : '') +
        kpi('k3', 'alert', 'Stok Kritis<br>(&lt; 5 pcs)', fmt(k.kritis), fmt(k.approval_menunggu) + ' approval', 'menunggu keputusan Manager', k.kritis ? 'dn' : '') +
        kpi('k4', 'trophy', 'Order<br>Selesai', fmt(k.order_selesai) + '%', delta(sdel, ' poin'), fmt(k.order_selesai_n) + ' dari ' + fmt(k.order_total) + ' order', sdel < 0 ? 'dn' : '') +
        kpi('k5', 'cart', 'Order<br>Aktif', fmt(k.order_aktif), fmt(k.order_dikirim), 'dalam pengiriman', 'nt') +
        kpi('k6', 'chart', 'Rata-rata Pemakaian<br>/ Bulan', fmt(k.avg_pakai), delta(k.avg_pakai_delta), 'vs periode sebelumnya', k.avg_pakai_delta > 0 ? 'dn' : '') + '</div>';
      const aktif = '<span class="legend" style="margin:0 0 4px">' + '</span>';
      const p1 = panel('boxes', 'Stok per Tipe Mesin', Charts.barV(x.stok_per_tipe.map((s) => ({ label: s.label, value: s.nilai })), { legend: 'Total Stok', label: 'Stok per tipe mesin' }), 'p-tall');
      const p2 = panel('inventory', 'Pemakaian per Item', Charts.barH(x.pemakaian_per_item.map((s) => ({ label: s.label, value: s.nilai })), { legend: 'Total Pemakaian', label: 'Pemakaian per item' }), 'p-tall');
      const p3 = panel('chart', 'Komposisi Pemakaian per Tipe Mesin', Charts.donut(x.komposisi.map((s) => ({ label: s.label, value: s.nilai, persen: s.persen })), x.total_pakai, { centerLabel: 'Total Pemakaian' }), 'p-tall');
      const filt = filterPanel(st, meta);
      const p4 = panel('truck', 'Aktivitas per Site PLTD', Charts.groupH(x.aktivitas_site, [{ k: 'masuk', n: 'Barang Masuk', c: '#2F80ED' }, { k: 'keluar', n: 'Barang Keluar', c: '#F2994A' }, { k: 'order', n: 'Order', c: '#27AE60' }], { label: 'Aktivitas per site' }), 'p-tall');
      const p5 = panel('target', 'Pemakaian vs Kebutuhan Minimum', Charts.colPair({ label: 'Pemakaian', value: x.pakai_vs_min.pakai, color: '#2F80ED' }, { label: 'Kebutuhan Min.', value: x.pakai_vs_min.minimum, color: '#F2994A' }, { cat: 'Total' }), 'p-tall');
      const lst = x.kritis_top.length ? '<div class="plist">' + x.kritis_top.map((r) => { const m = KAT_IC[r.kategori] || KAT_IC.Lainnya; return '<div class="row"><span class="ic" style="background:' + m[1] + '">' + ic(m[0]) + '</span><div class="nm">' + esc(r.nama_part) + '<small>' + esc(r.kode_part) + ' · min ' + r.batas + '</small></div><b class="' + (r.kritis ? 'bad' : '') + '">' + fmt(r.saldo) + ' ' + esc(r.satuan) + '</b></div>'; }).join('') + '</div>' : Charts.none();
      const p6 = '<section class="panel p-tall"><div class="ph">' + ic('alert') + ' Daftar Sparepart Kritis / Terendah</div><div class="pb">' + lst + '</div></section>';
      const s = x.strip;
      const strip = '<div class="strip">' + [
        ['b', 'target', 'Order Selesai', s.order_selesai + '%', '(dari order final)'], ['g', 'alert', 'Item Kritis', s.kritis_persen + '%', '(dari item aktif)'],
        ['b', 'truck', 'Total Barang Keluar', fmt(s.total_keluar), '(pemakaian)'], ['g', 'boxes', 'Total Barang Masuk', fmt(s.total_masuk), '(masuk + retur)'], ['b', 'chart', 'Rata-rata Pemakaian', fmt(s.avg_pakai), '(per bulan)']
      ].map((t) => '<div class="it"><span class="ic ' + t[0] + '">' + ic(t[1]) + '</span><div><small>' + t[2] + '</small><b>' + t[3] + '</b><em>' + t[4] + '</em></div></div>').join('') + '</div>';
      return '<div class="bar" style="margin-bottom:8px;display:none" id="mfbar"></div>' + '<button class="btn sec sm ftog" data-act="ftog" style="margin-bottom:10px">' + ic('filter') + ' Filter</button>' + kp + '<div class="dgrid">' + p1 + p2 + p3 + filt + p4 + p5 + p6 + '</div>' + strip;
    },
    mount(st, root, d) {
      clearTimeout(st._pf); st._pf = setTimeout(() => { const alt = Object.assign({}, st, { periode: st.periode === '1bulan' ? '1tahun' : '1bulan' }); Data.prefetch([['dash.data', payload(alt)]]); }, 1500);
    },
    acts: Object.assign({}, filterActs)
  };

  /* ===================== CEK STOK ===================== */
  Pages.stok = {
    title: 'Cek Stok',
    init: () => ({ q: '', tipe: '', kategori: '', status: '' }),
    q: () => [['stok.list', {}], ['meta.get', {}]],
    view(st, d) {
      const [sx, meta] = d, tek = isTek();
      const q = st.q.toLowerCase(), rows = sx.rows.filter((r) => (!st.tipe || r.tipe_mesin.indexOf(st.tipe) >= 0) && (!st.kategori || r.kategori === st.kategori) && (!st.status || r.status === st.status) && (!q || (r.kode_part + ' ' + r.nama_part).toLowerCase().indexOf(q) >= 0));
      const kr = sx.rows.filter((r) => r.status === 'KRITIS').length;
      const cols = [
        { k: 'kode_part', t: 'Kode', cls: 'code' }, { k: 'nama_part', t: 'Nama Sparepart', f: (r) => '<b>' + esc(r.nama_part) + '</b>' }, { k: 'kategori', t: 'Kategori' }, { k: 'tipe_nama', t: 'Tipe Mesin' },
        { k: 'saldo_gudang', t: 'Stok Gudang UL Kit', n: 1, f: (r) => '<b>' + fmt(r.saldo_gudang) + '</b> ' + esc(r.satuan) }
      ];
      if (tek) cols.push({ k: 'saldo_site', t: 'Stok Site Anda', n: 1, f: (r) => fmt(r.saldo_site) + ' ' + esc(r.satuan) });
      cols.push({ k: 'batas', t: 'Min.', n: 1 }, { k: 'status', t: 'Status', f: (r) => r.status === 'KRITIS' ? UI.badge('Kritis', 'bad') : UI.badge('Aman', 'ok') });
      return '<div class="stat"><div><small>Total item</small><b>' + fmt(sx.rows.length) + '</b></div><div><small>Stok kritis (&lt; batas)</small><b style="color:var(--bad)">' + kr + '</b></div><div><small>Tampil</small><b>' + fmt(rows.length) + '</b></div></div>' +
        '<div class="bar"><div class="fld grow"><label>Cari kode / nama</label><div class="sbox">' + ic('search') + '<input class="inp" id="sQ" data-in="sq" value="' + esc(st.q) + '" placeholder="mis. filter oli, injector…"></div></div>' +
        '<div class="fld"><label>Tipe mesin</label><select class="inp" data-ch="stipe"><option value="">Semua</option>' + meta.tipe.map((t) => '<option value="' + esc(t.id) + '"' + (st.tipe === t.id ? ' selected' : '') + '>' + esc(t.nama) + '</option>').join('') + '</select></div>' +
        '<div class="fld"><label>Kategori</label><select class="inp" data-ch="skat"><option value="">Semua</option>' + meta.kategori.map((k) => '<option' + (st.kategori === k ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select></div>' +
        '<div class="fld"><label>Status</label><select class="inp" data-ch="sstat"><option value="">Semua</option><option value="KRITIS"' + (st.status === 'KRITIS' ? ' selected' : '') + '>Kritis</option><option value="OK"' + (st.status === 'OK' ? ' selected' : '') + '>Aman</option></select></div>' +
        '<div class="sp"><button class="btn sec" data-act="sx">' + ic('download') + ' Excel</button></div></div>' +
        '<section class="panel nopad"><div class="ph">' + ic('inventory') + ' Stok per Tipe Mesin' + (tek ? ' — gudang UL Kit &amp; site Anda' : ' — Gudang UL Kit') + '</div><div class="pb">' + Tbl.html('stok', { cols, rows, idKey: 'kode_part', sortK: 'kode_part', pageSize: 30, empty: 'Tidak ada sparepart yang cocok.' }, st) + '</div></section>';
    },
    acts: {
      sq(el, e, st) { st.q = el.value; Router.refresh(); }, stipe(el, e, st) { st.tipe = el.value; Router.refresh(); }, skat(el, e, st) { st.kategori = el.value; Router.refresh(); }, sstat(el, e, st) { st.status = el.value; Router.refresh(); },
      sx(el, e, st) { const d = Data.peek('stok.list', {}).d, q = st.q.toLowerCase(), rows = d.rows.filter((r) => (!st.tipe || r.tipe_mesin.indexOf(st.tipe) >= 0) && (!st.kategori || r.kategori === st.kategori) && (!st.status || r.status === st.status) && (!q || (r.kode_part + ' ' + r.nama_part).toLowerCase().indexOf(q) >= 0)); Export.unduh(Export.xlsx('Stok Sparepart', ['Kode', 'Nama', 'Kategori', 'Tipe Mesin', 'Stok Gudang', 'Satuan', 'Minimum', 'Status'], rows.map((r) => [r.kode_part, r.nama_part, r.kategori, r.tipe_nama, r.saldo_gudang, r.satuan, r.batas, r.status]), ['Dicetak ' + hari(0)]), 'stok-sparepart-' + hari(0) + '.xlsx'); }
    }
  };

  /* ===================== LAPORAN ===================== */
  Pages.laporan = {
    title: 'Laporan',
    init: () => Object.assign(initFilter(), { q: '' }),
    q: (st) => [['lap.data', payload(st)], ['meta.get', {}]],
    view(st, d) {
      const [x, meta] = d, q = st.q.toLowerCase(), rows = x.tabel.filter((r) => !q || (r.kode_part + ' ' + r.nama_part).toLowerCase().indexOf(q) >= 0);
      const cols = [{ k: 'kode_part', t: 'Kode', cls: 'code' }, { k: 'nama_part', t: 'Nama Sparepart' }, { k: 'tipe', t: 'Tipe Mesin' }, { k: 'kategori', t: 'Kategori' }, { k: 'masuk', t: 'Masuk', n: 1 }, { k: 'keluar', t: 'Keluar / Pakai', n: 1, f: (r) => '<b>' + fmt(r.keluar) + '</b>' }, { k: 'saldo', t: 'Saldo Akhir', n: 1 }, { k: 'kritis', t: 'Status', v: (r) => (r.kritis ? 1 : 0), f: (r) => r.kritis ? UI.badge('Kritis', 'bad') : UI.badge('Aman', 'ok') }];
      const filt = filterPanel(st, meta).replace('<aside class="panel filters', '<aside class="panel filters');
      const top = '<div class="stat"><div><small>Periode</small><b style="font-size:15px">' + esc(x.periode.dari) + ' → ' + esc(x.periode.sampai) + '</b></div><div><small>Total keluar (pemakaian)</small><b>' + fmt(x.total.keluar) + '</b></div><div><small>Total masuk</small><b>' + fmt(x.total.masuk) + '</b></div><div><small>Item</small><b>' + fmt(x.tabel.length) + '</b></div></div>';
      const charts = '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))" ><section class="panel" style="grid-column:span 2;min-width:0"><div class="ph">' + ic('chart') + ' Tren Pemakaian ' + (x.periode.harian ? 'Harian' : 'Bulanan') + '</div><div class="pb"><div class="chartbox">' + Charts.trend(x.trend) + '</div></div></section><section class="panel"><div class="ph">' + ic('boxes') + ' Komposisi per Tipe Mesin</div><div class="pb"><div class="chartbox">' + Charts.donut(x.komposisi.map((s) => ({ label: s.label, value: s.nilai, persen: s.persen })), x.total.keluar, { centerLabel: 'Total Pakai' }) + '</div></div></section></div>';
      const tbl = '<section class="panel nopad mb" style="margin-top:12px"><div class="ph">' + ic('receipt') + ' Tabel Pemakaian' + '<div class="r"><button class="btn sm sec" data-act="lx">' + ic('download') + ' Unduh Excel</button><button class="btn sm sec" data-act="lp">' + ic('printer') + ' Unduh PDF</button>' + (isTek() || Sess.me.role === 'TAMU' ? '' : '<button class="btn sm wa" data-act="lwa">' + ic('message') + ' Kirim WA</button>') + '</div></div><div class="pb"><div class="bar" style="padding:10px 12px;margin:0"><div class="fld grow"><label>Cari dalam tabel</label><div class="sbox">' + ic('search') + '<input class="inp" id="lQ" data-in="lq" value="' + esc(st.q) + '" placeholder="kode atau nama…"></div></div></div>' + Tbl.html('lap', { cols, rows, idKey: 'kode_part', sortK: 'keluar', sortDir: -1, pageSize: 20 }, st) + '</div></section>';
      return '<div style="display:grid;grid-template-columns:minmax(0,1fr) 236px;gap:12px" class="lapgrid"><div style="min-width:0">' + '<button class="btn sec sm ftog" data-act="ftog" style="margin-bottom:10px">' + ic('filter') + ' Filter</button>' + top + charts + tbl + '</div>' + filt + '</div>';
    },
    acts: Object.assign({}, filterActs, {
      lq(el, e, st) { st.q = el.value; Router.refresh(); },
      lx(el, e, st) { const r = rowsOf(st); Export.unduh(Export.xlsx('Laporan Pemakaian', HEAD, r.rows, r.meta), 'laporan-pemakaian-' + hari(0) + '.xlsx'); },
      lp(el, e, st) { const r = rowsOf(st); Export.pdf('Laporan Pemakaian Sparepart Har PLTD', HEAD, r.rows, r.meta); },
      lwa: (el) => UI.run(el, () => API.send('wa.kirimLaporan', {}), 'Ringkasan laporan diantrekan ke WhatsApp Admin & Manager.')
    })
  };
  const HEAD = ['Kode', 'Nama Sparepart', 'Tipe Mesin', 'Kategori', 'Masuk', 'Keluar', 'Saldo Akhir', 'Satuan', 'Status'];
  function rowsOf(st) {
    const e = Data.peek('lap.data', payload(st)), x = e.d, q = st.q.toLowerCase();
    return { rows: x.tabel.filter((r) => !q || (r.kode_part + ' ' + r.nama_part).toLowerCase().indexOf(q) >= 0).map((r) => [r.kode_part, r.nama_part, r.tipe, r.kategori, r.masuk, r.keluar, r.saldo, r.satuan, r.kritis ? 'Kritis' : 'Aman']), meta: ['Periode: ' + x.periode.dari + ' s/d ' + x.periode.sampai, 'Total keluar: ' + x.total.keluar, 'Total masuk: ' + x.total.masuk] };
  }
})(window);
