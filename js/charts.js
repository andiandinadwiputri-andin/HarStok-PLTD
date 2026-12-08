/* charts.js — grafik SVG buatan sendiri (tanpa CDN), gaya mengikuti referensi Sales MIS Dashboard. */
(function (W) {
  'use strict';
  const { esc, fmt } = W.HS;
  const PAL = ['#2F80ED', '#27AE60', '#9B51E0', '#F2C94C', '#F2994A', '#17B3A6', '#E74C3C'];
  const AX = '#8AA0B8', GR = '#DCE7F3', TX = '#0D2B52';
  const cut = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  function wrap2(s, n) {
    s = String(s == null ? '' : s); if (s.length <= n) return [s];
    const w = s.split(' '); let a = '', i = 0; while (i < w.length && (a + ' ' + w[i]).trim().length <= n) { a = (a + ' ' + w[i]).trim(); i++; }
    if (!a) { a = s.slice(0, n); return [a, cut(s.slice(n), n)]; }
    return [a, cut(w.slice(i).join(' '), n)];
  }
  function nice(max) {
    if (max <= 0) return { max: 4, step: 1 };
    const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag, nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    const step = nf * mag; return { max: Math.ceil(max / step) * step, step };
  }
  const svg = (w, h, inner, label) => '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label || 'grafik') + '" font-family="Inter,system-ui,sans-serif">' + inner + '</svg>';
  const none = (m) => '<div class="empty">' + esc(m || 'Belum ada data pada periode ini.') + '</div>';

  /** Batang vertikal + sumbu Y + label nilai (Region-wise Sales). */
  function barV(data, o) {
    o = o || {}; if (!data.length) return none();
    const W_ = 380, H = o.h || 244, L = 44, R = 10, T = 22, B = 52, iw = W_ - L - R, ih = H - T - B;
    const mx = nice(Math.max.apply(null, data.map((d) => d.value))), slot = iw / data.length, bw = Math.min(46, slot * 0.5);
    let g = '';
    for (let v = 0; v <= mx.max + 0.001; v += mx.step) { const y = T + ih - (v / mx.max) * ih; g += '<line x1="' + L + '" x2="' + (W_ - R) + '" y1="' + y + '" y2="' + y + '" stroke="' + GR + '" stroke-dasharray="' + (v ? '3 3' : '0') + '"/><text x="' + (L - 6) + '" y="' + (y + 3.5) + '" font-size="10" text-anchor="end" fill="' + AX + '">' + fmt(v) + '</text>'; }
    data.forEach((d, i) => {
      const x = L + slot * i + (slot - bw) / 2, hh = (d.value / mx.max) * ih, y = T + ih - hh, cx = x + bw / 2;
      g += '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + Math.max(hh, 0) + '" rx="2" fill="' + (o.color || PAL[0]) + '"><title>' + esc(d.label) + ': ' + fmt(d.value) + '</title></rect>';
      g += '<text x="' + cx + '" y="' + (y - 5) + '" font-size="10.5" font-weight="700" text-anchor="middle" fill="' + TX + '">' + fmt(d.value) + '</text>';
      const ls = wrap2(d.label, data.length > 4 ? 11 : 14);
      g += '<text x="' + cx + '" y="' + (T + ih + 14) + '" font-size="10" text-anchor="middle" fill="#3b516b"><title>' + esc(d.label) + '</title>' + ls.map((t, k) => '<tspan x="' + cx + '" dy="' + (k ? 11 : 0) + '">' + esc(t) + '</tspan>').join('') + '</text>';
    });
    g += '<rect x="' + (W_ / 2 - 36) + '" y="' + (H - 12) + '" width="8" height="8" fill="' + (o.color || PAL[0]) + '"/><text x="' + (W_ / 2 - 24) + '" y="' + (H - 4.5) + '" font-size="10" fill="' + AX + '">' + esc(o.legend || 'Total') + '</text>';
    return svg(W_, H, g, o.label);
  }

  /** Batang horizontal + label nilai di ujung (Product-wise Sales). */
  function barH(data, o) {
    o = o || {}; if (!data.length) return none();
    const W_ = 380, rowH = 30, T = 8, B = 44, Lm = 128, R = 36, H = T + B + rowH * data.length, iw = W_ - Lm - R;
    const mx = nice(Math.max.apply(null, data.map((d) => d.value))); let g = '';
    for (let v = 0; v <= mx.max + 0.001; v += mx.step) { const x = Lm + (v / mx.max) * iw; g += '<line x1="' + x + '" x2="' + x + '" y1="' + T + '" y2="' + (T + rowH * data.length) + '" stroke="' + GR + '" stroke-dasharray="' + (v ? '3 3' : '0') + '"/><text x="' + x + '" y="' + (T + rowH * data.length + 14) + '" font-size="10" text-anchor="middle" fill="' + AX + '">' + fmt(v) + '</text>'; }
    data.forEach((d, i) => {
      const y = T + i * rowH + 5, w = (d.value / mx.max) * iw;
      g += '<text x="' + (Lm - 7) + '" y="' + (y + 12) + '" font-size="10.5" text-anchor="end" fill="#3b516b">' + esc(cut(d.label, 23)) + '</text><rect x="' + Lm + '" y="' + y + '" width="' + Math.max(w, 1) + '" height="18" rx="2" fill="' + (o.color || PAL[0]) + '"><title>' + esc(d.label) + ': ' + fmt(d.value) + '</title></rect><text x="' + (Lm + w + 5) + '" y="' + (y + 13) + '" font-size="10.5" font-weight="700" fill="' + TX + '">' + fmt(d.value) + '</text>';
    });
    g += '<rect x="' + (W_ / 2 - 30) + '" y="' + (H - 12) + '" width="8" height="8" fill="' + (o.color || PAL[0]) + '"/><text x="' + (W_ / 2 - 18) + '" y="' + (H - 4.5) + '" font-size="10" fill="' + AX + '">' + esc(o.legend || 'Total') + '</text>';
    return svg(W_, H, g, o.label);
  }

  /** Donut dengan persen pada segmen + total di tengah + legenda kanan (Profit by Product). */
  function donut(data, total, o) {
    o = o || {}; if (!data.length) return none();
    const S = 210, c = S / 2, R1 = 96, R0 = 54, sum = data.reduce((a, d) => a + d.value, 0) || 1; let a0 = -Math.PI / 2, g = '';
    const pt = (r, a) => [c + r * Math.cos(a), c + r * Math.sin(a)];
    data.forEach((d, i) => {
      const frac = d.value / sum, a1 = a0 + frac * Math.PI * 2 - (data.length === 1 ? 0.0001 : 0), large = frac > 0.5 ? 1 : 0;
      const p1 = pt(R1, a0), p2 = pt(R1, a1), p3 = pt(R0, a1), p4 = pt(R0, a0), col = PAL[i % PAL.length];
      g += '<path d="M' + p1 + ' A' + R1 + ' ' + R1 + ' 0 ' + large + ' 1 ' + p2 + ' L' + p3 + ' A' + R0 + ' ' + R0 + ' 0 ' + large + ' 0 ' + p4 + ' Z" fill="' + col + '" stroke="#fff" stroke-width="1.5"><title>' + esc(d.label) + ': ' + fmt(d.value) + ' (' + (d.persen != null ? d.persen : Math.round(frac * 1000) / 10) + '%)</title></path>';
      if (frac >= 0.06) { const m = pt((R0 + R1) / 2, (a0 + a1) / 2); g += '<text x="' + m[0] + '" y="' + (m[1] + 3.5) + '" font-size="10" font-weight="700" text-anchor="middle" fill="#fff">' + (d.persen != null ? d.persen : Math.round(frac * 1000) / 10) + '%</text>'; }
      a0 = a1;
    });
    g += '<text x="' + c + '" y="' + (c - 12) + '" font-size="10" text-anchor="middle" fill="' + AX + '">' + esc(o.centerLabel || 'Total') + '</text><text x="' + c + '" y="' + (c + 7) + '" font-size="19" font-weight="800" text-anchor="middle" fill="' + TX + '">' + fmt(total) + '</text><text x="' + c + '" y="' + (c + 22) + '" font-size="10" text-anchor="middle" fill="' + AX + '">(100%)</text>';
    const leg = '<div class="legend col">' + data.map((d, i) => '<span><i style="background:' + PAL[i % PAL.length] + '"></i>' + esc(cut(d.label, 16)) + '<b>' + (d.persen != null ? d.persen : Math.round(d.value / sum * 1000) / 10) + '%</b></span>').join('') + '</div>';
    return '<div class="donutwrap"><div class="chartbox">' + svg(S, S, g, o.label || 'donut') + '</div>' + leg + '</div>';
  }

  /** Batang horizontal berkelompok N seri (Salesperson-wise Performance). */
  function groupH(rows, series, o) {
    o = o || {}; if (!rows.length) return none();
    const W_ = 400, barH_ = 12, gap = 2, gpad = 12, grp = series.length * (barH_ + gap) + gpad, T = 6, B = 26, Lm = 70, R = 40, H = T + B + grp * rows.length, iw = W_ - Lm - R;
    const mx = nice(Math.max.apply(null, rows.map((r) => Math.max.apply(null, series.map((s) => r[s.k] || 0)))));
    let g = '';
    for (let v = 0; v <= mx.max + 0.001; v += mx.step) { const x = Lm + (v / mx.max) * iw; g += '<line x1="' + x + '" x2="' + x + '" y1="' + T + '" y2="' + (T + grp * rows.length) + '" stroke="' + GR + '" stroke-dasharray="' + (v ? '3 3' : '0') + '"/><text x="' + x + '" y="' + (T + grp * rows.length + 13) + '" font-size="9.5" text-anchor="middle" fill="' + AX + '">' + fmt(v) + '</text>'; }
    rows.forEach((r, i) => {
      const y0 = T + i * grp + gpad / 2; g += '<text x="' + (Lm - 7) + '" y="' + (y0 + (grp - gpad) / 2 + 3) + '" font-size="10.5" font-weight="600" text-anchor="end" fill="' + TX + '">' + esc(cut(r.label, 12)) + '</text>';
      series.forEach((s, j) => { const w = ((r[s.k] || 0) / mx.max) * iw, y = y0 + j * (barH_ + gap); g += '<rect x="' + Lm + '" y="' + y + '" width="' + Math.max(w, 0) + '" height="' + barH_ + '" rx="1.5" fill="' + s.c + '"><title>' + esc(r.label) + ' · ' + esc(s.n) + ': ' + fmt(r[s.k] || 0) + '</title></rect><text x="' + (Lm + w + 4) + '" y="' + (y + 9.5) + '" font-size="9.5" fill="' + TX + '">' + fmt(r[s.k] || 0) + '</text>'; });
    });
    return svg(W_, H, g, o.label) + '<div class="legend" style="justify-content:flex-end;margin-top:2px">' + series.map((s) => '<span><i style="background:' + s.c + '"></i>' + esc(s.n) + '</span>').join('') + '</div>';
  }

  /** Dua kolom besar berdampingan (Total Sales vs Target). */
  function colPair(a, b, o) {
    o = o || {}; const W_ = 330, H = 236, L = 56, T = 24, Bm = 52, ih = H - T - Bm, iw = W_ - L - 10;
    const mx = nice(Math.max(a.value, b.value, 1)); let g = '';
    for (let v = 0; v <= mx.max + 0.001; v += mx.step) { const y = T + ih - (v / mx.max) * ih; g += '<line x1="' + L + '" x2="' + (W_ - 10) + '" y1="' + y + '" y2="' + y + '" stroke="' + GR + '" stroke-dasharray="' + (v ? '3 3' : '0') + '"/><text x="' + (L - 6) + '" y="' + (y + 3.5) + '" font-size="10" text-anchor="end" fill="' + AX + '">' + fmt(v) + '</text>'; }
    const bw = 62, x1 = L + iw * 0.24 - bw / 2 + 6, x2 = L + iw * 0.7 - bw / 2;
    [[a, x1], [b, x2]].forEach((p) => { const hh = (p[0].value / mx.max) * ih, y = T + ih - hh; g += '<rect x="' + p[1] + '" y="' + y + '" width="' + bw + '" height="' + hh + '" rx="2" fill="' + p[0].color + '"><title>' + esc(p[0].label) + ': ' + fmt(p[0].value) + '</title></rect><text x="' + (p[1] + bw / 2) + '" y="' + (y - 6) + '" font-size="11.5" font-weight="800" text-anchor="middle" fill="' + TX + '">' + fmt(p[0].value) + '</text>'; });
    g += '<text x="' + (L + iw / 2) + '" y="' + (T + ih + 16) + '" font-size="11" text-anchor="middle" fill="#3b516b">' + esc(o.cat || 'Total') + '</text>';
    return svg(W_, H, g, o.label) + '<div class="legend" style="justify-content:center">' + [a, b].map((s) => '<span><i style="background:' + s.color + '"></i>' + esc(s.label) + '</span>').join('') + '</div>';
  }

  /** Batang (keluar) + garis (masuk) per periode — laporan. */
  function trend(data, o) {
    o = o || {}; if (!data.length) return none();
    const W_ = 760, H = 270, L = 48, R = 14, T = 20, B = 46, iw = W_ - L - R, ih = H - T - B;
    const mx = nice(Math.max.apply(null, data.map((d) => Math.max(d.keluar, d.masuk)))), slot = iw / data.length, bw = Math.max(4, Math.min(34, slot * 0.55)), every = Math.ceil(data.length / 15);
    let g = '', line = '';
    for (let v = 0; v <= mx.max + 0.001; v += mx.step) { const y = T + ih - (v / mx.max) * ih; g += '<line x1="' + L + '" x2="' + (W_ - R) + '" y1="' + y + '" y2="' + y + '" stroke="' + GR + '" stroke-dasharray="' + (v ? '3 3' : '0') + '"/><text x="' + (L - 6) + '" y="' + (y + 3.5) + '" font-size="10" text-anchor="end" fill="' + AX + '">' + fmt(v) + '</text>'; }
    data.forEach((d, i) => {
      const cx = L + slot * i + slot / 2, hh = (d.keluar / mx.max) * ih, y = T + ih - hh;
      g += '<rect x="' + (cx - bw / 2) + '" y="' + y + '" width="' + bw + '" height="' + hh + '" rx="2" fill="' + PAL[0] + '"><title>' + esc(d.label) + ' · Pemakaian: ' + fmt(d.keluar) + ' · Masuk: ' + fmt(d.masuk) + '</title></rect>';
      if (data.length <= 14 && d.keluar) g += '<text x="' + cx + '" y="' + (y - 4) + '" font-size="9.5" font-weight="700" text-anchor="middle" fill="' + TX + '">' + fmt(d.keluar) + '</text>';
      const ym = T + ih - (d.masuk / mx.max) * ih; line += (i ? 'L' : 'M') + cx + ' ' + ym + ' ';
      g += '<circle cx="' + cx + '" cy="' + ym + '" r="3" fill="' + PAL[1] + '"/>';
      if (i % every === 0) g += '<text x="' + cx + '" y="' + (T + ih + 15) + '" font-size="10" text-anchor="middle" fill="#3b516b">' + esc(d.label) + '</text>';
    });
    g += '<path d="' + line + '" fill="none" stroke="' + PAL[1] + '" stroke-width="2.2"/>';
    return svg(W_, H, g, o.label || 'tren pemakaian') + '<div class="legend" style="justify-content:center"><span><i style="background:' + PAL[0] + '"></i>Barang keluar (pemakaian)</span><span><i style="background:' + PAL[1] + '"></i>Barang masuk</span></div>';
  }

  W.HS.Charts = { barV, barH, donut, groupH, colPair, trend, PAL, none };
})(window);
