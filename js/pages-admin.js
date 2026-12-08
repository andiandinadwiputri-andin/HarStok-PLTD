/* pages-admin.js — Master Data, Pengguna, Notifikasi & Kontak (antrean WA, blast, CRM, pengaturan & rahasia). */
(function (W) {
  'use strict';
  const { $, $$, esc, ic, fmt, fd, fdt, Data, API, UI, Pages, Router, Sess, Tbl } = W.HS;
  const role = () => Sess.me.role;
  const tabs = (list, cur, act) => '<div class="tabs">' + list.map((x) => '<button class="' + (cur === x[0] ? 'on' : '') + '" data-act="' + act + '" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
  const panel = (icon, title, body, right) => '<section class="panel nopad"><div class="ph">' + ic(icon) + ' ' + title + (right ? '<div class="r">' + right + '</div>' : '') + '</div><div class="pb">' + body + '</div></section>';
  const fld = (label, name, val, o) => { o = o || {}; return '<div class="fld"><label>' + label + '</label>' + (o.area ? '<textarea class="inp" name="' + name + '" rows="3">' + esc(val) + '</textarea>' : '<input class="inp" name="' + name + '" type="' + (o.type || 'text') + '" value="' + esc(val == null ? '' : val) + '"' + (o.dis ? ' disabled' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>') + '</div>'; };
  const sel = (label, name, opts, val) => '<div class="fld"><label>' + label + '</label><select class="inp" name="' + name + '">' + opts.map((o) => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></div>';
  const copyBtn = (txt) => '<button class="btn sm sec" type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'' + esc(txt) + '\');HS.UI.toast(\'Disalin.\')">' + ic('check') + ' Salin</button>';

  /* ===================== MASTER DATA ===================== */
  const AFTER_M = [['part.list', {}], ['meta.get', {}], ['stok.list', {}]];
  Pages.master = {
    title: 'Master Data',
    init: () => ({ tab: 'part', q: '' }),
    q: () => [['part.list', {}], ['meta.get', {}]],
    view(st, d) {
      const [parts, meta] = d, adm = role() === 'ADMIN', sites = meta.lokasi.filter((l) => l.jenis === 'Site PLTD');
      let body = '';
      if (st.tab === 'part') {
        const q = st.q.toLowerCase(), rows = parts.filter((p) => !q || (p.kode_part + ' ' + p.nama_part).toLowerCase().indexOf(q) >= 0);
        const cols = [{ k: 'kode_part', t: 'Kode', cls: 'code' }, { k: 'nama_part', t: 'Nama Sparepart', f: (r) => '<b>' + esc(r.nama_part) + '</b>' }, { k: 'kategori', t: 'Kategori' }, { k: 'tipe_nama', t: 'Tipe Mesin' }, { k: 'satuan', t: 'Satuan' }, { k: 'batas', t: 'Min.', n: 1 }, { k: 'saldo_gudang', t: 'Stok Gudang', n: 1 }, { k: 'aktif', t: 'Status', v: (r) => (r.aktif ? 1 : 0), f: (r) => r.aktif ? UI.badge('Aktif', 'ok') : UI.badge('Nonaktif') }];
        body = '<div class="bar" style="padding:10px 12px;margin:0"><div class="fld grow"><label>Cari</label><div class="sbox">' + ic('search') + '<input class="inp" id="mdQ" data-in="mdq" value="' + esc(st.q) + '" placeholder="kode / nama"></div></div>' + (adm ? '<div class="sp"><button class="btn" data-act="addPart">' + ic('plus') + ' Tambah Sparepart</button></div>' : '') + '</div>' + Tbl.html('part', { cols, rows, idKey: 'kode_part', rowAct: adm ? 'editPart' : '', pageSize: 25, sortK: 'kode_part' }, st);
      } else if (st.tab === 'tipe') {
        body = (adm ? '<div class="bar" style="padding:10px 12px;margin:0"><div class="sp"><button class="btn" data-act="addTipe">' + ic('plus') + ' Tambah Tipe Mesin</button></div></div>' : '') + Tbl.html('tipe', { cols: [{ k: 'id', t: 'ID', cls: 'code' }, { k: 'nama', t: 'Nama / Seri Mesin' }], rows: meta.tipe, idKey: 'id', rowAct: adm ? 'editTipe' : '', pageSize: 50 }, st);
      } else {
        body = (adm ? '<div class="bar" style="padding:10px 12px;margin:0"><div class="sp"><button class="btn" data-act="addLok">' + ic('plus') + ' Tambah Site PLTD</button></div></div>' : '') + Tbl.html('lok', { cols: [{ k: 'id', t: 'ID', cls: 'code' }, { k: 'nama', t: 'Nama Lokasi' }, { k: 'jenis', t: 'Jenis' }], rows: meta.lokasi, idKey: 'id', rowAct: adm ? 'editLok' : '', pageSize: 50 }, st);
      }
      return tabs([['part', 'Sparepart (' + parts.length + ')'], ['tipe', 'Tipe Mesin (' + meta.tipe.length + ')'], ['lok', 'Lokasi / Site (' + meta.lokasi.length + ')']], st.tab, 'mtab') + panel('database', 'Master Data' + (adm ? '' : ' — hanya lihat'), body);
    },
    acts: {
      mtab(el, e, st) { st.tab = el.dataset.v; Router.refresh(); }, mdq(el, e, st) { st.q = el.value; Router.refresh(); },
      addPart: () => partForm(null), editPart: (el) => partForm(Data.peek('part.list', {}).d.find((p) => p.kode_part === el.dataset.id)),
      addTipe: () => simple('Tipe Mesin', 'tipe.simpan', 'id_tipe', 'nama_tipe', null), editTipe: (el) => simple('Tipe Mesin', 'tipe.simpan', 'id_tipe', 'nama_tipe', Data.peek('meta.get', {}).d.tipe.find((t) => t.id === el.dataset.id)),
      addLok: () => simple('Site PLTD', 'lokasi.simpan', 'id_lokasi', 'nama_lokasi', null), editLok: (el) => { const l = Data.peek('meta.get', {}).d.lokasi.find((t) => t.id === el.dataset.id); if (l.jenis !== 'Site PLTD') return UI.toast('Gudang UL Kit tidak dapat diubah.', 'warn'); simple('Site PLTD', 'lokasi.simpan', 'id_lokasi', 'nama_lokasi', l); }
    }
  };
  function simple(label, act, kId, kNama, row) {
    UI.modal({ title: (row ? 'Ubah ' : 'Tambah ') + label, body: fld('ID (huruf besar, tanpa spasi)', kId, row ? row.id : '', { dis: !!row, ph: 'mis. MESIN-X' }) + fld('Nama', kNama, row ? row.nama : '') + (act === 'tipe.simpan' ? fld('Keterangan (opsional)', 'keterangan', '') : ''), buttons: [{ label: 'Batal', cls: 'sec' }, { label: ic('check') + ' Simpan', fn: async (r, close) => { const f = UI.form(r); if (row) f[kId] = row.id; await API.send(act, f, AFTER_M); close(); UI.toast('Tersimpan.'); Router.refresh(); } }] });
  }
  async function partForm(p) {
    const meta = await Data.get('meta.get', {}), edit = !!p;
    UI.modal({
      title: ic('inventory') + ' ' + (edit ? 'Ubah' : 'Tambah') + ' Sparepart', wide: true,
      body: '<div class="frow">' + fld('Kode part', 'kode_part', edit ? p.kode_part : '', { dis: edit, ph: 'mis. SP-FLT-021' }) + fld('Nama part', 'nama_part', edit ? p.nama_part : '') + sel('Kategori', 'kategori', meta.kategori.map((k) => [k, k]), edit ? p.kategori : 'Filter') + sel('Satuan', 'satuan', meta.satuan.map((k) => [k, k]), edit ? p.satuan : 'pcs') + fld('Batas minimum', 'batas_minimum', edit ? p.batas : 5, { type: 'number' }) + '</div><div class="fld"><label>Dipakai pada tipe mesin</label><div class="frow">' + meta.tipe.map((t) => '<label class="chk"><input type="checkbox" name="tm" value="' + esc(t.id) + '"' + (edit && p.tipe_mesin.indexOf(t.id) >= 0 ? ' checked' : '') + '>' + esc(t.nama) + '</label>').join('') + '</div></div><label class="chk"><input type="checkbox" name="aktif"' + (!edit || p.aktif ? ' checked' : '') + '> Aktif</label>',
      buttons: [{ label: 'Batal', cls: 'sec' }, { label: ic('check') + ' Simpan', fn: async (r, close) => { const f = UI.form(r); const tipe = $$('[name=tm]:checked', r).map((x) => x.value); await API.send('part.simpan', { kode_part: edit ? p.kode_part : f.kode_part, nama_part: f.nama_part, kategori: f.kategori, satuan: f.satuan, batas_minimum: +f.batas_minimum, tipe_mesin: tipe, aktif: f.aktif, ubah: edit }, AFTER_M); close(); UI.toast('Sparepart tersimpan.'); Router.refresh(); } }]
    });
  }

  /* ===================== PENGGUNA ===================== */
  Pages.pengguna = {
    title: 'Pengguna',
    init: () => ({ q: '' }),
    q: () => [['user.list', {}], ['meta.get', {}]],
    view(st, d) {
      const [users, meta] = d, q = st.q.toLowerCase(), rows = users.filter((u) => !q || (u.nama + ' ' + u.username + ' ' + u.email).toLowerCase().indexOf(q) >= 0);
      const NP = { TEKNISI: 'Teknisi Site', ADMIN: 'Admin Gudang', MANAGER: 'Manager', TAMU: 'Tamu (Hanya Lihat)' };
      const cols = [{ k: 'nama', t: 'Nama', f: (r) => '<b>' + esc(r.nama) + '</b><br><small class="muted">' + esc(r.email) + '</small>' }, { k: 'username', t: 'Username', cls: 'code' }, { k: 'peran', t: 'Peran', f: (r) => UI.badge(NP[r.peran] || r.peran, r.peran === 'MANAGER' ? 'pur' : r.peran === 'ADMIN' ? 'info' : 'warn') }, { k: 'lokasi', t: 'Lokasi' }, { k: 'no_wa', t: 'No. WA', cls: 'code' }, { k: 'aktif', t: 'Status', v: (r) => (r.aktif ? 1 : 0), f: (r) => r.aktif ? UI.badge('Aktif', 'ok') : UI.badge('Nonaktif', 'bad') }, { k: 'email', t: 'Aksi', sort: false, f: (r) => '<button class="btn sm sec" data-act="uedit" data-id="' + esc(r.email) + '">' + ic('edit') + ' Ubah</button> <button class="btn sm sec" data-act="ureset" data-id="' + esc(r.email) + '">' + ic('key') + ' Reset sandi</button>' }];
      return '<div class="bar"><div class="fld grow"><label>Cari</label><div class="sbox">' + ic('search') + '<input class="inp" id="uQ" data-in="uq" value="' + esc(st.q) + '" placeholder="nama / username / email"></div></div><div class="sp"><button class="btn" data-act="uadd">' + ic('plus') + ' Tambah Pengguna</button></div></div>' + panel('users', 'Pengguna & Hak Akses', Tbl.html('usr', { cols, rows, idKey: 'email', pageSize: 25, sortK: 'nama' }, st));
    },
    acts: {
      uq(el, e, st) { st.q = el.value; Router.refresh(); }, uadd: () => userForm(null), uedit: (el) => userForm(Data.peek('user.list', {}).d.find((u) => u.email === el.dataset.id)),
      async ureset(el) { if (!(await UI.confirm('Buat sandi baru untuk ' + el.dataset.id + '? Sesi aktifnya akan berakhir.', 'Reset sandi'))) return; const r = await UI.run(el, () => API.send('user.resetSandi', { email: el.dataset.id }, [['user.list', {}]])); if (r) sandiBaru(r.email, r.sandi_baru); }
    }
  };
  function sandiBaru(email, s) { UI.modal({ title: ic('key') + ' Sandi sementara', body: '<div class="alert warn">Catat sekarang — sandi ini hanya tampil sekali dan tidak dapat dilihat lagi.</div><dl class="kv"><dt>Pengguna</dt><dd>' + esc(email) + '</dd><dt>Sandi</dt><dd class="mono" style="font-size:18px">' + esc(s) + '</dd></dl>' + copyBtn(s), buttons: [{ label: 'Selesai' }], noFocus: true }); }
  async function userForm(u) {
    const meta = await Data.get('meta.get', {}), edit = !!u, sites = meta.lokasi.filter((l) => l.jenis === 'Site PLTD');
    UI.modal({
      title: ic('user') + ' ' + (edit ? 'Ubah' : 'Tambah') + ' Pengguna', wide: true,
      body: '<div class="frow">' + fld('Email', 'email', edit ? u.email : '', { dis: edit, type: 'email' }) + fld('Nama lengkap', 'nama', edit ? u.nama : '') + fld('Username (untuk masuk)', 'username', edit ? u.username : '', { ph: 'otomatis dari email' }) + sel('Peran', 'peran', [['TEKNISI', 'Teknisi Site'], ['ADMIN', 'Admin Gudang'], ['MANAGER', 'Manager'], ['TAMU', 'Tamu (hanya lihat)']], edit ? u.peran : 'TEKNISI') + sel('Site (untuk Teknisi)', 'id_lokasi', sites.map((s) => [s.id, s.nama]), edit ? u.id_lokasi : (sites[0] || {}).id) + fld('No. WhatsApp', 'no_wa', edit ? u.no_wa : '', { ph: '081234567890' }) + '</div><label class="chk"><input type="checkbox" name="aktif"' + (!edit || u.aktif ? ' checked' : '') + '> Aktif</label>' + (edit ? '' : '<p class="muted">Sandi acak dibuat otomatis dan ditampilkan sekali setelah disimpan.</p>'),
      buttons: [{ label: 'Batal', cls: 'sec' }, { label: ic('check') + ' Simpan', fn: async (r, close) => { const f = UI.form(r); const x = await API.send('user.simpan', { email: edit ? u.email : f.email, nama: f.nama, username: f.username, peran: f.peran, id_lokasi: f.peran === 'TEKNISI' ? f.id_lokasi : '', no_wa: f.no_wa, aktif: f.aktif, ubah: edit }, [['user.list', {}]]); close(); UI.toast('Pengguna tersimpan.'); Router.refresh(); if (x.sandi_baru) sandiBaru(x.email, x.sandi_baru); } }]
    });
  }

  /* ===================== NOTIFIKASI & KONTAK (CRM) ===================== */
  const AFTER_N = [['notif.antrean', {}], ['crm.list', {}], ['pengaturan.get', {}]];
  Pages.notifikasi = {
    title: 'Notifikasi & Kontak',
    init: () => ({ tab: 'antrean', q: '', segmen: '' }),
    q: () => [['notif.antrean', {}], ['crm.list', {}], ['pengaturan.get', {}]],
    view(st, d) {
      const [an, crm, pg] = d, mgr = role() === 'MANAGER';
      const wa = pg.wa_aktif ? UI.badge('WhatsApp aktif', 'ok') : UI.badge('WhatsApp belum aktif', 'warn');
      let body = '';
      if (st.tab === 'antrean') {
        const h = an.hitung, cols = [{ k: 'dibuat', t: 'Waktu', f: (r) => fdt(r.dibuat) }, { k: 'kanal', t: 'Kanal' }, { k: 'nama', t: 'Penerima', f: (r) => esc(r.nama) + '<br><small class="muted code">' + esc(r.tujuan) + '</small>' }, { k: 'event', t: 'Kejadian' }, { k: 'status', t: 'Status', f: (r) => UI.badge(r.status, r.status === 'Terkirim' ? 'ok' : r.status === 'Gagal' ? 'bad' : r.status === 'Antri' ? 'warn' : '') }, { k: 'percobaan', t: 'Coba', n: 1 }, { k: 'respon', t: 'Respon' }];
        body = '<div class="bar" style="padding:10px 12px;margin:0">' + wa + '<div class="stat" style="margin:0;flex:1;grid-template-columns:repeat(4,1fr)"><div><small>Antri</small><b>' + (h.Antri || 0) + '</b></div><div><small>Terkirim</small><b style="color:var(--ok)">' + (h.Terkirim || 0) + '</b></div><div><small>Gagal</small><b style="color:var(--bad)">' + (h.Gagal || 0) + '</b></div><div><small>Dibatalkan</small><b>' + (h.Batal || 0) + '</b></div></div><div class="sp"><button class="btn sec" data-act="kuras">' + ic('send') + ' Proses antrean</button><button class="btn sec" data-act="ulang">' + ic('refresh') + ' Kirim ulang yang gagal</button></div></div>' + Tbl.html('ant', { cols, rows: an.daftar, idKey: 'id', pageSize: 15, empty: 'Antrean kosong.' }, st);
      } else if (st.tab === 'blast') {
        const segs = ['Semua'].concat(Object.keys(crm.segmen));
        const cols = [{ k: 'tanggal', t: 'Tanggal', f: (r) => fdt(r.tanggal) }, { k: 'judul', t: 'Judul', f: (r) => '<b>' + esc(r.judul) + '</b>' }, { k: 'sasaran', t: 'Sasaran' }, { k: 'total', t: 'Progres', n: 1, f: (r) => r.terkirim + r.gagal + ' / ' + r.total + (r.gagal ? ' <small style="color:var(--bad)">(' + r.gagal + ' gagal)</small>' : '') }, { k: 'status', t: 'Status', f: (r) => UI.badge(r.status, r.status === 'Selesai' ? 'ok' : r.status === 'Berjalan' ? 'info' : '') }, { k: 'blast_id', t: '', sort: false, f: (r) => r.status === 'Berjalan' ? '<button class="btn sm bad" data-act="bstop" data-id="' + esc(r.blast_id) + '">Hentikan</button>' : '' }];
        body = '<div style="padding:12px;display:grid;gap:10px;border-bottom:1px solid var(--bd)"><div class="frow">' + fld('Judul blast', 'bjudul', '') + sel('Segmen sasaran', 'bsegmen', segs.map((s) => [s, s + (crm.segmen[s] ? ' (' + crm.segmen[s] + ')' : '')]), 'Semua') + fld('Tag (opsional)', 'btag', '', { ph: 'mis. Sei Raya' }) + '</div><div class="fld"><label>Pesan — gunakan {nama} untuk menyapa; kontak yang opt-out otomatis dikeluarkan</label><textarea class="inp" id="bpesan" rows="3" placeholder="Halo {nama}, …"></textarea></div><div><button class="btn wa" data-act="bkirim">' + ic('send') + ' Buat Blast</button> <span class="muted">Dikirim bertahap (batch ' + esc(pg.nilai.BLAST_BATCH) + ', jeda ' + esc(pg.nilai.BLAST_JEDA) + ' dtk) agar nomor aman.</span></div></div>' + Tbl.html('bl', { cols, rows: an.blast, idKey: 'blast_id', pageSize: 10, empty: 'Belum ada blast.' }, st);
      } else if (st.tab === 'kontak') {
        const q = st.q.toLowerCase(), rows = crm.rows.filter((k) => (!st.segmen || k.segmen === st.segmen) && (!q || (k.nama + ' ' + k.no_wa + ' ' + k.email + ' ' + k.tag).toLowerCase().indexOf(q) >= 0));
        const cols = [{ k: 'nama', t: 'Nama', f: (r) => '<b>' + esc(r.nama) + '</b><br><small class="muted">' + esc(r.email) + '</small>' }, { k: 'no_wa', t: 'No. WA', cls: 'code' }, { k: 'segmen', t: 'Segmen' }, { k: 'tag', t: 'Tag' }, { k: 'status_wa', t: 'Status WA', f: (r) => r.status_wa ? UI.badge(r.status_wa, r.status_wa === 'Terdaftar' ? 'ok' : 'bad') : '<span class="muted">belum dicek</span>' }, { k: 'opt_out', t: 'Opt-out', v: (r) => (r.opt_out ? 1 : 0), f: (r) => r.opt_out ? UI.badge('YA', 'bad') : '<span class="muted">–</span>' }, { k: 'jumlah_pesan', t: 'Pesan', n: 1 }];
        body = '<div class="bar" style="padding:10px 12px;margin:0"><div class="fld grow"><label>Cari</label><div class="sbox">' + ic('search') + '<input class="inp" id="kQ" data-in="kq" value="' + esc(st.q) + '" placeholder="nama / WA / tag"></div></div>' + sel('Segmen', 'ksegmen', [['', 'Semua segmen']].concat(Object.keys(crm.segmen).map((s) => [s, s + ' (' + crm.segmen[s] + ')'])), st.segmen).replace('<select class="inp"', '<select class="inp" data-ch="kseg"') + '<div class="sp"><button class="btn sec" data-act="ksync">' + ic('refresh') + ' Sinkron dari Pengguna</button><button class="btn sec" data-act="kcek">' + ic('check') + ' Cek nomor WA</button><button class="btn" data-act="kadd">' + ic('plus') + ' Tambah Kontak</button></div></div>' + Tbl.html('ktk', { cols, rows, idKey: 'kontak_id', rowAct: 'kedit', pageSize: 20, sortK: 'nama', empty: 'Belum ada kontak. Klik “Sinkron dari Pengguna”.' }, st);
      } else {
        const n = pg.nilai, sw = (k, l) => '<label class="chk" style="justify-content:space-between"><span>' + l + '</span><span class="sw"><input type="checkbox" name="' + k + '" ' + (n[k] === 'ya' ? 'checked' : '') + (mgr ? '' : ' disabled') + '><span></span></span></label>';
        const mx = '<table class="t"><thead><tr><th>Kejadian</th><th class="center">WhatsApp</th><th class="center">Email</th></tr></thead><tbody>' + pg.matriks.map((m) => '<tr><td>' + esc(m.label) + '</td><td class="center"><input type="checkbox" data-mx="' + m.event + '" data-k="wa" ' + (m.wa ? 'checked' : '') + (mgr ? '' : ' disabled') + '></td><td class="center"><input type="checkbox" data-mx="' + m.event + '" data-k="email" ' + (m.email ? 'checked' : '') + (mgr ? '' : ' disabled') + '></td></tr>').join('') + '</tbody></table>';
        const rh = (k, l) => { const r = pg.rahasia[k]; return '<div class="fld"><label>' + l + ' ' + (r.ada ? UI.badge('tersimpan: ' + r.tersamar, 'ok') : UI.badge('belum diisi', 'warn')) + '</label><div style="display:flex;gap:6px"><input class="inp" type="password" autocomplete="off" name="' + k + '" placeholder="' + (r.ada ? 'kosongkan = tidak diubah' : 'tempel di sini') + '"' + (mgr ? '' : ' disabled') + '>' + (mgr && r.ada ? '<button class="btn sm bad" data-act="rhapus" data-k="' + k + '">Hapus</button>' : '') + '</div></div>'; };
        body = '<div style="padding:12px;display:grid;gap:14px"><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))"><div class="panel"><div class="ph">' + ic('settings') + ' Pengaturan Umum</div><div class="pb" id="pgUmum" style="display:grid;gap:10px">' + sw('NOTIF_WA_AKTIF', 'Saklar utama WhatsApp') + sw('NOTIF_EMAIL_AKTIF', 'Saklar utama Email') + sw('ORDER_BLOK_LEBIH_STOK', 'Order tidak boleh melebihi stok gudang') + sw('TAMU_PUBLIK', 'Izinkan masuk sebagai tamu (hanya lihat)') + ['NAMA_INSTITUSI', 'ALAMAT_INSTITUSI', 'TAGLINE', 'APP_URL', 'LOGO_URL', 'PREFIX_SJ', 'BATAS_KRITIS', 'BLAST_BATCH', 'BLAST_JEDA'].map((k) => fld(k.replace(/_/g, ' ').toLowerCase(), k, n[k], { dis: !mgr })).join('') + (mgr ? '<button class="btn" data-act="psimpan">' + ic('check') + ' Simpan pengaturan</button>' : '<p class="muted">Hanya Manager yang dapat mengubah pengaturan.</p>') + '</div></div><div style="display:grid;gap:12px;align-content:start"><div class="panel"><div class="ph">' + ic('bell') + ' Matriks Notifikasi per Kejadian</div><div class="pb nopad" style="padding:0">' + mx + '</div></div><div class="panel"><div class="ph">' + ic('key') + ' Rahasia (Script Properties)</div><div class="pb" id="pgRahasia" style="display:grid;gap:10px"><div class="alert info">Nilai disimpan hanya di server (Script Properties) dan tidak pernah dikirim kembali ke browser.</div>' + rh('FONNTE_TOKEN', 'Token Fonnte (WhatsApp)') + rh('GOOGLE_CLIENT_ID', 'Google Client ID (login Google, opsional)') + (mgr ? '<button class="btn" data-act="rsimpan">' + ic('check') + ' Simpan rahasia</button>' : '') + '</div></div></div></div></div>';
      }
      return tabs([['antrean', 'Antrean WA'], ['blast', 'Blast WA'], ['kontak', 'Kontak CRM (' + Object.keys(crm.segmen).reduce((a, k) => a + crm.segmen[k], 0) + ')'], ['set', 'Pengaturan']], st.tab, 'ntab') + panel('bell', 'Notifikasi & Kontak', body);
    },
    acts: {
      ntab(el, e, st) { st.tab = el.dataset.v; Router.refresh(); }, kq(el, e, st) { st.q = el.value; Router.refresh(); }, kseg(el, e, st) { st.segmen = el.value; Router.refresh(); },
      kuras: (el) => UI.run(el, async () => { await API.call('notif.kuras', {}, { read: false }); Data.bump(); Router.refresh(); }, 'Antrean diproses.'),
      ulang: (el) => UI.run(el, async () => { const r = await API.send('notif.kirimUlang', {}, AFTER_N); Router.refresh(); UI.toast(r.diantrekan + ' pesan diantrekan ulang.'); }),
      bstop: (el) => UI.run(el, async () => { await API.send('blast.stop', { blast_id: el.dataset.id }, AFTER_N); Router.refresh(); }, 'Blast dihentikan.'),
      bkirim: (el, e, st) => UI.run(el, async () => { const r = await API.send('blast.buat', { judul: $('[name=bjudul]').value, pesan: $('#bpesan').value, segmen: $('[name=bsegmen]').value, tag: $('[name=btag]').value }, AFTER_N); Router.refresh(); UI.toast('Blast ' + r.blast_id + ' dibuat untuk ' + r.total + ' penerima.'); }),
      ksync: (el) => UI.run(el, async () => { const r = await API.send('crm.sync', {}, AFTER_N); Router.refresh(); UI.toast(r.baru + ' kontak baru, ' + r.diperbarui + ' diperbarui.'); }),
      kcek: (el) => UI.run(el, async () => { const r = await API.call('crm.cekWA', {}, { read: false }); if (!r.ok) throw new W.HS.ApiError(r.error.code, r.error.message); Data.bump(); Router.refresh(); UI.toast(r.data.dicek + ' nomor dicek.'); }),
      kadd: () => kontakForm(null), kedit: (el) => kontakForm(Data.peek('crm.list', {}).d.rows.find((k) => k.kontak_id === el.dataset.id)),
      psimpan: (el) => UI.run(el, async () => { const nilai = {}; $$('#pgUmum [name]').forEach((i) => { nilai[i.name] = i.type === 'checkbox' ? (i.checked ? 'ya' : 'tidak') : i.value; }); const mx = {}; $$('[data-mx]').forEach((i) => { const o = mx[i.dataset.mx] = mx[i.dataset.mx] || { event: i.dataset.mx }; o[i.dataset.k] = i.checked; }); await API.send('pengaturan.simpan', { nilai, matriks: Object.keys(mx).map((k) => mx[k]) }, AFTER_N); Router.refresh(); }, 'Pengaturan tersimpan.'),
      rsimpan: (el) => UI.run(el, async () => { const nilai = {}; $$('#pgRahasia input[name]').forEach((i) => { if (i.value.trim()) nilai[i.name] = i.value.trim(); }); if (!Object.keys(nilai).length) return UI.toast('Tidak ada isian baru.', 'warn'); await API.send('pengaturan.rahasia', { nilai }, AFTER_N); Router.refresh(); UI.toast('Rahasia tersimpan di server.'); }),
      async rhapus(el) { if (!(await UI.confirm('Hapus ' + el.dataset.k + ' dari server?', 'Hapus', 'bad'))) return; await UI.run(el, async () => { await API.send('pengaturan.rahasia', { nilai: { [el.dataset.k]: '__HAPUS__' } }, AFTER_N); Router.refresh(); }, 'Dihapus.'); }
    }
  };
  async function kontakForm(k) {
    const edit = !!k, his = edit ? await Data.get('crm.interaksi', { kontak_id: k.kontak_id }).catch(() => []) : [];
    UI.modal({
      title: ic('users') + ' ' + (edit ? 'Ubah' : 'Tambah') + ' Kontak', wide: true,
      body: '<div class="frow">' + fld('Nama', 'nama', edit ? k.nama : '') + fld('No. WhatsApp', 'no_wa', edit ? k.no_wa : '', { ph: '081234567890' }) + fld('Email', 'email', edit ? k.email : '') + fld('Segmen', 'segmen', edit ? k.segmen : 'Eksternal') + fld('Tag (pisah koma)', 'tag', edit ? k.tag : '') + '</div>' + fld('Catatan', 'catatan', edit ? k.catatan : '', { area: 1 }) + '<label class="chk"><input type="checkbox" name="opt_out"' + (edit && k.opt_out ? ' checked' : '') + '> Opt-out (tidak menerima blast/broadcast)</label>' +
        (edit ? '<div class="fld"><label>Riwayat interaksi</label>' + (his.length ? '<div class="part-pick" style="max-height:140px">' + his.map((h) => '<div class="part-row"><div class="nm">' + esc(h.ringkasan) + '<small>' + esc(h.kanal) + ' · ' + esc(h.oleh) + ' · ' + fdt(h.tanggal) + '</small></div></div>').join('') + '</div>' : '<div class="muted">Belum ada.</div>') + '<div style="display:flex;gap:6px;margin-top:6px"><input class="inp" id="catI" placeholder="Catat interaksi (telepon, kunjungan…)"><button type="button" class="btn sec" id="catB">Catat</button></div></div>' : ''),
      onMount: (r) => { const b = $('#catB', r); if (b) b.onclick = () => UI.run(b, async () => { await API.send('crm.catat', { kontak_id: k.kontak_id, ringkasan: $('#catI', r).value, kanal: 'Catatan' }, AFTER_N); $('#catI', r).value = ''; UI.toast('Dicatat.'); }); },
      buttons: [].concat(edit ? [{ label: ic('trash') + ' Hapus', cls: 'bad', fn: async (r, close) => { if (!(await UI.confirm('Hapus kontak ' + k.nama + '?', 'Hapus', 'bad'))) return; await API.send('crm.hapus', { kontak_id: k.kontak_id }, AFTER_N); close(); Router.refresh(); } }] : [], [{ label: 'Batal', cls: 'sec' }, { label: ic('check') + ' Simpan', fn: async (r, close) => { const f = UI.form(r); await API.send('crm.simpan', { kontak_id: edit ? k.kontak_id : '', nama: f.nama, no_wa: f.no_wa, email: f.email, segmen: f.segmen, tag: f.tag, catatan: f.catatan, opt_out: f.opt_out }, AFTER_N); close(); UI.toast('Kontak tersimpan.'); Router.refresh(); } }])
    });
  }
})(window);
