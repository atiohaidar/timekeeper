/* Logika murni: waktu, jadwal, pembaca tabel. Tidak menyentuh halaman, jadi bisa dites dengan Node. */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Core = m; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MENIT = 60000, HARI = 1440;
  let seq = 0;
  const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);
  const p2 = n => String(n).padStart(2, '0');
  const lt = m => Math.floor(m + 1e-6); // menit yang tampil di layar; semua selisih memakai ini
  const jam = m => { m = Math.floor(m + 1e-6); m = ((m % HARI) + HARI) % HARI; return p2(Math.floor(m / 60)) + ':' + p2(m % 60); };
  const lama = m => { m = Math.round(m); const h = Math.floor(m / 60), s = m % 60; return h ? h + ' jam' + (s ? ' ' + s + ' menit' : '') : s + ' menit'; };

  // ---------- membaca jam & durasi yang diketik orang ----------
  function bacaJam(v) {
    let s = String(v ?? '').trim().toLowerCase().replace(/^\d{4}-\d\d-\d\d\s+(?=\d)/, '').replace(/(\d)\s*([:.])\s*(\d)/g, '$1$2$3').replace(/\b(wib|wita|wit|pukul|jam|pkl\.?)\b/g, '').trim();
    const pm = /p\.?m\.?$/.test(s), am = /a\.?m\.?$/.test(s);
    s = s.replace(/[ap]\.?m\.?$/, '').trim();
    let h, m, x;
    if ((x = s.match(/^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?$/))) { h = +x[1]; m = +x[2]; }
    else if ((x = s.match(/^(\d{1,2})$/))) { h = +x[1]; m = 0; }
    else if ((x = s.match(/^(\d{1,2})(\d{2})$/))) { h = +x[1]; m = +x[2]; }
    else return null;
    if (pm && h < 12) h += 12; if (am && h === 12) h = 0;
    return h > 24 || m > 59 || (h === 24 && m) ? null : h * 60 + m;
  }
  function bacaDurasi(v) {
    const s = String(v ?? '').trim().toLowerCase().replace(/±|~|kurang lebih/g, '').trim();
    let x;
    if (/^=[\d\s+*/().-]+$/.test(s)) { try { const n = Function('return ' + s.slice(1))(); return Number.isFinite(n) && n >= 0 ? Math.round(n) : null; } catch (e) { return null; } }
    if ((x = s.match(/^(\d+)\s*(?:'|m|mnt|mnit|menit|min|mins|minutes?)?\.?$/))) return +x[1];
    if ((x = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:j|jam|h|hours?)$/))) return Math.round(parseFloat(x[1].replace(',', '.')) * 60);
    if ((x = s.match(/^(\d+)\s*(?:j|jam|h)\s*(\d+)\s*(?:'|m|mnt|menit|min)?$/))) return x[1] * 60 + +x[2];
    if ((x = s.match(/^(\d+)[.,]0*$/)) && +x[1] > 12) return +x[1];
    if ((x = s.match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?$/)) && +x[2] < 60) return x[1] * 60 + +x[2];
    return null;
  }
  const PISAH = /\s*(?:-|–|—|s\/d|s\.d\.?|sd|sampai|hingga|to)\s*/i;
  function bacaRentang(v) {
    const a = String(v ?? '').trim().replace(/\b(wib|wita|wit|pukul|pkl\.?)\b/gi, '').replace(/(\d)\s*([:.])\s*(\d)/g, '$1$2$3').trim().split(PISAH);
    if (a.length === 2 && a.every(x => /^\d{1,2}$/.test(x) && +x <= 24)) { const s = a[0] * 60, e = a[1] * 60; return [s, e <= s ? e + HARI : e]; }
    if (a.length !== 2 || !/[:.]/.test(a[0])) return null;
    const s = bacaJam(a[0]); if (s == null) return null;
    if (/^selesai$/i.test(a[1].trim())) return [s, null];
    let e = /[:.]/.test(a[1]) ? bacaJam(a[1]) : null; if (e == null) return null;
    if (e < s) e += HARI;
    return [s, e];
  }

  // ---------- data ----------
  const barisBaru = o => Object.assign({ id: uid(), t: '', d: null, l: null, c: {}, a: null, z: null, b: null, q: null, d0: null, skip: false, note: '' }, o);
  const hariBaru = o => Object.assign({ id: uid(), date: '', start: 480, mid: null, end0: null, rows: [] }, o);
  const acaraBaru = o => Object.assign({ id: uid(), name: '', place: '', cols: [{ id: 'pic', name: 'PIC' }, { id: 'ket', name: 'Keterangan' }], days: [hariBaru()], rep: {} }, o);
  const selesai = r => r.z != null, jalan = r => r.a != null && r.z == null && !r.skip, tunggu = r => r.a == null && !r.skip;
  const mulaiHari = d => d.mid != null;
  const keMenit = (day, ms) => (ms - day.mid) / MENIT, keMs = (day, m) => day.mid + m * MENIT;
  const tengahMalam = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

  /** Susun jam rencana berantai; sesi terkunci memakai jamnya sendiri. */
  function rencana(rows, c) {
    for (const r of rows) { const s = r.l != null ? r.l : c; r.b = r.q = s; r.d0 = r.d; if (!r.skip) c = s + (r.d0 || 0); }
    const x = rows.filter(r => !r.skip).at(-1); return x && x.d == null ? null : c;
  }
  /** Setelah acara mulai, b (rencana asli) tidak pernah berubah; q hanya acuan telat menurut urutan baru. */
  function acuan(rows, c) { for (const r of rows) { const s = r.l != null ? r.l : c; r.q = s; c = s + (r.d0 ?? r.d ?? 0); } }
  function segarkan(day) { if (!mulaiHari(day)) day.end0 = rencana(day.rows, day.start); return day; }

  /** Perkiraan nyata tiap baris. now = menit sejak tengah malam hari itu, atau null bila acara belum dijalankan. */
  function hitung(day, now, longgar) {
    if (day.isi) now = null;
    const on = mulaiHari(day), rows = day.rows, adaJalan = rows.some(jalan), out = [];
    let c = day.start, floor = -Infinity, pertama = on && now != null && !adaJalan;
    for (const r of rows) {
      const d = r.d || 0; let s, e, over = 0, gap = 0;
      if (r.skip) { out.push({ r, s: c, e: c, over: 0, gap: 0 }); continue; }
      if (selesai(r)) { s = keMenit(day, r.a); e = keMenit(day, r.z); floor = e; }
      else if (jalan(r)) { s = keMenit(day, r.a); e = Math.max(s + d, now ?? s + d); floor = now ?? s; }
      else {
        if (pertama) { c = Math.max(c, now); floor = now; } pertama = false;
        s = c;
        if (r.l != null) { over = Math.max(0, lt(c) - r.l); gap = Math.max(0, r.l - lt(c)); s = longgar ? Math.max(r.l, c) : on ? Math.max(r.l, floor) : r.l; if (on && over && floor >= r.l) { over = 0; s = c; } if (!out.some(o => !o.r.skip)) over = gap = 0; }
        e = s + d;
      }
      out.push({ r, s, e, over, gap }); c = e;
    }
    return out;
  }
  function akhir(h) { const x = h.filter(o => !o.r.skip).at(-1); return x ? x.e : null; }
  /** Jam selesai menurut jadwal, dan jam selesai bila kelebihan waktunya dibiarkan. */
  function akhirDua(day, now) { const a = lt(akhir(hitung(day, now)) ?? 0), b = lt(akhir(hitung(day, now, true)) ?? 0); return { a, b, teks: b > a ? `${jam(a)} kalau dipendekkan, ${jam(b)} kalau tidak` : jam(a) }; }

  /** Telat (+) / lebih cepat (-) dalam menit untuk sesi yang sedang atau akan berjalan. */
  function telat(day, h) {
    const c = h.find(o => jalan(o.r)); if (c && c.r.d == null && c.r.q != null) return lt(c.s) - c.r.q;
    const n = h.find(o => tunggu(o.r) && o.r.q != null);
    // sesi sesudah ini ditunda: status tetap menurut sesi yang berjalan, bukan jadwal yang jadi maju
    if (c && c.r.q != null && n && h.slice(h.indexOf(c) + 1, h.indexOf(n)).some(o => o.r.skip && o.r.q != null)) return lt(c.e) - (c.r.q + (c.r.d0 || 0));
    if (n && n.r.l == null) return lt(n.s) - n.r.q;
    if (c && c.r.q != null) return lt(c.e) - (c.r.q + (c.r.d0 || 0));
    return n ? lt(n.s) - n.r.q : 0;
  }
  /** Usulan pemotongan supaya jam tetap berikutnya aman: satu sesi bila cukup longgar, kalau tidak dibagi sebanding. */
  function perluPotong(h) {
    const i = h.findIndex(o => tunggu(o.r) && o.over > 0); if (i < 0) return null;
    // hanya sesi sejak jam tetap terakhir yang bisa menolong; yang di depannya cuma menambah jeda
    let m = i - 1; while (m > 0 && (h[m].r.skip || (h[m].r.l == null && h[m].r.a == null))) m--;
    const over = h[i].over, calon = h.slice(Math.max(0, m), i).filter(o => tunggu(o.r) && (o.r.d || 0) > 5).map(o => o.r);
    // sesi pendek dan sesi yang durasinya baru ditentukan sendiri dipotong paling akhir
    const ruang = L => L.reduce((t, r) => t + r.d - 5, 0), pilih = [calon.filter(r => r.d > 10 && !r.ub), calon.filter(r => r.d > 10), calon].find(L => ruang(L) >= over) || [];
    const V = pilih.map(r => ({ r, d: r.d })).sort((a, b) => b.d - a.d);
    let p = [];
    if (V.length && V[0].d * .3 >= over) p = [{ r: V[0].r, n: over }];
    else if (V.reduce((t, x) => t + x.d - 5, 0) >= over) {
      for (let sisa = over; sisa > 0;) { const x = V.filter(x => x.d > 5).sort((a, b) => b.d / b.r.d - a.d / a.r.d || b.d - a.d)[0], n = Math.min(sisa, x.d % 5 || 5, x.d - 5); x.d -= n; sisa -= n; }
      p = V.filter(x => x.d < x.r.d).map(x => ({ r: x.r, n: x.r.d - x.d }));
    }
    return { over, kunci: h[i].r, potong: p, calon };
  }

  // ---------- menjalankan acara ----------
  /** Dipanggil tepat sebelum acara mulai: simpan rundown apa adanya sebagai rencana awal. */
  const tandaiUrutan = day => { day.awal = JSON.parse(JSON.stringify({ start: day.start, rows: day.rows })); day.rows.forEach((r, i) => { r.i0 = i; }); };
  /** Hari dengan jam rencananya. Hari yang belum mulai dipakai apa adanya. */
  const rencanaHari = day => !mulaiHari(day) ? day : day.awal ? segarkan(hariBaru({ id: day.id, date: day.date, ...JSON.parse(JSON.stringify(day.awal)) })) : polos(JSON.parse(JSON.stringify(day)));
  function mulai(day, id, ms) {
    segarkan(day); if (!mulaiHari(day)) {
      day.mid = tengahMalam(ms); tandaiUrutan(day); // acara tengah malam: pilih tanggal yang paling dekat dengan jam rencana
      const b = day.rows.find(x => x.id === id)?.b, m = keMenit(day, ms); if (b != null && Math.abs(m - b) > 1080) { const x = new Date(day.mid); x.setDate(x.getDate() + (m < b ? -1 : 1)); day.mid = x.getTime(); }
    }
    const j = day.rows.find(jalan); if (j) j.z = ms;
    const r = day.rows.find(x => x.id === id); if (r) { r.a = ms; r.z = null; r.skip = false; if (r.b == null) r.d0 ??= r.d; }
  }
  function lanjut(day, ms) {
    day.isi = false;
    if (!mulaiHari(day)) { const n = day.rows.find(tunggu); if (n) mulai(day, n.id, ms); return; }
    const j = day.rows.find(jalan), i = j ? day.rows.indexOf(j) : -1; if (j) j.z = ms;
    const n = day.rows.slice(i + 1).find(tunggu) || day.rows.find(tunggu); if (!n) return;
    if (!j || n.l == null || keMenit(day, ms) >= n.l - 1) { n.a = ms; if (n.b == null) n.d0 ??= n.d; }
  }
  function pindah(day, ids) {
    const m = new Map(day.rows.map(r => [r.id, r])); day.rows = ids.map(i => m.get(i));
    if (mulaiHari(day)) { const w = day.rows.filter(r => tunggu(r) && r.q != null); if (w.length) acuan(w, Math.min(...w.map(r => r.q))); } else segarkan(day);
  }
  function hapusCatatan(day) { day.mid = null; day.isi = false; delete day.awal; for (const r of day.rows) { r.tunda = r.pindah = false; r.a = r.z = null; r.skip = r.oa = r.oz = false; } segarkan(day); }
  /** Kembalikan ke rencana sebelum hari-H, untuk dipakai lagi. */
  function polos(day) { if (mulaiHari(day)) day.rows = day.rows.filter(r => r.b != null).sort((a, b) => (a.i0 ?? a.b) - (b.i0 ?? b.b)).map(r => ({ ...r, d: r.d == null ? null : r.d0 })); hapusCatatan(day); for (const r of day.rows) r.note = ''; return day; }
  /** Sesi yang ditunda dipasang lagi tepat setelah sesi yang sedang berjalan. */
  function pasangLagi(day, id) { const r = day.rows.find(x => x.id === id); r.skip = r.tunda = false; r.pindah = true; day.rows = day.rows.filter(x => x !== r); let i = day.rows.findIndex(jalan); if (i < 0) i = day.rows.findLastIndex(selesai); day.rows.splice(i + 1, 0, r); r.q = null; }

  // ---------- jam nyata yang diisi atau dikoreksi tangan ----------
  function dasar(day) { if (day.mid != null) return; segarkan(day); tandaiUrutan(day); const x = /^(\d+)-(\d+)-(\d+)$/.exec(day.date || ''); day.mid = x ? new Date(+x[1], x[2] - 1, +x[3]).getTime() : tengahMalam(Date.now()); day.isi = true; }
  /** oa/oz menandai jam yang diisi otomatis; jam itu dihitung ulang berantai, jam yang diketik tidak disentuh. */
  function rantai(day, semua) {
    const R = day.rows.filter(r => !r.skip); let c = null;
    R.forEach((r, i) => {
      const plan = r.b ?? c ?? day.start, lama = r.d0 ?? r.d ?? 0; if (jalan(r) && !semua && !r.oa) { c = day.isi ? keMenit(day, r.a) + lama : null; return; }
      const ta = r.a != null && !r.oa, tz = r.z != null && !r.oz; let a = ta ? keMenit(day, r.a) : c == null ? plan : r.l != null ? Math.max(r.l, c) : c, z;
      if (tz) { z = keMenit(day, r.z); if (!ta && a > z) a = Math.min(plan, z); } else { z = a + lama; const nx = R.slice(i + 1).find(x => x.a != null && !x.oa); if (nx) { const m = keMenit(day, nx.a); if (!ta && a > m) a = c == null ? m - lama : Math.max(c, m); z = Math.max(a, Math.min(a + lama, m)); } }
      const isi = semua || r.oa || r.oz;
      if (!ta && (isi || tz)) { r.a = keMs(day, a); r.oa = true; } if (!tz && isi) { r.z = keMs(day, z); r.oz = true; }
      c = z;
    });
  }
  const isiKosong = day => { dasar(day); rantai(day, true); };
  /** Koreksi satu jam. Batas yang tadinya menempel dengan sesi sebelah ikut bergeser. */
  function koreksi(day, id, t, m) {
    dasar(day); const i = day.rows.findIndex(r => r.id === id), r = day.rows[i]; if (m == null) { if (t === 'a') { r.a = r.z = null; r.oa = r.oz = false; } else { r.z = null; r.oz = false; } rantai(day); return; }
    { const acuan = r.b ?? (r.a != null ? keMenit(day, r.a) : null); if (acuan != null && m < acuan - 720) m += HARI; else if (acuan != null && m > acuan + 720 && day.rows.some(x => x.a != null && keMenit(day, x.a) < 0)) m -= HARI; } const ms = keMs(day, m), L = day.rows.filter(x => !x.skip), k = L.indexOf(r), p = L[k - 1], n = L[k + 1];
    if (t === 'a') { if (r.z != null && !r.oz && ms > r.z) return 'Jam mulai lebih lambat dari jam selesai.'; const nempel = p && p.z != null && r.a != null && lt(keMenit(day, p.z)) === lt(keMenit(day, r.a)); if (nempel && p.a != null && ms < p.a) return `${p.t} baru mulai ${jam(keMenit(day, p.a))}.`; if (nempel) p.z = ms; r.a = ms; r.oa = false; }
    else { if (r.a != null && !r.oa && ms < r.a) return 'Jam selesai lebih awal dari jam mulai.'; const nempel = n && n.a != null && r.z != null && lt(keMenit(day, n.a)) === lt(keMenit(day, r.z)); if (nempel && n.z != null && !n.oz && ms > n.z) return `${n.t} sudah selesai ${jam(keMenit(day, n.z))}.`; if (nempel) n.a = ms; r.z = ms; r.oz = false; if (r.a == null) r.oa = true; }
    if (r.b == null) r.d0 ??= r.d; r.skip = false; rantai(day);
  }

  // ---------- membaca tabel Excel / Sheets / teks WhatsApp ----------
  const K = {
    no: /^(no\.?|nomor|#|urutan)$/i,
    s: /\b(mulai|start|awal|dari)\b/i, e: /\b(selesai|akhir|end|sampai|finish)\b/i,
    dur: /(durasi|lama\b|alokasi|duration|\bmenit\b|\bmin\b)/i,
    w: /(waktu|jam\b|pukul|time)/i,
    t: [/kegiatan|activity/i, /agenda|susunan/i, /\bacara\b/i, /\bsesi\b|uraian|mata acara/i, /^(materi|topik|rincian)$/i, /\bnama\b|judul|item/i],
    orang: /(\bpic\b|penanggung|petugas|pelaksana|pengisi|\bp\.?\s?j\b|\boleh\b|pemateri|narasumber|pembicara|divisi|\bmc\b)/i, utama: /(\bpic\b|penanggung|\bp\.?\s?j\b|petugas)/i
  };
  /** Baris pemisah hari: "Hari 2", "DAY II", "Minggu, 11 Oktober 2026", atau tanggal saja. "Sholat Jumat" bukan. */
  const barisHari = s => { s = s.replace(/^[^\p{L}\d]+/u, ''); if (/^(rundown|jadwal|susunan|agenda)\b.*\b(hari|day)\s*(ke)?[-\s]*\w+\s+(?!senin|selasa|rabu|kamis|jum|sabtu|minggu|ahad|\d)\p{L}/iu.test(s)) return false; s = s.replace(/^(rundown|jadwal|susunan|agenda)(\s+(acara|kegiatan))?\s*[:\-–—]?\s*(?=(hari|day|senin|selasa|rabu|kamis|jum|sabtu|minggu|ahad)\b)/i, '').trim(); return s.length < 90 && (/^(hari|day)\s*(ke)?[-\s:]*(\d+|[ivx]+|pertama|kedua|ketiga|keempat|kelima|satu|dua|tiga|empat|lima)\b/i.test(s) || /^((hari|tanggal|hari\s*\/\s*tanggal)\s*[:,]?\s*)?(senin|selasa|rabu|kamis|jum'?at|sabtu|minggu|ahad)\b\s*([,/:(-].*|\d.*)?$/i.test(s) || (/^((hari|tanggal|tgl|hari\s*\/\s*tanggal)\s*[:,]?\s*)?\d{1,2}[\s/-]/i.test(s) && !!bacaTanggal(s))); };
  const isi = row => row.filter(c => c !== '').length;

  function kolomDariJudul(row) {
    const k = {}, used = new Set(), H = row.map(c => c.replace(/\s+/g, ' ').trim());
    const ambil = (key, f) => { if (k[key] != null) return; const i = H.findIndex((c, i) => c && c.length < 40 && !used.has(i) && f(c)); if (i >= 0) { k[key] = i; used.add(i); } };
    ambil('no', c => K.no.test(c)); ambil('dur', c => K.dur.test(c));
    ambil('s', c => K.s.test(c) && !K.e.test(c)); ambil('e', c => K.e.test(c) && !K.s.test(c));
    ambil('w', c => K.w.test(c));
    for (const hindar of [/tempat|lokasi|ruang|jumlah|kode|jenis/i, /^(nama\s+)?(tempat|lokasi|ruang)|jumlah|kode/i]) for (const re of K.t) ambil('t', c => re.test(c) && !K.orang.test(c) && !hindar.test(c));
    if (k.t == null) return null;
    return k.s != null || k.w != null || k.dur != null || H.some((c, i) => !used.has(i) && K.orang.test(c)) ? k : null;
  }
  function kolomDariIsi(M) {
    const w = Math.max(...M.map(r => r.length)), n = M.length, k = {}, skor = [];
    const porsi = (i, f) => M.filter(r => (r[i] ?? '') !== '' && f(r[i])).length / Math.max(1, M.filter(r => (r[i] ?? '') !== '').length);
    for (let i = 0; i < w; i++) {
      if (!M.some(r => (r[i] ?? '') !== '')) continue;
      if (k.w == null && porsi(i, c => bacaRentang(c)) > .6) k.w = i;
      else if (porsi(i, c => /[:.]\d{2}/.test(c) && bacaJam(c) != null) > .6 && k.e == null) { if (k.s == null) k.s = i; else k.e = i; }
      else if (k.no == null && i === 0 && n > 1 && M.every((r, j) => String(r[0]).replace('.', '') === String(j + 1))) k.no = i;
      else if (k.dur == null && porsi(i, c => bacaDurasi(c) != null) > .6) k.dur = i;
      else skor.push(i);
    }
    if (skor.length) k.t = skor[0];
    return k;
  }
  const teksWA = l => {
    const x = l.replace(/[*_]+/g, '').replace(/^[^\p{L}\d]+/u, '').replace(/^(pukul|pkl|jam)\.?\s*:?\s*(?=\d)/i, '').replace(/^\d+[.)]\s+(?=\d{1,2}[:.]\d{2})/, '').match(/^(\d{1,2}[:.]\d{2})(?:\s*(?:wib|wita|wit))?(?:\s*(?:-|–|—|s\/d|s\.d\.?|sd|sampai|hingga)\s*(\d{1,2}[:.]\d{2}|selesai))?(?:\s*(?:wib|wita|wit))?[\])]?\s*[:=|,\-–]?\s*(.+)$/i);
    if (!x) return null; let t = x[3].trim(), pic = '';
    const y = t.match(/^(.*?)\s*[([](?:pic\s*[:=]?\s*)?([^)\]]+)[)\]]\s*$/i); if (y && y[1]) { t = y[1]; pic = y[2]; }
    return [x[1], x[2] && !/selesai/i.test(x[2]) ? x[2] : '', t, pic];
  };
  /** Pecah teks clipboard (TSV dengan tanda kutip) jadi matriks. */
  function pecah(text) {
    text = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (!text.includes('\t')) {
      const L = text.split('\n'), wa = L.map(teksWA);
      for (const s of [';', ',']) { // CSV: jumlah kolom tiap baris sama, atau ada baris judul kolomnya
        const M = sel(text, s).filter(r => r.some(Boolean)); if (M.length < 2 || M[0].length < 2 && !M.some(r => r.length > 2)) continue;
        const lebar = Math.max(...M.map(r => r.length)), rata = lebar > 1 && M.every(r => r.length === lebar), judul = M.slice(0, 15).some(r => r.length > 1 && kolomDariJudul(r)), mirip = M.filter(r => { const x = teksWA(r[0]); return x && /\p{L}/u.test(x[2]); }).length;
        if ((rata || judul) && mirip < 2) return M;
      }
      if (wa.filter(Boolean).length >= 2 || (wa[0] && L.length === 1)) return L.map((l, i) => wa[i] || (l.trim() ? [l.replace(/[*_]/g, '').trim()] : [])).filter(r => r.length);
      return L.map(l => [l.trim()]);
    }
    return sel(text, '\t');
  }
  function sel(text, sep) {
    const M = [[]]; let c = '', q = false, awal = true;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"' && awal) { q = true; awal = false; }
      else if (ch === sep) { M.at(-1).push(c.trim()); c = ''; awal = true; }
      else if (ch === '\n') { M.at(-1).push(c.trim()); c = ''; awal = true; M.push([]); }
      else { c += ch; awal = false; }
    }
    M.at(-1).push(c.trim());
    return M;
  }
  /**
   * Matriks sel -> { cols, days } bila tampak seperti rundown, atau null.
   * Baris judul di atas header, pemisah hari, dan kolom tambahan ikut dibaca.
   */
  function bacaRundown(M) {
    // sel gabungan ke bawah (diawali \u0001) hanya mengisi kolom tambahan seperti PIC, bukan nama kegiatan atau jam
    const G = new Map(); M = M.map(r => { const a = r.map(c => String(c ?? '').trim()), b = a.map(c => c[0] === '\u0001' ? '' : c); G.set(b, a.map(c => c.replace('\u0001', ''))); return b; }).filter(r => isi(r));
    if (!M.length) return null;
    let hi = -1, k = null;
    for (let i = 0; i < Math.min(M.length, 15) && !k; i++) if (isi(M[i]) > 1) { k = kolomDariJudul(M[i]); if (k) hi = i; }
    const H = k ? M[hi] : [], awalData = k ? hi : Math.max(0, M.findIndex(r => isi(r) > 1)), atas = M.slice(0, awalData).map(r => [...new Set(r.filter(Boolean))].join(' '));
    let B = k ? M.slice(hi + 1) : M.slice(awalData);
    if (!k) { const data = B.filter(r => isi(r) > 1); if (!data.length) return null; k = kolomDariIsi(data); }
    if (k.t == null) return null;
    const data = B.filter(r => isi(r) > 1);
    if (k.dur != null && k.w == null && data.filter(r => bacaRentang(r[k.dur])).length > data.length / 2) { k.w = k.dur; k.dur = null; } // "Alokasi waktu" berisi rentang
    // durasi berformat 5.00 dari Excel adalah 5 menit bila kolomnya jelas berisi menit
    if (k.dur != null && (/menit|mnt|min\b/i.test(H[k.dur] || '') || data.some(r => parseFloat(r[k.dur]) > 12))) for (const r of data) r[k.dur] = (r[k.dur] || '').replace(/^(\d+)[.,]00$/, '$1');
    // "Waktu" bisa berisi rentang, jam mulai saja, atau durasi
    if (k.w != null) {
      const n = f => data.filter(r => r[k.w] && f(r[k.w])).length, rt = n(bacaRentang), jm = n(c => /[:.]\d{2}/.test(c) && bacaJam(c) != null), du = n(c => bacaDurasi(c) != null);
      if (!rt && jm && k.s == null) { k.s = k.w; k.w = null; } else if (!rt && du && k.dur == null) { k.dur = k.w; k.w = null; }
    }
    // judul "Waktu" yang digabung di atas dua kolom jam
    if (k.s != null && k.e == null && data.length && H[k.s + 1] === '' || (k.s != null && k.e == null && H[k.s + 1] === H[k.s])) { const i = k.s + 1; if (data.filter(r => bacaJam(r[i]) != null).length > data.length / 2) k.e = i; }
    if (k.w == null && k.s == null && k.dur == null) return null;
    const kh = H.map((c, i) => /^(hari|tanggal|tgl|day|date)([\s/,&-]*(hari|tanggal|tgl|date))?\.?$/i.test(c) && !Object.values(k).includes(i) ? i : -1).filter(i => i >= 0), tahun = +(atas.join(' ').match(/\b20\d\d\b/)?.[0] || new Date().getFullYear());
    const pakai = new Set([...Object.values(k).filter(x => x != null), ...kh]), w = Math.max(...B.map(r => r.length), H.length), cols = [];
    const nama = ['Petugas', 'Keterangan'];
    for (let i = 0; i < w; i++) if (!pakai.has(i) && (H[i] || data.some(r => r[i]))) cols.push({ i, id: uid(), name: H[i] || nama[cols.length] || 'Kolom ' + (cols.length + 1) });
    { const p = cols.find(c => K.utama.test(c.name)) || cols.find(c => K.orang.test(c.name)); if (p) p.id = 'pic'; }
    for (const c of cols) { if (/^(ket|keterangan|catatan|deskripsi)\.?$/i.test(c.name) && !cols.some(x => x.id === 'ket')) c.id = 'ket'; }
    const days = []; let day = null, prev = null, judul = '';
    const buka = label => { day = { label, items: [] }; days.push(day); prev = null; };
    for (const r of B) {
      const u = [...new Set(r.filter(Boolean))];
      if (u.length === 1 && bacaRentang(u[0]) == null && bacaJam(u[0]) == null) {
        if (barisHari(u[0])) { buka(u[0]); continue; }
        if (!r[k.t]) { judul = u[0]; continue; }
      }
      if (kolomDariJudul(r) && r[k.t] === H[k.t]) continue; // header yang diulang
      const t = (r[k.t] || '').replace(/\s*\n\s*/g, ' '); if (!t) continue;
      if (r.some(c => /^(grand\s?)?total( durasi| waktu)?\s*:?$/i.test(c))) continue;
      if (/^(sub\s?|grand\s?)?(total|jumlah)( (durasi|waktu))?\s*:?$/i.test(t)) continue;
      const lh = kh.map(i => r[i]).filter(Boolean).join(' '); const kl = bacaTanggal(lh, tahun) || lh; if (kl && kl !== day?.kh) { buka(lh); day.kh = kl; }
      if (!day) buka(atas.find(a => bacaTanggal(a)) || atas.find(barisHari) || '');
      let s = null, e = null, d = k.dur != null ? bacaDurasi(r[k.dur]) : null;
      if (k.w != null) { const x = bacaRentang(r[k.w]); if (x) [s, e] = x; else if (/[:.]/.test(r[k.w] || '')) s = bacaJam(r[k.w]); }
      if (k.s != null) s = bacaJam(r[k.s]) ?? s; if (k.e != null) e = bacaJam(r[k.e]) ?? e;
      if (s != null && prev != null) while (s < prev - 720) s += HARI;
      if (s != null) { prev = s; if (e != null) { while (e < s) e += HARI; while (e - s >= HARI) e -= HARI; if (d == null || k.w != null || k.e != null) d = e - s; } }
      const c = {}; { const g = G.get(r) || r; for (const x of cols) if (g[x.i]) c[x.id] = g[x.i]; }
      day.items.push({ t, s, d, c });
    }
    const out = days.filter(x => x.items.length).map(x => {
      const it = x.items; let start = it.find(i => i.s != null)?.s ?? null, c = start ?? 480;
      const rows = it.map((i, n) => {
        let d = i.d; const nx = it.slice(n + 1).find(y => y.s != null);
        if (d == null && i.s != null && nx && it[n + 1] === nx && nx.s > i.s) d = nx.s - i.s;
        const l = n && i.s != null && Math.abs(i.s - c) >= 1 ? i.s : null; c = (l ?? c) + (d || 0);
        return barisBaru({ t: i.t, d, l, c: i.c, ...(i.s != null ? { o: i.s } : {}) });
      });
      return segarkan(hariBaru({ start: start ?? 480, date: bacaTanggal(x.label, tahun) || '', rows, adaJam: start != null }));
    });
    if (!out.length) return null;
    const polosan = atas.filter(a => !bacaTanggal(a) && !barisHari(a)).map(a => a.trim()), ada = polosan.map(a => a.match(/^(?:tempat|lokasi|venue)\s*[:=]\s*(.+)$/i)?.[1]).find(Boolean);
    const berjudul = a => /^(susunan acara|rundown|jadwal acara)\b.{4,}/i.test(a) ? 0 : 1, J = [...polosan].sort((a, b) => berjudul(a) - berjudul(b)).filter(a => !/^(tempat|lokasi|venue|waktu|pukul|tanggal|hari)\b.*[:=]/i.test(a)).map(a => a.replace(/^(susunan acara|rundown( acara| kegiatan)?|jadwal acara)\s*[:\-]?\s*/i, '').trim()).filter(Boolean);
    const sisa = atas.filter(a => bacaTanggal(a)).map(a => a.match(/\d{4}\s*(?:[-–—|,@]|di\b)\s*(.{3,})$/i)?.[1]).find(x => x && !/\d{1,2}[:.]\d{2}/.test(x));
    return { cols: cols.map(({ id, name }) => ({ id, name })), days: out, judul: rapi(J[0] || ''), org: polosan.find(a => /^(panitia|himpunan|organisasi|bem|ukm|karang taruna|badan|dewan|osis|komunitas|ikatan)\b/i.test(a) && a !== J[0]) || '', tempat: (ada || sisa || (polosan.length === 2 && berjudul(polosan[0]) === 0 ? J[1] : '') || '').trim(), header: hi >= 0 };
  }
  const rapi = s => s === s.toUpperCase() && s.length > 12 ? s.toLowerCase().replace(/(^|[\s"(\-/])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Dan|Di|Ke|Dari|Untuk|Dengan)\b/g, x => x.toLowerCase()).replace(/\b(Ai|It|Rt|Rw|Ui|Itb|Ugm|Osis|Bem|Hima|Ii|Iii|Iv)\b/g, x => x.toUpperCase()).replace(/^./, x => x.toUpperCase()) : s;
  const BLN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
  function bacaTanggal(s, tahun) {
    s = String(s || '').toLowerCase(); let x = s.match(/(\d{1,2})\s+([a-z]{3,})\.?\s+(\d{4})/);
    if (x) { const b = BLN.findIndex(n => n.startsWith(x[2].slice(0, 3)) || (x[2].startsWith('agt') && n === 'agustus')); if (b >= 0) return `${x[3]}-${p2(b + 1)}-${p2(x[1])}`; }
    if (tahun && (x = s.match(/(\d{1,2})\s+([a-z]{3,})\b/))) { const b = BLN.findIndex(n => n === x[2] || n.slice(0, 3) === x[2] || (/^(agt|agst|sept)$/.test(x[2]) && n.startsWith(x[2][0] === 'a' ? 'ag' : 'se'))); if (b >= 0) return `${tahun}-${p2(b + 1)}-${p2(x[1])}`; }
    if ((x = s.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/)) && +x[2] <= 12) return `${x[3]}-${p2(x[2])}-${p2(x[1])}`;
    if ((x = s.match(/\d{4}-\d{2}-\d{2}/))) return x[0];
    return '';
  }
  const isoLokal = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const HR = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  function tanggal(iso, pendek) {
    const x = /^(\d+)-(\d+)-(\d+)$/.exec(iso || ''); if (!x) return '';
    const d = new Date(+x[1], x[2] - 1, +x[3]), b = BLN[d.getMonth()], B = b[0].toUpperCase() + b.slice(1);
    return pendek ? `${HR[d.getDay()].slice(0, 3)} ${d.getDate()} ${B.slice(0, 3)}` : `${HR[d.getDay()]}, ${d.getDate()} ${B} ${d.getFullYear()}`;
  }

  // ---------- LPJ ----------
  const TOL = 5;
  function rekap(day) {
    let prev = null;
    const rows = day.rows.map(r => {
      const o = { r, ps: r.b, pe: r.b != null && r.d0 != null ? r.b + r.d0 : null, kira: !!(r.oa && r.oz), tanda: !!(r.oa || r.oz), as: null, ae: null, dMulai: null, dDur: null, tabrak: false };
      if (day.mid != null && !r.skip) {
        if (r.a != null) { o.as = lt(keMenit(day, r.a)); o.tabrak = prev != null && o.as < prev; if (o.ps != null) o.dMulai = o.as - o.ps; }
        if (selesai(r)) { o.ae = lt(keMenit(day, r.z)); prev = o.ae; const rd = r.b != null ? r.d0 : r.d0 ?? r.d; if (rd != null) o.dDur = o.ae - o.as - rd; if (r.oz && o.dDur === 0) o.kira = true; }
      }
      return o;
    });
    const nyata = rows.filter(o => o.ae != null), aktif = rows.filter(o => !o.r.skip), rn = rows.filter(o => o.ps != null);
    const ps = rn.length ? Math.min(...rn.map(o => o.ps)) : null, pe = day.end0 ?? null, tuntas = aktif.length > 0 && nyata.length === aktif.length;
    const as = nyata.length ? Math.min(...nyata.map(o => o.as)) : null, ae = nyata.length ? Math.max(...nyata.map(o => o.ae)) : null;
    return { rows, nyata, aktif, tuntas, ps, pe, as, ae, molor: nyata.filter(o => o.dDur > TOL && !o.kira).sort((a, b) => b.dDur - a.dDur), cepat: nyata.filter(o => o.dDur < -TOL && !o.kira).sort((a, b) => a.dDur - b.dDur), pas: nyata.filter(o => o.dDur != null && !o.tanda && Math.abs(o.dDur) <= TOL), batal: rows.filter(o => o.r.skip), tambah: nyata.filter(o => o.ps == null), selisih: tuntas && pe != null ? ae - pe : null };
  }
  const deret = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + (a.length > 2 ? ',' : '') + ' dan ' + a.at(-1);
  function ringkasan(ev) {
    const n = ev.name || 'Acara', out = [], banyak = ev.days.length > 1;
    ev.days.forEach((d, i) => {
      const k = rekap(d); if (!k.rows.length) return;
      const tg = tanggal(d.date), tp = ev.place ? ` di ${ev.place}` : '', S = [], akhirR = k.pe == null ? '' : `-${jam(k.pe)}`;
      const s = `${banyak ? `Hari ${i + 1} ${n}` : n}${tg || tp ? ` dilaksanakan${tg ? ' pada ' + tg : ''}${tp}.` : ' dilaksanakan sesuai susunan acara di bawah.'} Acara direncanakan ${akhirR ? 'pukul' : 'mulai pukul'} ${jam(k.ps)}${akhirR}`;
      const awal = k.rows.filter(o => o.as != null).map(o => o.as); if (!awal.length) { out.push(s + '.'); return; }
      if (!k.tuntas) { out.push(`${s}. Baru ${k.nyata.length} dari ${k.aktif.length} sesi yang tercatat, sejak pukul ${jam(Math.min(...awal))}.`); return; }
      S.push(`${s} dan berlangsung pukul ${jam(k.as)}-${jam(k.ae)}` + (k.selisih == null ? '.' : k.selisih === 0 ? ', selesai tepat waktu.' : `, selesai ${lama(Math.abs(k.selisih))} ${k.selisih > 0 ? 'lebih lambat' : 'lebih cepat'} dari rencana.`));
      const beda = Math.max(0, ...k.pas.map(o => Math.abs(o.dDur))), pasnya = beda ? `hampir sesuai rencana, beda paling banyak ${beda} menit.` : 'sesuai rencana.';
      const cek = k.nyata.filter(o => o.dDur != null && !o.tanda), nama = k.nyata.filter(o => !o.tanda).length;
      if (cek.length && k.pas.length === cek.length) S.push(cek.length === 1 ? `${cek[0].r.t} berjalan ${pasnya}` : `Lamanya ${cek.length === k.nyata.length ? 'semua sesi' : cek.length + ' sesi yang jamnya dicatat'} ${pasnya}`);
      else {
        if (k.pas.length) S.push(`Lamanya ${k.pas.length} dari ${cek.length} sesi${cek.length === k.nyata.length ? '' : ' yang jamnya dicatat'} ${pasnya}`);
        const sebut = (L, kata) => deret(L.slice(0, 3).map((o, x) => `${o.r.t} ${o.tanda ? 'sekitar ' : ''}${lama(Math.abs(o.dDur))}${x ? '' : ' ' + kata}`)) + (L.length > 3 ? `, serta ${L.length - 3} sesi lain` : '');
        if (k.molor.length) S.push(`Sesi yang melebihi durasi: ${sebut(k.molor, 'lebih lama')}.`); if (k.cepat.length) S.push(`Sesi yang lebih singkat: ${sebut(k.cepat, 'lebih singkat')}.`);
      }
      if (nama < k.nyata.length) S.push(`Jam ${k.nyata.length - nama} sesi (bertanda *) memakai perkiraan karena tidak dicatat lengkap saat acara.`);
      const pd = k.nyata.filter(o => o.r.pindah && o.ps != null && Math.abs(o.as - o.ps) > TOL); if (pd.length) S.push(`Urutan yang berubah: ${deret(pd.map(o => `${o.r.t} dari ${jam(o.ps)} ke ${jam(o.as)}`))}.`);
      if (k.tambah.length) S.push(`Ada ${k.tambah.length} sesi tambahan di luar rencana, yaitu ${deret(k.tambah.map(o => o.r.t))}.`);
      if (k.batal.length) S.push(`Sesi yang tidak dilaksanakan: ${deret(k.batal.map(o => o.r.t))}.`);
      out.push(S.join(' '));
    });
    return out.join('\n');
  }
  /** Kalimat otomatis yang belum disentuh ikut diperbarui; kalimat yang sudah diubah dibiarkan. Mengembalikan teks dan tanda basi. */
  function perbaruiTeks(teks, lama0, baru0) {
    const kal = b => b.split(/(?<=\.)\s+(?=[A-Z0-9])/).filter(Boolean).map((x, i) => ({ x, k: i ? x.split(' ').slice(0, /^Sesi/.test(x) ? 3 : 1).join(' ') : 'awal' }));
    const P = teks.split('\n'), LL = lama0.split('\n'), BB = baru0.split('\n'), dipakai = new Set(); let basi = false;
    // tiap paragraf (tiap hari) diperbarui sendiri supaya kalimat kembar tidak tertukar
    for (let n = 0; n < Math.max(LL.length, BB.length); n++) {
      if (LL[n] === BB[n]) { const i = P.findIndex((p, i) => !dipakai.has(i) && p.includes(LL[n])); if (i >= 0) dipakai.add(i); continue; } if (LL[n] == null) { P.push(BB[n]); continue; }
      const B = kal(BB[n] || ''), lama = kal(LL[n]); let at = -1, nilai = 0, jejak = '';
      P.forEach((p, i) => { if (dipakai.has(i)) return; const s = lama.filter(o => p.includes(o.x)).length + (P.length === LL.length && i === n ? .5 : 0); if (s > nilai) { nilai = s; at = i; } });
      if (at < 0) { basi = true; continue; } dipakai.add(at); let t = P[at];
      for (const o of lama) {
        const b = B.find(y => y.k === o.k && !y.pakai); if (b) b.pakai = true;
        if (b && b.x === o.x) { if (t.includes(o.x)) jejak = o.x; continue; }
        if (!t.includes(o.x)) { basi = true; continue; }
        if (b) { t = t.replace(o.x, () => b.x); jejak = b.x; } else t = t.replace(o.x, '').replace(/ {2,}/g, ' ').trim();
      }
      for (const b of B) if (!b.pakai) { t = jejak && t.includes(jejak) ? t.replace(jejak, x => x + ' ' + b.x) : (t.trimEnd() + ' ' + b.x).trim(); jejak = b.x; }
      P[at] = t;
    }
    teks = P.join('\n');
    return { teks, basi };
  }
  /** Catatan masuk Kendala bila sesinya molor atau batal, kecuali ditentukan sendiri lewat r.kd. */
  const soalKendala = o => o.r.kd ?? (o.r.skip || (o.dDur ?? 0) > TOL);
  function kendala(ev) {
    return ev.days.flatMap(d => rekap(d).rows.filter(o => (o.r.note || '').trim() && soalKendala(o)).map(o => `- ${o.r.t}: ${o.r.note.trim()}`)).join('\n');
  }
  /** Kolom yang berisi orang; kolom penanggung jawab (id "pic") lebih dulu. */
  const kolomOrang = ev => ev.cols.filter(c => c.id === 'pic' || K.orang.test(c.name)).sort((a, b) => (b.id === 'pic') - (a.id === 'pic'));
  const adaIsi = v => /[\p{L}\d]/u.test(v || '');
  /** Teks rundown siap tempel ke WhatsApp; untuk satu orang, tempat dan keterangan ikut. */
  function teksRundown(ev, hanya, lengkap) {
    const kurung = ev.days.some(d => d.rows.some(r => /[()]/.test(r.c.pic || '')));
    const L = [`*${ev.name || 'Rundown acara'}*`]; if (ev.place) L.push(ev.place); if (hanya) L.push(`Jadwal ${hanya}`);
    const O = kolomOrang(ev), tempat = ev.cols.filter(c => /tempat|lokasi|ruang|venue/i.test(c.name)), lain = ev.cols.filter(c => !tempat.includes(c)), sama = (a, b) => (a || '').trim().toLowerCase() === b.toLowerCase();
    ev.days.forEach((d, i) => {
      const rows = hitung(d, null).filter(o => !o.r.skip && (!hanya || O.some(c => sama(o.r.c[c.id], hanya)))); if (!rows.length) return;
      L.push(''); const tg = tanggal(d.date); if (ev.days.length > 1 || tg) L.push(`*${ev.days.length > 1 ? 'Hari ' + (i + 1) + (tg ? ', ' : '') : ''}${tg}*`);
      for (const o of rows) {
        const P = hanya ? [] : [...new Set(O.map(c => (o.r.c[c.id] || '').trim()).filter(v => adaIsi(v) && !o.r.t.toLowerCase().includes(v.toLowerCase())))], p = P.join(', '), t = tempat.map(c => o.r.c[c.id]).filter(adaIsi).join(', ');
        L.push(`${jam(o.s)}-${o.r.d == null && !selesai(o.r) ? 'selesai' : jam(o.e)} ${o.r.t}${p ? kurung ? ' - ' + p : ` (${p})` : ''}${t ? `, di ${t}` : ''}`);
        if (hanya || lengkap) for (const c of lain) if (adaIsi(o.r.c[c.id]) && !(hanya ? sama(o.r.c[c.id], hanya) : O.includes(c))) L.push(`   ${c.name}: ${o.r.c[c.id]}`);
      }
    });
    if (ev.days.some(mulaiHari)) L.push('', '_Jam terkini, bukan rencana awal._'); return L.join('\n');
  }
  const semuaPic = (ev, id = 'pic') => { const m = new Map(); for (const d of ev.days) for (const r of d.rows) { const v = (r.c[id] || '').trim(); if (!r.skip && adaIsi(v) && !m.has(v.toLowerCase())) m.set(v.toLowerCase(), v); } return [...m.values()].sort((a, b) => a.localeCompare(b)); };
  return { rencanaHari, MENIT, isoLokal, uid, jam, lama, bacaJam, bacaDurasi, bacaRentang, bacaTanggal, tanggal, barisBaru, hariBaru, acaraBaru, selesai, jalan, tunggu, mulaiHari, keMenit, keMs, tengahMalam, segarkan, hitung, akhir, telat, perluPotong, mulai, lanjut, pindah, hapusCatatan, polos, pasangLagi, isiKosong, koreksi, rantai, dasar, semuaPic, kolomOrang, adaIsi, akhirDua, perbaruiTeks, soalKendala, lt, pecah, bacaRundown, rekap, ringkasan, kendala, teksRundown };
});
