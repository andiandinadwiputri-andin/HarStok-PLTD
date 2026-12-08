/* pages-order.js — Order Baru, Daftar Order (+drawer), Barang Masuk/Keluar, Surat Jalan (A4 + WA), Approval. */
(function (W) {
  'use strict';
  const { $, $$, esc, ic, fmt, fd, fdt, Data, API, UI, Pages, Router, Sess, App, Tbl } = W.HS;
  const role = () => Sess.me.role;
  const OB = UI.tipeBadge;
  const orderBadge = (s) => UI.badge(s, OB.order[s]);
  const pills = (list, cur, act) => '<div class="pills">' + list.map((x) => '<button class="pill ' + (cur === x[0] ? 'on' : '') + '" data-act="' + act + '" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
  const hdrPanel = (icon, title, body, right, cls) => '<section class="panel ' + (cls || '') + '"><div class="ph">' + ic(icon) + ' ' + title + (right ? '<div class="r">' + right + '</div>' : '') + '</div><div class="pb">' + body + '</div></section>';

  /* ===================== ORDER BARU ===================== */
  Pages['order-baru'] = {
    title: 'Order Baru',
    init: () => ({ tipe: '', q: '', cart: {}, catatan: '', site: '' }),
    q: () => [['stok.list', {}], ['meta.get', {}]],
    view(st, d) {
      const [sx, meta] = d, blok = Sess.boot.setting.blokLebihStok, q = st.q.toLowerCase(), tek = role() === 'TEKNISI';
      const sites = meta.lokasi.filter((l) => l.jenis === 'Site PLTD'), cartK = Object.keys(st.cart);
      if (!tek && !st.site && sites.length) st.site = sites[0].id;
      const rows = sx.rows.filter((r) => (!st.tipe || r.tipe_mesin.indexOf(st.tipe) >= 0) && (!q || (r.kode_part + ' ' + r.nama_part).toLowerCase().indexOf(q) >= 0));
      const pick = rows.map((r) => {
        const c = st.cart[r.kode_part], habis = r.saldo_gudang <= 0;
        return '<div class="part-row ' + (r.status === 'KRITIS' ? 'low' : '') + '"><div class="nm">' + esc(r.nama_part) + '<small>' + esc(r.kode_part) + ' · ' + esc(r.tipe_nama) + ' · stok gudang <b>' + fmt(r.saldo_gudang) + '</b> ' + esc(r.satuan) + (r.status === 'KRITIS' ? ' · <span style="color:var(--bad);font-weight:700">kritis</span>' : '') + '</small></div>' +
          (c ? '<span class="badge ok">' + ic('check') + ' di keranjang</span>' : '<button class="btn sm" data-act="add" data-k="' + esc(r.kode_part) + '" ' + (habis && blok ? 'disabled' : '') + '>' + (habis && blok ? 'Habis' : ic('plus') + ' Tambah') + '</button>') + '</div>';
      }).join('') || '<div class="empty">Tidak ada sparepart yang cocok.</div>';
      const total = cartK.reduce((a, k) => a + st.cart[k].qty, 0);
      const cart = cartK.length ? cartK.map((k) => { const c = st.cart[k]; return '<div class="part-row"><div class="nm">' + esc(c.nama) + '<small>' + esc(k) + ' · maks ' + fmt(c.saldo) + ' ' + esc(c.satuan) + '</small></div><div style="display:flex;gap:6px;align-items:center"><span class="qty"><button data-act="qm" data-k="' + esc(k) + '">−</button><input id="qty-' + esc(k) + '" type="number" min="1" value="' + c.qty + '" data-ch="qset" data-k="' + esc(k) + '"><button data-act="qp" data-k="' + esc(k) + '">+</button></span><button class="btn sm sec" data-act="rm" data-k="' + esc(k) + '" aria-label="Hapus">' + ic('x') + '</button></div></div>'; }).join('') : '<div class="empty">Keranjang kosong. Pilih sparepart di sebelah kiri.</div>';
      const left = hdrPanel('boxes', 'Pilih Sparepart (stok gudang UL Kit real-time)', '<div class="bar" style="margin-bottom:8px"><div class="fld"><label>Tipe mesin</label><select class="inp" data-ch="otipe"><option value="">Semua tipe</option>' + meta.tipe.map((t) => '<option value="' + esc(t.id) + '"' + (st.tipe === t.id ? ' selected' : '') + '>' + esc(t.nama) + '</option>').join('') + '</select></div><div class="fld grow"><label>Cari</label><div class="sbox">' + ic('search') + '<input class="inp" id="oQ" data-in="oq" value="' + esc(st.q) + '" placeholder="kode / nama part"></div></div></div><div class="part-pick">' + pick + '</div>');
      const right = hdrPanel('cart', 'Keranjang Order (' + cartK.length + ' item · ' + fmt(total) + ' unit)', '<div class="part-pick" style="max-height:300px">' + cart + '</div>' +
        '<div class="grid" style="margin-top:10px">' + (tek ? '<div class="fld"><label>Site tujuan</label><input class="inp" value="' + esc(Sess.me.lokasi) + '" disabled></div>' : '<div class="fld"><label>Atas nama site</label><select class="inp" data-ch="osite">' + sites.map((s) => '<option value="' + esc(s.id) + '"' + (st.site === s.id ? ' selected' : '') + '>' + esc(s.nama) + '</option>').join('') + '</select></div>') +
        '<div class="fld"><label>Catatan (opsional)</label><textarea class="inp" id="oCat" rows="2" data-ch="ocat" placeholder="mis. untuk preventive maintenance 500 jam">' + esc(st.catatan) + '</textarea></div>' +
        '<button class="btn ok" data-act="kirim" ' + (cartK.length ? '' : 'disabled') + '>' + ic('send') + ' Ajukan Order</button></div>', '', 'cart');
      return '<div class="two">' + left + right + '</div>';
    },
    acts: {
      oq(el, e, st) { st.q = el.value; Router.refresh(); }, otipe(el, e, st) { st.tipe = el.value; Router.refresh(); }, osite(el, e, st) { st.site = el.value; }, ocat(el, e, st) { st.catatan = el.value; },
      add(el, e, st) { const r = Data.peek('stok.list', {}).d.rows.find((x) => x.kode_part === el.dataset.k); st.cart[r.kode_part] = { qty: 1, nama: r.nama_part, satuan: r.satuan, saldo: r.saldo_gudang, tipe: st.tipe || r.tipe_mesin[0] || '' }; Router.refresh(); },
      rm(el, e, st) { delete st.cart[el.dataset.k]; Router.refresh(); },
      qp(el, e, st) { const c = st.cart[el.dataset.k]; c.qty = Math.min(c.qty + 1, Sess.boot.setting.blokLebihStok ? c.saldo : 99999); Router.refresh(); },
      qm(el, e, st) { const c = st.cart[el.dataset.k]; c.qty = Math.max(1, c.qty - 1); Router.refresh(); },
      qset(el, e, st) { const c = st.cart[el.dataset.k]; let v = Math.max(1, Math.floor(+el.value || 1)); if (Sess.boot.setting.blokLebihStok && v > c.saldo) { v = Math.max(1, c.saldo); UI.toast('Jumlah dibatasi sesuai stok gudang (' + c.saldo + ').', 'warn'); } c.qty = v; Router.refresh(); },
      async kirim(el, e, st) {
        const items = Object.keys(st.cart).map((k) => ({ kode_part: k, qty: st.cart[k].qty, tipe_mesin: st.cart[k].tipe }));
        const r = await UI.run(el, () => API.send('order.buat', { id_site: st.site, catatan: st.catatan, items }, [['order.list', {}]]));
        if (r) { UI.toast('Order ' + r.id_order + ' diajukan.'); st.cart = {}; st.catatan = ''; Router.go('order'); }
      }
    }
  };

  /* ===================== DAFTAR ORDER + DRAWER ===================== */
  const AFTER_ORD = (id) => [['order.list', {}]].concat(id ? [['order.detail', { id_order: id }]] : []);
  Pages.order = {
    title: 'Daftar Order',
    init: () => ({ st: 'AKTIF', q: '' }),
    q: () => [['order.list', {}]],
    view(st, d) {
      const all = d[0], q = st.q.toLowerCase();
      const rows = all.filter((o) => (!st.st || (st.st === 'AKTIF' ? ['DIAJUKAN', 'DIPROSES', 'DIKIRIM'].indexOf(o.status) >= 0 : o.status === st.st)) && (!q || (o.id_order + ' ' + o.site + ' ' + o.pemohon).toLowerCase().indexOf(q) >= 0));
      const cnt = (s) => all.filter((o) => o.status === s).length;
      const P = [['AKTIF', 'Aktif (' + all.filter((o) => ['DIAJUKAN', 'DIPROSES', 'DIKIRIM'].indexOf(o.status) >= 0).length + ')'], ['', 'Semua'], ['DIAJUKAN', 'Diajukan (' + cnt('DIAJUKAN') + ')'], ['DIPROSES', 'Diproses (' + cnt('DIPROSES') + ')'], ['DIKIRIM', 'Dikirim (' + cnt('DIKIRIM') + ')'], ['DITERIMA', 'Diterima'], ['DITOLAK', 'Ditolak']];
      const cols = [{ k: 'id_order', t: 'No. Order', cls: 'code' }, { k: 'tanggal', t: 'Tanggal', f: (r) => fdt(r.tanggal) }, { k: 'site', t: 'Site' }, { k: 'pemohon', t: 'Pemohon' }, { k: 'jumlah_item', t: 'Item', n: 1 }, { k: 'total_qty', t: 'Qty', n: 1 }, { k: 'status', t: 'Status', f: (r) => orderBadge(r.status) }];
      return '<div class="bar"><div class="fld grow"><label>Cari</label><div class="sbox">' + ic('search') + '<input class="inp" id="odQ" data-in="odq" value="' + esc(st.q) + '" placeholder="no. order / site / pemohon"></div></div>' + (role() !== 'MANAGER' ? '<div class="sp"><button class="btn" data-act="baru">' + ic('plus') + ' Order Baru</button></div>' : '') + '</div><div style="margin-bottom:10px">' + pills(P, st.st, 'ost') + '</div>' +
        '<section class="panel nopad"><div class="ph">' + ic('receipt') + ' Daftar Order</div><div class="pb">' + Tbl.html('ord', { cols, rows, idKey: 'id_order', rowAct: 'buka', pageSize: 25, sortK: 'tanggal', sortDir: -1, empty: 'Belum ada order pada filter ini.' }, st) + '</div></section>';
    },
    acts: { odq(el, e, st) { st.q = el.value; Router.refresh(); }, ost(el, e, st) { st.st = el.dataset.v; Router.refresh(); }, baru() { Router.go('order-baru'); }, buka: (el) => openOrder(el.dataset.id) }
  };
  let drawer = null;
  async function openOrder(id) {
    let d; try { d = await Data.get('order.detail', { id_order: id }); } catch (e) { return UI.toast(e.message, 'bad'); }
    if (drawer) drawer.close();
    const o = d.order, it = d.items, admin = role() === 'ADMIN', tek = role() === 'TEKNISI', bad = o.status === 'DITOLAK' || o.status === 'DIBATALKAN';
    const flow = ['DIAJUKAN', 'DIPROSES', 'DIKIRIM', 'DITERIMA'], idx = flow.indexOf(o.status);
    const steps = '<div class="steps ' + (bad ? 'bad' : '') + '">' + (bad ? [['Diajukan', 1, 0], [o.status === 'DITOLAK' ? 'Ditolak' : 'Dibatalkan', 1, 1]] : flow.map((s, i) => [s[0] + s.slice(1).toLowerCase(), i <= idx, i === idx])).map((s) => '<div class="st ' + (s[1] ? 'on ' : '') + (s[2] ? 'cur' : '') + '">' + s[0] + '</div>').join('') + '</div>';
    const edit = admin && o.status === 'DIAJUKAN';
    const rows = it.map((x) => '<tr><td class="code">' + esc(x.kode_part) + '</td><td>' + esc(x.nama_part) + '<br><small class="muted">' + esc(x.tipe_nama) + '</small></td><td class="n">' + fmt(x.qty_minta) + '</td><td class="n">' + (edit ? '<input class="inp apq" type="number" min="0" max="' + x.saldo_gudang + '" style="width:76px;text-align:right" name="q_' + esc(x.kode_part) + '" value="' + Math.min(x.qty_minta, x.saldo_gudang) + '">' : x.qty_disetujui == null ? '–' : fmt(x.qty_disetujui)) + '</td><td class="n ' + (x.saldo_gudang < x.qty_minta && o.status === 'DIAJUKAN' ? 'bad' : '') + '">' + fmt(x.saldo_gudang) + ' ' + esc(x.satuan) + '</td></tr>').join('');
    const body = steps + '<dl class="kv"><dt>No. Order</dt><dd class="mono">' + esc(o.id_order) + '</dd><dt>Tanggal</dt><dd>' + fdt(o.tanggal) + '</dd><dt>Site</dt><dd>' + esc(o.site) + '</dd><dt>Pemohon</dt><dd>' + esc(o.pemohon) + '</dd><dt>Status</dt><dd>' + orderBadge(o.status) + '</dd>' + (o.catatan ? '<dt>Catatan</dt><dd>' + esc(o.catatan) + '</dd>' : '') + (d.sj ? '<dt>Surat Jalan</dt><dd><a href="#" data-sj="' + esc(d.sj.no_surat_jalan) + '" class="mono">' + esc(d.sj.no_surat_jalan) + '</a> ' + UI.badge(d.sj.status, OB.sj[d.sj.status]) + '</dd>' : '') + '</dl>' +
      '<div class="tw"><table class="t"><thead><tr><th>Kode</th><th>Sparepart</th><th class="n">Diminta</th><th class="n">Disetujui</th><th class="n">Stok Gudang</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    const B = [];
    if (admin && o.status === 'DIAJUKAN') { B.push({ label: ic('check') + ' Setujui & Proses', cls: 'ok', fn: async (r, close) => { const items = $$('.apq', r).map((i) => ({ kode_part: i.name.slice(2), qty_disetujui: +i.value || 0 })); await API.send('order.proses', { id_order: o.id_order, aksi: 'setuju', items }, AFTER_ORD(o.id_order)); UI.toast('Order disetujui & diproses.'); close(); openOrder(o.id_order); Router.refresh(); } }); B.push({ label: 'Tolak', cls: 'bad', fn: async (r, close) => { const a = await askText('Alasan penolakan', 'Wajib diisi'); if (!a) return; await API.send('order.proses', { id_order: o.id_order, aksi: 'tolak', catatan: a }, AFTER_ORD(o.id_order)); UI.toast('Order ditolak.'); close(); Router.refresh(); } }); }
    if (admin && o.status === 'DIPROSES') B.push({ label: ic('truck') + ' Terbitkan Surat Jalan', cls: '', fn: async (r, close) => { const x = await API.send('sj.terbit', { id_order: o.id_order }, [['sj.list', {}], ['order.list', {}]]); UI.toast('Surat Jalan ' + x.no_surat_jalan + ' terbit.'); close(); Router.refresh(); W.HS.showSj(x.no_surat_jalan); } });
    if (tek && o.status === 'DIKIRIM') B.push({ label: ic('check') + ' Konfirmasi Barang Diterima', cls: 'ok', fn: async (r, close) => { const n = await askText('Nama penerima di site', '', Sess.me.nama); if (!n) return; await API.send('order.terima', { id_order: o.id_order, penerima: n }, AFTER_ORD(o.id_order)); UI.toast('Penerimaan dikonfirmasi. Stok site bertambah.'); close(); Router.refresh(); } });
    if (o.status === 'DIAJUKAN' && (tek || admin)) B.push({ label: 'Batalkan Order', cls: 'sec', fn: async (r, close) => { if (!(await UI.confirm('Batalkan order ' + o.id_order + '?', 'Ya, batalkan', 'bad'))) return; await API.send('order.batal', { id_order: o.id_order }, AFTER_ORD(o.id_order)); UI.toast('Order dibatalkan.'); close(); Router.refresh(); } });
    drawer = UI.drawer({ title: ic('receipt') + ' Detail Order', body, buttons: B, onClose: () => { drawer = null; }, onMount: (r) => { const a = $('a[data-sj]', r); if (a) a.onclick = (ev) => { ev.preventDefault(); W.HS.showSj(a.dataset.sj); }; } });
  }
  function askText(label, ph, val) {
    return new Promise((res) => { let ok = false; UI.modal({ title: label, body: '<div class="fld"><label>' + esc(label) + '</label><input class="inp" name="t" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '"></div>', onClose: () => { if (!ok) res(''); }, buttons: [{ label: 'Batal', cls: 'sec' }, { label: 'OK', fn: (r, close) => { const v = $('[name=t]', r).value.trim(); if (!v) throw new W.HS.ApiError('VALIDATION', 'Isian wajib diisi.', { t: 'Wajib diisi' }); ok = true; res(v); close(); } }] }); });
  }
  W.HS.openOrder = openOrder;

  /* ===================== BARANG MASUK / KELUAR / MUTASI ===================== */
  const JENIS = { MASUK: 'Barang Masuk (pengadaan)', RETUR: 'Retur masuk', KELUAR: 'Barang Keluar (pemakaian Har)', MUTASI: 'Mutasi ke Site PLTD' };
  Pages.mutasi = {
    title: 'Barang Masuk/Keluar',
    init: () => ({ jenis: '', q: '' }),
    q: () => [['mutasi.list', {}]],
    view(st, d) {
      const q = st.q.toLowerCase(), rows = d[0].filter((m) => (!st.jenis || m.jenis === st.jenis) && (!q || (m.kode_part + ' ' + m.nama_part + ' ' + m.id_order + ' ' + m.no_surat_jalan).toLowerCase().indexOf(q) >= 0));
      const cols = [{ k: 'tanggal', t: 'Waktu', f: (r) => fdt(r.tanggal) }, { k: 'jenis', t: 'Jenis', f: (r) => UI.badge(r.jenis, OB.mut[r.jenis]) }, { k: 'kode_part', t: 'Kode', cls: 'code' }, { k: 'nama_part', t: 'Sparepart' }, { k: 'qty', t: 'Qty', n: 1, f: (r) => '<b>' + fmt(r.qty) + '</b>' }, { k: 'dari', t: 'Dari' }, { k: 'ke', t: 'Ke' }, { k: 'no_surat_jalan', t: 'No. SJ', cls: 'code' }, { k: 'petugas', t: 'Petugas' }, { k: 'keterangan', t: 'Keterangan' }];
      return '<div class="bar"><div class="fld grow"><label>Cari</label><div class="sbox">' + ic('search') + '<input class="inp" id="mQ" data-in="mq" value="' + esc(st.q) + '" placeholder="kode / nama / order / SJ"></div></div>' + (role() === 'ADMIN' ? '<div class="sp"><button class="btn" data-act="catat">' + ic('plus') + ' Catat Transaksi</button></div>' : '') + '</div><div style="margin-bottom:10px">' + pills([['', 'Semua'], ['MASUK', 'Masuk'], ['KELUAR', 'Keluar'], ['MUTASI', 'Mutasi'], ['RETUR', 'Retur'], ['TERIMA', 'Diterima Site']], st.jenis, 'mj') + '</div>' +
        '<section class="panel nopad"><div class="ph">' + ic('swap') + ' Log Mutasi Stok <span style="font-weight:400;opacity:.85">(hanya tambah, tidak dapat dihapus)</span></div><div class="pb">' + Tbl.html('mut', { cols, rows, idKey: 'id_mutasi', pageSize: 25, sortK: 'tanggal', sortDir: -1 }, st) + '</div></section>';
    },
    acts: {
      mq(el, e, st) { st.q = el.value; Router.refresh(); }, mj(el, e, st) { st.jenis = el.dataset.v; Router.refresh(); },
      async catat() {
        const [sx, meta] = await Promise.all([Data.get('stok.list', {}), Data.get('meta.get', {})]), sites = meta.lokasi.filter((l) => l.jenis === 'Site PLTD');
        const opt = sx.rows.map((r) => '<option value="' + esc(r.kode_part) + '">' + esc(r.kode_part + ' — ' + r.nama_part + ' (stok ' + r.saldo_gudang + ')') + '</option>').join('');
        const row = () => '<div class="frow irow" style="grid-template-columns:1fr 90px auto;align-items:end"><div class="fld"><label>Sparepart</label><select class="inp" name="kode_part">' + opt + '</select></div><div class="fld"><label>Qty</label><input class="inp" type="number" min="1" value="1" name="qty"></div><button type="button" class="btn sm sec rmrow" aria-label="Hapus">' + ic('x') + '</button></div>';
        UI.modal({
          title: ic('swap') + ' Catat Transaksi Stok', wide: true,
          body: '<div class="frow"><div class="fld"><label>Jenis transaksi</label><select class="inp" name="jenis" id="mjn">' + Object.keys(JENIS).map((k) => '<option value="' + k + '">' + JENIS[k] + '</option>').join('') + '</select></div><div class="fld" id="mke" style="display:none"><label>Site tujuan</label><select class="inp" name="ke_lokasi">' + sites.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.nama) + '</option>').join('') + '</select></div></div><div id="mrows">' + row() + '</div><button type="button" class="btn sm sec" id="madd" style="justify-self:start">' + ic('plus') + ' Tambah baris</button><div class="fld"><label>Keterangan</label><input class="inp" name="keterangan" placeholder="mis. PO-123 / pemakaian overhaul unit 2"></div>',
          onMount: (r) => { const f = () => { $('#mke', r).style.display = $('#mjn', r).value === 'MUTASI' ? '' : 'none'; }; $('#mjn', r).onchange = f; $('#madd', r).onclick = () => $('#mrows', r).insertAdjacentHTML('beforeend', row()); r.addEventListener('click', (ev) => { const b = ev.target.closest('.rmrow'); if (b && $$('.irow', r).length > 1) b.closest('.irow').remove(); }); },
          buttons: [{ label: 'Batal', cls: 'sec' }, { label: ic('check') + ' Simpan', fn: async (r, close) => { const jenis = $('#mjn', r).value, items = $$('.irow', r).map((x) => ({ kode_part: $('[name=kode_part]', x).value, qty: +$('[name=qty]', x).value })); await API.send('mutasi.catat', { jenis, lokasi: 'LOK-GUDANG', ke_lokasi: jenis === 'MUTASI' ? $('[name=ke_lokasi]', r).value : '', items, keterangan: $('[name=keterangan]', r).value }, [['mutasi.list', {}]]); UI.toast('Transaksi tercatat.'); close(); Router.refresh(); } }]
        });
      }
    }
  };

  /* ===================== SURAT JALAN ===================== */
  Pages['surat-jalan'] = {
    title: 'Surat Jalan',
    init: () => ({ st: '', q: '' }),
    q: () => [['sj.list', {}], ['order.list', {}]],
    view(st, d) {
      const [sj, od] = d, admin = role() === 'ADMIN', siap = od.filter((o) => o.status === 'DIPROSES'), q = st.q.toLowerCase();
      const rows = sj.filter((s) => (!st.st || s.status === st.st) && (!q || (s.no_surat_jalan + ' ' + s.tujuan + ' ' + s.id_order).toLowerCase().indexOf(q) >= 0));
      const cols = [{ k: 'no_surat_jalan', t: 'No. Surat Jalan', cls: 'code', f: (r) => '<b>' + esc(r.no_surat_jalan) + '</b>' }, { k: 'tanggal', t: 'Tanggal', f: (r) => fd(r.tanggal) }, { k: 'id_order', t: 'Order', cls: 'code' }, { k: 'tujuan', t: 'Tujuan' }, { k: 'status', t: 'Status', f: (r) => UI.badge(r.status, OB.sj[r.status]) }, { k: 'status_wa', t: 'WhatsApp', f: (r) => r.status_wa ? UI.badge(r.status_wa, 'ok') : '<span class="muted">–</span>' }];
      const ready = admin ? hdrPanel('truck', 'Order siap dikirim (status Diproses)', siap.length ? '<div class="tw"><table class="t"><tbody>' + siap.map((o) => '<tr><td class="code">' + esc(o.id_order) + '</td><td>' + esc(o.site) + '</td><td class="n">' + o.jumlah_item + ' item / ' + o.total_qty + ' unit</td><td class="right"><button class="btn sm" data-act="terbit" data-id="' + esc(o.id_order) + '">' + ic('truck') + ' Terbitkan Surat Jalan</button></td></tr>').join('') + '</tbody></table></div>' : '<div class="empty" style="padding:12px">Tidak ada order yang menunggu Surat Jalan.</div>', '', 'mb') : '';
      return ready + '<div class="bar"><div class="fld grow"><label>Cari</label><div class="sbox">' + ic('search') + '<input class="inp" id="sjQ" data-in="sjq" value="' + esc(st.q) + '" placeholder="no. SJ / tujuan / order"></div></div><div class="sp">' + (admin ? '<button class="btn sec" data-act="langsung">' + ic('plus') + ' Kirim Langsung (tanpa order)</button>' : '') + '</div></div><div style="margin-bottom:10px">' + pills([['', 'Semua'], ['Terbit', 'Terbit'], ['Ditandatangani', 'Ditandatangani'], ['Batal', 'Batal']], st.st, 'sjs') + '</div>' +
        '<section class="panel nopad"><div class="ph">' + ic('truck') + ' Surat Jalan</div><div class="pb">' + Tbl.html('sj', { cols, rows, idKey: 'no_surat_jalan', rowAct: 'lihat', pageSize: 25, sortK: 'tanggal', sortDir: -1, empty: 'Belum ada Surat Jalan.' }, st) + '</div></section>';
    },
    acts: {
      sjq(el, e, st) { st.q = el.value; Router.refresh(); }, sjs(el, e, st) { st.st = el.dataset.v; Router.refresh(); }, lihat: (el) => W.HS.showSj(el.dataset.id),
      terbit: (el) => UI.run(el, async () => { const x = await API.send('sj.terbit', { id_order: el.dataset.id }, [['sj.list', {}], ['order.list', {}]]); UI.toast('Surat Jalan ' + x.no_surat_jalan + ' terbit. Stok gudang berkurang.'); Router.refresh(); W.HS.showSj(x.no_surat_jalan); }),
      async langsung() {
        const [sx, meta] = await Promise.all([Data.get('stok.list', {}), Data.get('meta.get', {})]), sites = meta.lokasi.filter((l) => l.jenis === 'Site PLTD');
        const opt = sx.rows.filter((r) => r.saldo_gudang > 0).map((r) => '<option value="' + esc(r.kode_part) + '">' + esc(r.kode_part + ' — ' + r.nama_part + ' (stok ' + r.saldo_gudang + ')') + '</option>').join('');
        const row = () => '<div class="frow irow" style="grid-template-columns:1fr 90px auto;align-items:end"><div class="fld"><label>Sparepart</label><select class="inp" name="kode_part">' + opt + '</select></div><div class="fld"><label>Qty</label><input class="inp" type="number" min="1" value="1" name="qty"></div><button type="button" class="btn sm sec rmrow">' + ic('x') + '</button></div>';
        UI.modal({ title: ic('truck') + ' Kirim Langsung ke Site', wide: true, body: '<div class="frow"><div class="fld"><label>Site tujuan</label><select class="inp" name="id_site">' + sites.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.nama) + '</option>').join('') + '</select></div><div class="fld"><label>Yang menyerahkan</label><input class="inp" name="yang_menyerahkan" value="' + esc(Sess.me.nama) + '"></div></div><div id="srows">' + row() + '</div><button type="button" class="btn sm sec" id="sadd" style="justify-self:start">' + ic('plus') + ' Tambah baris</button>', onMount: (r) => { $('#sadd', r).onclick = () => $('#srows', r).insertAdjacentHTML('beforeend', row()); r.addEventListener('click', (ev) => { const b = ev.target.closest('.rmrow'); if (b && $$('.irow', r).length > 1) b.closest('.irow').remove(); }); }, buttons: [{ label: 'Batal', cls: 'sec' }, { label: ic('truck') + ' Terbitkan', fn: async (r, close) => { const items = $$('.irow', r).map((x) => ({ kode_part: $('[name=kode_part]', x).value, qty: +$('[name=qty]', x).value })); const x = await API.send('sj.terbit', { id_site: $('[name=id_site]', r).value, yang_menyerahkan: $('[name=yang_menyerahkan]', r).value, items }, [['sj.list', {}], ['order.list', {}]]); close(); UI.toast('Surat Jalan ' + x.no_surat_jalan + ' terbit.'); Router.refresh(); W.HS.showSj(x.no_surat_jalan); } }] });
      }
    }
  };

  /** Pratinjau Surat Jalan A4 (logo PLN Services + 3 blok tanda tangan) + cetak + WA. */
  async function showSj(no) {
    let d; try { d = await Data.get('sj.detail', { no_surat_jalan: no }); } catch (e) { return UI.toast(e.message, 'bad'); }
    const s = d.surat, admin = role() === 'ADMIN', logo = (Sess.boot.setting.logo) || './assets/pln-services.png';
    const ttd = (j, n) => '<div><div>' + j + '</div><div class="sp"></div><div class="nm">' + esc(n || '(......................)') + '</div></div>';
    const doc = '<div class="sj-wrap"><div id="sjDoc">' + (s.status === 'Batal' ? '<div class="stamp">BATAL</div>' : '') + '<div class="kop"><img src="' + esc(logo) + '" alt="PLN Services"><div class="ti"><h2>' + esc(d.institusi) + '</h2><p>' + esc(d.alamat) + '</p></div><div class="jd">SURAT JALAN</div></div>' +
      '<div class="meta"><div>No. Surat Jalan<br>Tanggal<br>No. Order</div><div style="flex:1"><b>: ' + esc(s.no_surat_jalan) + '</b><br>: ' + fd(s.tanggal) + '<br>: ' + esc(s.id_order) + '</div><div>Asal<br>Tujuan<br>Pemohon</div><div style="flex:1.3">: ' + esc(s.asal) + '<br>: <b>' + esc(s.tujuan) + '</b><br>: ' + esc(s.pemohon) + '</div></div>' +
      '<table><thead><tr><th style="width:34px">No</th><th>Kode</th><th>Nama Sparepart</th><th>Tipe Mesin</th><th style="width:60px">Qty</th><th style="width:60px">Satuan</th></tr></thead><tbody>' + d.items.map((i, n) => '<tr><td style="text-align:center">' + (n + 1) + '</td><td>' + esc(i.kode_part) + '</td><td>' + esc(i.nama_part) + '</td><td>' + esc(i.tipe_nama) + '</td><td style="text-align:right">' + fmt(i.qty) + '</td><td>' + esc(i.satuan) + '</td></tr>').join('') + '</tbody></table>' +
      '<p style="margin-top:10px;font-size:11px">Barang tersebut di atas telah diterima dalam keadaan baik dan lengkap.' + (s.alasan_batal ? '<br><b>Dibatalkan:</b> ' + esc(s.alasan_batal) : '') + '</p><div class="ttd">' + ttd('Penerima', s.penerima) + ttd('Pengirim', s.pengirim) + ttd('Yang Menyerahkan', s.yang_menyerahkan) + '</div></div></div>';
    const lihat = role() === 'TAMU', B = [{ label: ic('printer') + ' Cetak / Simpan PDF', cls: '', fn: async () => { setTimeout(() => window.print(), 30); } }].concat(lihat ? [] : [{ label: ic('download') + ' PDF Drive', cls: 'sec', fn: async () => { const r = await API.call('sj.pdf', { no_surat_jalan: no }); if (!r.ok) throw new W.HS.ApiError(r.error.code, r.error.message); window.open(r.data.url, '_blank', 'noopener'); } }, { label: ic('message') + ' Kirim WhatsApp', cls: 'wa', fn: async () => waSj(no) }]);
    if (admin && s.status === 'Terbit') { B.push({ label: 'Ubah nama TTD', cls: 'sec', fn: async (r, close) => { const g = (l, v) => '<div class="fld"><label>' + l + '</label><input class="inp" name="' + l + '" value="' + esc(v) + '"></div>'; close(); UI.modal({ title: 'Nama pada blok tanda tangan', body: g('penerima', s.penerima) + g('pengirim', s.pengirim) + g('yang_menyerahkan', s.yang_menyerahkan), buttons: [{ label: 'Batal', cls: 'sec' }, { label: 'Simpan', fn: async (r2, c2) => { await API.send('sj.ttd', Object.assign({ no_surat_jalan: no }, UI.form(r2)), [['sj.list', {}]]); Data.bump(); c2(); showSj(no); } }] }); } }); B.push({ label: 'Batalkan SJ', cls: 'bad', fn: async (r, close) => { const a = await askText('Alasan pembatalan Surat Jalan', 'stok akan dikembalikan ke gudang'); if (!a) return; await API.send('sj.batal', { no_surat_jalan: no, alasan: a }, [['sj.list', {}], ['order.list', {}]]); UI.toast('Surat Jalan dibatalkan; stok dikembalikan.'); close(); Router.refresh(); } }); }
    UI.modal({ title: ic('truck') + ' ' + esc(no) + ' ' + UI.badge(s.status, OB.sj[s.status]), body: doc, wide: true, buttons: B, noFocus: true });
  }
  function waSj(no) {
    UI.modal({ title: ic('message') + ' Kirim Surat Jalan via WhatsApp', body: '<div class="fld"><label>Kirim ke</label><select class="inp" name="tujuan"><option value="both">Admin &amp; Manager</option><option value="admin">Admin Gudang saja</option><option value="manager">Manager saja</option><option value="site">Teknisi site tujuan</option></select></div><p class="muted">Pesan masuk antrean dan dikirim satu per satu (anti-blokir). Status tercatat di Log WA.</p>', buttons: [{ label: 'Batal', cls: 'sec' }, { label: ic('send') + ' Kirim', cls: 'wa', fn: async (r, close) => { const x = await API.send('wa.kirimSj', { no_surat_jalan: no, tujuan: $('[name=tujuan]', r).value }, [['sj.list', {}]]); close(); UI.toast(x.diantrekan + ' pesan WhatsApp diantrekan.'); Router.refresh(); } }] });
  }
  W.HS.showSj = showSj;

  /* ===================== APPROVAL ===================== */
  Pages.approval = {
    title: 'Approval',
    init: () => ({ st: 'MENUNGGU' }),
    q: () => [['approval.list', {}]],
    view(st, d) {
      const all = d[0], mgr = role() === 'MANAGER', rows = all.filter((a) => !st.st || a.status === st.st), n = all.filter((a) => a.status === 'MENUNGGU').length;
      const cols = [{ k: 'tanggal', t: 'Tanggal', f: (r) => fdt(r.tanggal) }, { k: 'nama_part', t: 'Sparepart', f: (r) => '<b>' + esc(r.nama_part) + '</b><br><small class="code muted">' + esc(r.kode_part) + '</small>' }, { k: 'saldo_sekarang', t: 'Saldo kini / Min.', n: 1, f: (r) => '<b style="color:' + (r.saldo_sekarang < r.batas ? 'var(--bad)' : 'var(--ok)') + '">' + fmt(r.saldo_sekarang) + '</b> / ' + r.batas + ' ' + esc(r.satuan) }, { k: 'tindakan', t: 'Usulan tindak lanjut' }, { k: 'pengaju', t: 'Diajukan oleh' }, { k: 'status', t: 'Status', f: (r) => UI.badge(r.status, OB.apr[r.status]) + (r.manager ? '<br><small class="muted">' + esc(r.manager) + (r.catatan ? ' — ' + esc(r.catatan) : '') + '</small>' : '') }];
      if (mgr) cols.push({ k: 'id_approval', t: 'Aksi', sort: false, f: (r) => r.status === 'MENUNGGU' ? '<button class="btn sm ok" data-act="setuju" data-id="' + esc(r.id_approval) + '">Setujui</button> <button class="btn sm bad" data-act="tolak" data-id="' + esc(r.id_approval) + '">Tolak</button>' : '' });
      return '<div class="stat"><div><small>Menunggu keputusan</small><b style="color:var(--warn)">' + n + '</b></div><div><small>Total tercatat</small><b>' + all.length + '</b></div></div><div style="margin-bottom:10px">' + pills([['MENUNGGU', 'Menunggu (' + n + ')'], ['', 'Semua'], ['DISETUJUI', 'Disetujui'], ['DITOLAK', 'Ditolak'], ['DITUTUP', 'Ditutup otomatis']], st.st, 'ast') + '</div>' +
        '<section class="panel nopad"><div class="ph">' + ic('verified') + ' Approval Stok Kritis (&lt; batas minimum)</div><div class="pb">' + Tbl.html('apr', { cols, rows, idKey: 'id_approval', pageSize: 25, sortK: 'tanggal', sortDir: -1, empty: 'Tidak ada approval pada filter ini.' }, st) + '</div></section>';
    },
    acts: {
      ast(el, e, st) { st.st = el.dataset.v; Router.refresh(); },
      setuju: (el) => putus(el.dataset.id, 'DISETUJUI'), tolak: (el) => putus(el.dataset.id, 'DITOLAK')
    }
  };
  function putus(id, k) {
    UI.modal({ title: (k === 'DISETUJUI' ? 'Setujui' : 'Tolak') + ' usulan tindak lanjut', body: '<div class="fld"><label>Catatan' + (k === 'DITOLAK' ? ' (wajib)' : ' (opsional)') + '</label><textarea class="inp" name="catatan" rows="3"></textarea></div>', buttons: [{ label: 'Batal', cls: 'sec' }, { label: k === 'DISETUJUI' ? 'Setujui' : 'Tolak', cls: k === 'DISETUJUI' ? 'ok' : 'bad', fn: async (r, close) => { await API.send('approval.putus', { id_approval: id, keputusan: k, catatan: $('[name=catatan]', r).value }, [['approval.list', {}]]); close(); UI.toast('Keputusan tersimpan: ' + k.toLowerCase() + '.'); Router.refresh(); } }] });
  }
})(window);
