/* Masuk dan keluar berkas: baca .xlsx/.csv/paste, tulis .xlsx, .docx, dan cetak. */
(function () {
  'use strict';
  const C = Core, { esc } = TK, muat = {};
  const skrip = src => muat[src] ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete muat[src]; no(new Error('Gagal memuat ' + src)); }; document.head.append(s); });
  const unduh = (blob, nama) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); TK.toast('Terunduh: ' + nama); };
  const namaBerkas = p => (p + ' ' + (TK.ev.name || 'acara').replace(/lpj/i.test(p) ? /^lpj\b\s*/i : /^rundown\b\s*/i, '')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const jamDate = d => C.jam(d.getUTCHours() * 60 + d.getUTCMinutes() + (d.getUTCSeconds() >= 30 ? 1 : 0));
  function sel(cell) {
    let v = cell.value; if (cell.isMerged && cell.master !== cell) return cell.master.col === cell.col ? '\u0001' + sel(cell.master) : '';
    if (v && typeof v === 'object' && !(v instanceof Date)) { if ('result' in v || 'formula' in v || 'sharedFormula' in v) v = v.result ?? ''; else if (v.richText) v = v.richText.map(x => x.text).join(''); else if ('text' in v) v = v.text?.richText ? v.text.richText.map(x => x.text).join('') : v.text; else if (v.error) v = ''; }
    if (v instanceof Date) return v.getUTCFullYear() < 1901 ? jamDate(v) : /h/i.test(cell.numFmt || '') ? (/[dy]/i.test(cell.numFmt) ? v.toISOString().slice(0, 10) + ' ' : '') + jamDate(v) : v.toISOString().slice(0, 10);
    if (typeof v === 'number' && /h/i.test(cell.numFmt || '')) return C.jam((v % 1) * 1440 + .01);
    if (typeof v === 'number') return /^0[.,]00$/.test(cell.numFmt || '') ? v.toFixed(2) : String(+v.toFixed(6));
    return String(v ?? '').trim();
  }
  const teksBerkas = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); } };
  async function bacaFile(file) {
    let hasil = [], lewat = [], nama = file.name.replace(/\.\w+$/, '').replace(/[_]+/g, ' ').replace(/^rundown\s+/i, '').replace(/^./, x => x.toUpperCase());
    if (/\.xlsx$/i.test(file.name)) {
      await skrip('vendor/exceljs.min.js'); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer());
      wb.eachSheet(ws => { if (ws.state && ws.state !== 'visible') return; const M = []; ws.eachRow(r => { const a = []; for (let i = 1; i <= Math.min(ws.columnCount, 40); i++) a.push(sel(r.getCell(i))); M.push(a); }); const x = C.bacaRundown(M); if (x) { if (x.days.length === 1 && !x.days[0].date) x.days[0].date = C.bacaTanggal(ws.name); hasil.push(x); } else if (M.length) lewat.push(ws.name); });
    } else if (/\.xls$/i.test(file.name)) throw new Error('Berkas .xls lama belum bisa dibaca. Simpan ulang sebagai .xlsx, atau salin tabelnya lalu tempel di sini.');
    else { const x = C.bacaRundown(C.pecah(teksBerkas(await file.arrayBuffer()))); if (x) hasil.push(x); }
    if (!hasil.length) throw new Error('Tidak ada tabel rundown yang terbaca. Pastikan ada kolom kegiatan, dan kolom waktu atau durasi.');
    const x = gabung(hasil); x.lewat = lewat; return { x, nama };
  }
  /** Satukan beberapa lembar jadi beberapa hari dengan kolom yang sama namanya disatukan. */
  function gabung(H) {
    const out = H[0]; for (const h of H.slice(1)) { out.judul ||= h.judul; out.tempat ||= h.tempat; out.org ||= h.org; const peta = {}; for (const c of h.cols) { let a = out.cols.find(y => y.name.toLowerCase() === c.name.toLowerCase()); if (!a) { a = c; if (out.cols.some(y => y.id === a.id)) a.id = C.uid(); out.cols.push(a); } peta[c.id] = a.id; } for (const d of h.days) { for (const r of d.rows) r.c = Object.fromEntries(Object.entries(r.c).map(([k, v]) => [peta[k] || k, v])); out.days.push(d); } }
    return out;
  }
  // ---------- tautan salinan: seluruh rundown ada di dalam tautannya, tidak lewat server ----------
  const alir = async (data, S) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(S)).arrayBuffer());
  TK.bisaTautan = /^http/.test(location.protocol) && 'CompressionStream' in window;
  TK.tautan = async () => { const u = await alir(JSON.stringify(TK.ev), new CompressionStream('deflate-raw')); let s = ''; for (const b of u) s += String.fromCharCode(b); return location.origin + location.pathname + '#d=' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  TK.bukaTautan = async h => {
    try {
      const u = Uint8Array.from(atob(h.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), x = JSON.parse(new TextDecoder().decode(await alir(u, new DecompressionStream('deflate-raw')))), ev = bersih(x), lama = TK.db.events.find(e => e.id === ev.id);
      const n = ev.days.reduce((n, d) => n + d.rows.length, 0), baru = () => { if (lama) ev.id = C.uid(); TK.tambahAcara(ev); TK.toast('Rundown dibuka. Ini salinan, perubahanmu tidak mengubah punya pengirim.'); };
      TK.dialog(`<h2>${esc(ev.name || 'Rundown')}</h2><p class="help">${n} sesi${ev.days[0].date ? ', ' + esc(C.tanggal(ev.days[0].date)) : ''}. ${lama ? 'Rundown ini sudah ada di perangkat ini. Ganti dengan versi dari tautan?' : 'Buka salinannya di perangkat ini?'}</p><div class="end"><button type="button" data-no>Batal</button>${lama ? '<button type="button" id="tB">Simpan sebagai salinan</button>' : ''}<button type="button" class="pri" data-ok id="tG">${lama ? 'Ganti versiku' : 'Buka'}</button></div>`, d => {
        if (lama) TK.$('#tB').onclick = () => { d.close(); baru(); }; TK.$('#tG').onclick = () => { d.close(); if (lama) { TK.db.events = TK.db.events.filter(e => e !== lama); TK.tambahAcara(ev); TK.toast('Rundown diganti dengan versi dari tautan.'); } else baru(); };
      });
    } catch (e) { TK.toast('Tautannya tidak lengkap atau rusak. Minta dikirim ulang.'); }
  };
  /** Isi tautan datang dari orang lain: ambil hanya bagian yang dikenal, dengan jenis yang benar. */
  function bersih(x) {
    const S = (v, n = 2000) => typeof v === 'string' ? v.slice(0, n) : '', N = v => Number.isFinite(v) ? v : null, id = v => /^[\w-]{1,40}$/.test(v) ? v : C.uid(); if (!Array.isArray(x?.days) || !x.days.length) throw new Error('kosong');
    const cols = (Array.isArray(x.cols) ? x.cols : []).slice(0, 40).map(c => ({ id: id(c.id), name: S(c.name, 80) })), rep = {}; for (const k of ['peserta', 'ringkasan', 'ringkasan0', 'kendala', 'kendala0', 'saran', 'org', 'kota', 'tgl', 'j1', 'n1', 'i1', 'j2', 'n2', 'i2', 'j3', 'n3', 'i3']) if (typeof x.rep?.[k] === 'string') rep[k] = S(x.rep[k], 20000);
    const baris = R => (Array.isArray(R) ? R : []).slice(0, 500).map(r => ({ ...C.barisBaru(), id: id(r.id), t: S(r.t, 500), d: N(r.d), l: N(r.l), a: N(r.a), z: N(r.z), b: N(r.b), q: N(r.q), d0: N(r.d0), skip: !!r.skip, ub: !!r.ub, tunda: !!r.tunda, pindah: !!r.pindah, ...(N(r.i0) != null ? { i0: r.i0 } : {}), ...(N(r.o) != null ? { o: r.o } : {}), oa: !!r.oa, oz: !!r.oz, note: S(r.note), c: Object.fromEntries(cols.map(c => [c.id, S(r.c?.[c.id])]).filter(x => x[1])), ...(typeof r.kd === 'boolean' ? { kd: r.kd } : {}) }));
    return { id: id(x.id), name: S(x.name, 200), place: S(x.place, 200), cols, rep, days: x.days.slice(0, 60).map(d => ({ ...C.hariBaru(), id: id(d.id), date: /^\d{4}-\d\d-\d\d$/.test(d.date) ? d.date : '', start: N(d.start) ?? 480, mid: N(d.mid), end0: N(d.end0), isi: !!d.isi, rows: baris(d.rows), ...(d.awal ? { awal: { start: N(d.awal.start) ?? 480, rows: baris(d.awal.rows) } } : {}) })) };
  }
  const tempatSama = (ev, cols) => { const peta = {}; for (const c of cols) { let a = ev.cols.find(y => y.name.toLowerCase() === c.name.toLowerCase() || (c.id.length < 4 && y.id === c.id)); if (!a) { a = { ...c, id: ev.cols.some(y => y.id === c.id) ? C.uid() : c.id }; ev.cols.push(a); } peta[c.id] = a.id; } return peta; };
  const jumlah = x => x.days.reduce((n, d) => n + d.rows.length, 0);
  function pasang(x, cara, nama, di) {
    TK.ubah((ev, day) => {
      const peta = cara === 'ganti' ? (ev.cols = x.cols.length ? x.cols.map(c => ({ ...c })) : ev.cols, null) : tempatSama(ev, x.cols);
      if (peta) for (const d of x.days) for (const r of d.rows) r.c = Object.fromEntries(Object.entries(r.c).map(([k, v]) => [peta[k], v]));
      if (cara === 'ganti') { x.days.forEach((d, i) => { d.date ||= i === 0 ? ev.days[0].date : ''; }); ev.days = x.days; if (!ev.name) ev.name = x.judul || nama || ''; if (!ev.place) ev.place = x.tempat || ''; if (x.org) ev.rep.org ??= x.org; TK.day = 0; }
      else { day.rows.splice(cara === 'sisip' ? di : day.rows.length, 0, ...x.days[0].rows); if (x.days.length > 1) ev.days.splice(TK.day + 1, 0, ...x.days.slice(1)); }
    });
    const n = jumlah(x), kosong = x.days.reduce((k, d) => k + d.rows.filter(r => r.d == null).length, 0);
    TK.toast(`${n} sesi masuk${x.days.length > 1 ? ` untuk ${x.days.length} hari` : ''}.` + (kosong ? ` ${kosong} sesi belum ada durasinya.` : ' Jam sudah dihitung.') + (x.lewat?.length ? ` Lembar ${x.lewat.join(', ')} tidak dipakai.` : ''), 'Urungkan', TK.undo);
  }
  TK.masuk = (x, nama, di) => {
    const n = TK.hari().rows.length, tengah = di != null && di < n && TK.hari().rows[di].a == null, bawah = di != null && !tengah;
    if (!TK.ev.days.some(d => d.rows.length)) return pasang(x, 'ganti', nama);
    TK.dialog(`<h2>${jumlah(x)} sesi terbaca</h2><p class="help">Acara ini sudah berisi jadwal. Mau diapakan?</p><div class="end"><button type="button" data-no class="l">Batal</button><button type="button" id="mT" class="${bawah ? 'pri' : ''}">Tambah di bawah</button>${tengah ? `<button type="button" id="mS" class="pri">Sisipkan sebelum sesi ${di + 1}</button>` : ''}<button type="button" id="mB" class="${di == null ? 'pri' : ''}">Jadikan acara baru</button><button type="button" id="mG" class="dangertext">Ganti jadwal</button></div>`, d => {
      TK.$('.pri', d).focus(); if (tengah) TK.$('#mS').onclick = () => { d.close(); pasang(x, 'sisip', '', di); }; TK.$('#mG').onclick = () => { d.close(); pasang(x, 'ganti', nama); }; TK.$('#mT').onclick = () => { d.close(); pasang(x, 'tambah'); };
      TK.$('#mB').onclick = () => { d.close(); TK.tambahAcara(C.acaraBaru({ name: x.judul || nama || 'Acara baru', place: x.tempat || '', cols: x.cols, days: x.days, rep: x.org ? { org: x.org } : {} })); };
    });
  };
  TK.bukaFile = async f => { if (!f) return; TK.toast('Membaca ' + f.name + '...'); try { const { x, nama } = await bacaFile(f); TK.toast(''); TK.masuk(x, nama); } catch (e) { TK.toast(e.message || 'Berkas tidak terbaca.'); } };
  TK.tempel = () => TK.dialog(`<h2>Tempel rundown</h2><p class="help">Salin tabelnya dari Excel, Google Sheets, atau WhatsApp, lalu tempel di sini. Judul kolom ikut terbaca.</p><textarea id="px" rows="9" placeholder="Tekan lama di sini, lalu pilih Tempel. Contoh isinya:&#10;08.00-08.30 Registrasi (Budi)"></textarea><p id="pm" class="dangertext"></p><div class="end"><button type="button" data-no>Batal</button><button type="button" data-ok class="pri" id="po">Masukkan</button></div>`, d => {
    TK.$('#px').focus(); navigator.clipboard?.readText?.().then(t => { const p = TK.$('#px'); if (p && !p.value && t && C.bacaRundown(C.pecah(t))) p.value = t; }).catch(() => {}); TK.$('#po').onclick = () => { const x = C.bacaRundown(C.pecah(TK.$('#px').value)); if (!x) { TK.$('#pm').textContent = 'Belum terbaca sebagai rundown. Tiap baris butuh nama kegiatan dan jam atau durasi.'; return; } d.close(); TK.masuk(x); };
  });

  // ---------- keluar ----------
  const garis = { top: { style: 'thin', color: { argb: 'FFBBBBB4' } }, left: { style: 'thin', color: { argb: 'FFBBBBB4' } }, bottom: { style: 'thin', color: { argb: 'FFBBBBB4' } }, right: { style: 'thin', color: { argb: 'FFBBBBB4' } } };
  const gaya = (ws, n, w) => { const r = ws.getRow(n); r.eachCell(c => { c.font = { bold: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9E9E4' } }; c.border = garis; c.alignment = { vertical: 'middle', wrapText: true }; }); w.forEach((x, i) => ws.getColumn(i + 1).width = x); };
  const lembar = (wb, nama, land) => wb.addWorksheet(nama, { pageSetup: { paperSize: 9, orientation: land ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const simpanWb = async (wb, nama) => unduh(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nama + '.xlsx');
  const labelHari = (d, i) => TK.ev.days.length > 1 ? `Hari ${i + 1}` : 'Rundown';
  /** Rundown seperti sebelum acara dimulai, untuk lampiran atau dibagikan ulang. */
  TK.rencanaAwal = () => { const x = JSON.parse(JSON.stringify(TK.ev)); x.awal = true; x.days = x.days.map(C.rencanaHari); return x; };
  const KET = 'Jam menurut pelaksanaan, bukan rencana awal';
  TK.unduhExcel = async (ev = TK.ev) => {
    await skrip('vendor/exceljs.min.js'); const wb = new ExcelJS.Workbook();
    ev.days.forEach((d, i) => {
      const ws = lembar(wb, labelHari(d, i), ev.cols.length > 2); ws.addRow([ev.name || 'Rundown acara']).font = { bold: true, size: 14 }; ws.addRow([[ev.rep.org, C.tanggal(d.date), ev.place, C.mulaiHari(d) && KET].filter(Boolean).join(', ')]); ws.addRow([]);
      ws.addRow(['No', 'Mulai', 'Selesai', 'Durasi (menit)', 'Kegiatan', ...ev.cols.map(c => c.name)]); gaya(ws, 4, [5, 9, 9, 10, 38, ...ev.cols.map(() => 24)]); ws.pageSetup.printTitlesRow = '4:4';
      const V = C.hitung(d, null).filter(o => !o.r.skip); let pe = null; V.forEach((o, n) => {
        const k = 5 + n, S = C.lt(o.s), E = C.lt(o.e), s = (S % 1440) / 1440, e = (E % 1440) / 1440, d0 = o.r.d == null && !C.selesai(o.r), nyambung = n && S === pe; pe = d0 ? null : E;
        const r = ws.addRow([n + 1, nyambung && o.r.l == null ? { formula: `C${k - 1}`, result: s } : s, d0 ? 'selesai' : { formula: `MOD(B${k}+D${k}/1440,1)`, result: e }, d0 ? null : E - S, o.r.t, ...ev.cols.map(c => o.r.c[c.id] || '')]);
        r.getCell(2).numFmt = r.getCell(3).numFmt = 'hh:mm'; r.eachCell({ includeEmpty: true }, c => { c.border = garis; c.alignment = { vertical: 'top', wrapText: true }; });
      });
      if (V.length) ws.addRow([null, null, 'Total', { formula: `SUM(D5:D${4 + V.length})`, result: V.reduce((n, o) => n + (o.r.d == null && !C.selesai(o.r) ? 0 : C.lt(o.e) - C.lt(o.s)), 0) }, 'menit']).font = { bold: true };
    });
    await simpanWb(wb, namaBerkas(ev.awal ? 'Rencana Rundown' : ev.days.some(C.mulaiHari) ? 'Rundown Jam Nyata' : 'Rundown'));
  };
  /** Beberapa butir diberi nomor supaya siap masuk laporan. */
  const nomori = t => { const L = t.split('\n').map(x => x.trim()).filter(Boolean); return L.length < 2 || L.every(x => /^\d{1,2}[.)](?!\d)/.test(x)) ? L.map(x => x.replace(/^[-•*]\s*/, '')).join('\n') : L.map((x, i) => `${i + 1}. ${x.replace(/^([-•*]\s*|\d{1,2}[.)](?!\d)\s*)/, '')}`).join('\n'); };
  const isiLPJ = () => {
    const ev = TK.ev, R = ev.rep; return { ev, org: R.org || '', pic: (n => n === n.toUpperCase() && n.length > 4 ? n[0] + n.slice(1).toLowerCase() : n)(C.kolomOrang(ev)[0]?.name || 'PIC'), judul: 'Laporan Pelaksanaan ' + (ev.name || 'Acara'), ringkas: R.ringkasan ?? C.ringkasan(ev), kendala: nomori(R.kendala ?? C.kendala(ev)), saran: nomori(R.saran || ''), info: [['Nama acara', ev.name], ['Tanggal', ev.days.map(d => C.tanggal(d.date)).filter(Boolean).join('; ')], ['Tempat', ev.place], ['Jumlah peserta', /^\d+$/.test(R.peserta || '') ? R.peserta + ' orang' : R.peserta]].filter(x => x[1]), kota: [R.kota, R.tgl ?? C.tanggal(ev.days.at(-1).date).replace(/^\S+,\s*/, '')].filter(Boolean).join(', '),
      ttd: [[R.j1 ?? 'Ketua Panitia', R.n1, R.i1], [R.j2 ?? 'Sekretaris', R.n2, R.i2]].filter(x => x[0] || x[1]), tahu: R.n3 || R.j3 ? [R.j3 || '', R.n3, R.i3] : null };
  };
  const pm = n => n == null ? '-' : n === 0 ? 'Sesuai' : (n > 0 ? '+' : '-') + Math.abs(n) + ' menit';
  const barisLPJ = d => C.rekap(d).rows.map((o, i) => [String(i + 1), o.r.t, o.r.c.pic || '', o.ps == null ? 'Tambahan' : C.jam(o.ps) + '-' + (o.pe == null ? 'selesai' : C.jam(o.pe)), o.r.skip ? 'Tidak dilaksanakan' : o.as == null ? '-' : C.jam(o.as) + (o.r.oa ? '*' : '') + '-' + (o.ae == null ? 'berjalan' : C.jam(o.ae) + (o.r.oz ? '*' : '')), o.r.skip || o.kira ? '-' : pm(o.dDur) + (o.tanda && o.dDur != null ? '*' : ''), o.r.note || '']);
  const BINTANG = '* Perkiraan, karena jamnya tidak dicatat saat acara.', adaKira = () => TK.ev.days.some(d => C.rekap(d).rows.some(o => o.tanda && o.ae != null)), KOL = ['No', 'Kegiatan', 'PIC', 'Rencana', 'Realisasi', 'Selisih durasi', 'Catatan'];
  const kolom = () => KOL.map((x, i) => i === 2 ? isiLPJ().pic : x);
  TK.lpj = { isiLPJ, nomori, barisLPJ, KOL, pm };
  TK.lpjExcel = async () => {
    await skrip('vendor/exceljs.min.js'); const wb = new ExcelJS.Workbook(), L = isiLPJ(), ev = TK.ev;
    ev.days.forEach((d, i) => {
      const ws = lembar(wb, ev.days.length > 1 ? `LPJ Hari ${i + 1}` : 'LPJ', true); ws.addRow([(L.org ? L.org + ' - ' : '') + L.judul]).font = { bold: true, size: 14 }; ws.addRow([[C.tanggal(d.date), ev.place, ev.rep.peserta && 'Jumlah peserta: ' + ev.rep.peserta].filter(Boolean).join(' | ')]); ws.addRow([]); ws.addRow(['No', 'Kegiatan', L.pic, 'Rencana mulai', 'Rencana selesai', 'Realisasi mulai', 'Realisasi selesai', 'Selisih durasi (menit)', 'Catatan']); gaya(ws, 4, [5, 34, 22, 11, 11, 11, 11, 13, 40]);
      const jf = m => m == null ? null : (Math.floor(m + 1e-6) % 1440) / 1440;
      C.rekap(d).rows.forEach((o, n) => { const k = 5 + n, r = ws.addRow([n + 1, o.r.t, o.r.c.pic || '', jf(o.ps), jf(o.pe), jf(o.as), jf(o.ae), o.kira ? null : o.dDur != null && o.pe != null ? { formula: `ROUND((MOD(G${k}-F${k},1)-MOD(E${k}-D${k},1))*1440,0)`, result: o.dDur } : o.dDur, o.r.skip ? 'Tidak dilaksanakan. ' + (o.r.note || '') : o.r.note || '']); for (let c = 4; c < 8; c++) r.getCell(c).numFmt = 'hh:mm'; if (o.r.oa) r.getCell(6).numFmt = 'hh:mm"*"'; if (o.r.oz) r.getCell(7).numFmt = 'hh:mm"*"'; if (o.tanda) r.getCell(8).numFmt = '0"*"'; r.eachCell({ includeEmpty: true }, c => { c.border = garis; c.alignment = { vertical: 'top', wrapText: true }; }); });
      if (C.rekap(d).rows.some(o => o.tanda)) ws.addRow([BINTANG]).font = { italic: true };
      if (i === ev.days.length - 1) { ws.addRow([]); for (const [h, t] of [['Ringkasan', L.ringkas], ['Kendala', L.kendala], ['Saran', L.saran]]) if (t) { ws.addRow([h]).font = { bold: true }; const r = ws.addRow([t]); ws.mergeCells(r.number, 1, r.number, 9); r.getCell(1).alignment = { wrapText: true, vertical: 'top' }; r.height = 16 * t.split('\n').reduce((n, l) => n + Math.ceil((l.length || 1) / 130), 0) + 4; }
        const T = [...L.ttd, ...(L.tahu ? [L.tahu] : [])].filter(x => x[0] || x[1]); if (T.length) { ws.addRow([]); const KT = [2, 4, 9], tulis = (f, o = {}) => { const r = ws.addRow([]); T.forEach((x, n) => { const c = r.getCell(KT[n]); c.value = f(x) || ''; c.font = o; }); return r; }; ws.addRow([]).getCell(9).value = L.kota; tulis(x => x[0]); ws.addRow([]).height = 44; tulis(x => x[1] || '(.........................)', { bold: true }); if (T.some(x => x[2])) tulis(x => x[2]); }
        if (d.rows.length <= 20) ws.pageSetup.fitToHeight = 1; }
    });
    await simpanWb(wb, namaBerkas('LPJ'));
  };
  TK.lpjWord = async () => {
    await skrip('vendor/docx.js'); const D = docx, L = isiLPJ(), ev = TK.ev;
    const P = (t, o = {}) => new D.Paragraph({ spacing: { after: 80 }, ...o, children: [new D.TextRun({ text: t, bold: o.bold, size: o.size })] }), H = t => new D.Paragraph({ heading: D.HeadingLevel.HEADING_2, spacing: { before: 240, after: 80 }, keepNext: true, children: [new D.TextRun({ text: t })] });
    const para = (t, nempel) => t.split('\n').filter(x => x.trim()).map((x, i, A) => /^- /.test(x) ? new D.Paragraph({ bullet: { level: 0 }, keepNext: nempel != null && (nempel || i < A.length - 1), children: [new D.TextRun(x.slice(2))] }) : P(x, { alignment: D.AlignmentType.JUSTIFIED, keepNext: nempel != null && (nempel || i < A.length - 1) }));
    const W = [520, 2350, 1500, 1330, 1330, 1130, 1480], sel = (t, i, h) => new D.TableCell({ width: { size: W[i], type: D.WidthType.DXA }, margins: { top: 40, bottom: 40, left: 80, right: 80 }, shading: h ? { fill: 'E9E9E4' } : undefined, children: [new D.Paragraph({ children: [new D.TextRun({ text: t, bold: h, size: 19 })] })] });
    const tabel = d => new D.Table({ columnWidths: W, width: { size: W.reduce((a, b) => a + b), type: D.WidthType.DXA }, rows: [new D.TableRow({ tableHeader: true, children: kolom().map((t, i) => sel(t, i, true)) }), ...barisLPJ(d).map(r => new D.TableRow({ cantSplit: true, children: r.map((t, i) => sel(t, i)) }))] });
    const polos = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' }, tanpa = { top: polos, bottom: polos, left: polos, right: polos, insideHorizontal: polos, insideVertical: polos };
    const isi = [...(L.org ? [P(L.org, { alignment: D.AlignmentType.CENTER, bold: true })] : []), new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, alignment: D.AlignmentType.CENTER, spacing: { after: 240 }, children: [new D.TextRun(L.judul)] }), ...L.info.map(([a, b]) => new D.Paragraph({ tabStops: [{ type: D.TabStopType.LEFT, position: 2200 }], children: [new D.TextRun({ text: a + '\t: ' + b })] })), H('Ringkasan'), ...para(L.ringkas)];
    H && isi.push(H('Realisasi rundown')); ev.days.forEach((d, i) => { if (ev.days.length > 1) isi.push(P(`Hari ${i + 1}${d.date ? ', ' + C.tanggal(d.date) : ''}`, { bold: true, spacing: { before: 160, after: 80 } })); isi.push(tabel(d)); });
    if (adaKira()) isi.push(new D.Paragraph({ spacing: { before: 60 }, children: [new D.TextRun({ text: BINTANG, italics: true, size: 19 })] }));
    if (L.kendala) isi.push(H('Kendala'), ...para(L.kendala, !L.saran)); if (L.saran) isi.push(H('Saran'), ...para(L.saran, true));
    // tanda tangan menempel ke isi di atasnya supaya tidak sendirian di halaman baru
    const N = (t, o = {}) => new D.Paragraph({ keepNext: true, alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: t, bold: o.bold })] }), kol = ([j, n, i]) => [N(j), N(''), N(''), N(''), N(n || '( ........................................ )', { bold: !!n }), ...(i ? [N(i)] : [])];
    const T = (K, w) => new D.Table({ alignment: D.AlignmentType.CENTER, width: { size: w * K.length, type: D.WidthType.DXA }, columnWidths: K.map(() => w), borders: tanpa, rows: [new D.TableRow({ cantSplit: true, children: K.map(k => new D.TableCell({ borders: tanpa, width: { size: w, type: D.WidthType.DXA }, children: kol(k) })) })] });
    const blok = [new D.Paragraph({ spacing: { before: 200, after: 120 }, alignment: D.AlignmentType.RIGHT, children: [new D.TextRun(L.kota)] })]; if (L.ttd.length) blok.push(T(L.ttd, 9640 / Math.max(2, L.ttd.length)));
    if (L.tahu) blok.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { before: 200 }, children: [new D.TextRun('Mengetahui,')] }), T([L.tahu], 4820)); blok.push(new D.Paragraph({}));
    isi.push(new D.Table({ width: { size: 9640, type: D.WidthType.DXA }, columnWidths: [9640], borders: tanpa, rows: [new D.TableRow({ cantSplit: true, children: [new D.TableCell({ borders: tanpa, width: { size: 9640, type: D.WidthType.DXA }, children: blok })] })] }));
    const doc = new D.Document({ styles: { default: { document: { run: { font: 'Calibri', size: 22 } }, heading1: { run: { font: 'Calibri', size: 32, bold: true, color: '000000' } }, heading2: { run: { font: 'Calibri', size: 25, bold: true, color: '000000' } } } }, sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1133, bottom: 1133, left: 1133, right: 1133 } } }, children: isi }] });
    unduh(await D.Packer.toBlob(doc), namaBerkas('LPJ') + '.docx');
  };
  const ttd = ([j, n, i]) => `<div>${esc(j)}\n\n\n\n<b>${esc(n || '( ........................................ )')}</b>${i ? '\n' + esc(i) : ''}</div>`;
  const tab = (h, b) => `<table><thead><tr>${h.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${b.map(r => `<tr>${r.map(x => `<td${/^\d\d:\d\d\*?-(\d\d:\d\d|selesai|berjalan)\*?$/.test(x) ? ' style="white-space:nowrap"' : ''}>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  let isiCetak = null; const cetak = f => { isiCetak = f; print(); }; // Ctrl+P biasa mencetak hal yang sama dengan tombolnya
  let judulLama = ''; addEventListener('beforeprint', () => { const [html, judul] = (isiCetak || (TK.view === 'lpj' ? htmlLPJ : htmlRundown))(); TK.$('#print').innerHTML = html; judulLama ||= document.title; document.title = judul; }); addEventListener('afterprint', () => { isiCetak = null; if (judulLama) document.title = judulLama; judulLama = ''; });
  TK.cetakRundown = ev => cetak(() => htmlRundown(ev)); TK.lpjCetak = () => cetak(htmlLPJ);
  const htmlRundown = (ev = TK.ev) => { return [`${ev.rep.org ? `<p class="c"><b>${esc(ev.rep.org)}</b></p>` : ''}<h1>${esc(ev.name || 'Rundown acara')}</h1><p class="c">${esc(ev.place)}</p>${ev.days.some(C.mulaiHari) ? `<p class="c">${KET}</p>` : ''}` + ev.days.map((d, i) => `<h2>${ev.days.length > 1 ? `Hari ${i + 1} ` : ''}${esc(C.tanggal(d.date))}</h2>` + tab(['No', 'Waktu', 'Kegiatan', ...ev.cols.map(c => c.name)], C.hitung(d, null).filter(o => !o.r.skip).map((o, n) => [n + 1, C.jam(o.s) + '-' + (o.r.d == null && !C.selesai(o.r) ? 'selesai' : C.jam(o.e)), o.r.t, ...ev.cols.map(c => o.r.c[c.id] || '')]))).join(''), namaBerkas(ev.awal ? 'Rencana Rundown' : 'Rundown')]; };
  const htmlLPJ = () => { const L = isiLPJ(); return [`${L.org ? `<p class="c"><b>${esc(L.org)}</b></p>` : ''}<h1>${esc(L.judul)}</h1>${L.info.map(([a, b]) => `<p style="margin:0"><b>${esc(a)}:</b> ${esc(b)}</p>`).join('')}<h2>Ringkasan</h2><p>${esc(L.ringkas)}</p><h2>Realisasi rundown</h2>${TK.ev.days.map((d, i) => (TK.ev.days.length > 1 ? `<p><b>Hari ${i + 1} ${esc(C.tanggal(d.date))}</b></p>` : '') + tab(kolom(), barisLPJ(d))).join('')}${adaKira() ? `<p><i>${BINTANG}</i></p>` : ''}${L.kendala ? `<h2>Kendala</h2><p>${esc(L.kendala)}</p>` : ''}${L.saran ? `<h2>Saran</h2><p>${esc(L.saran)}</p>` : ''}<div class="ttd"><p style="text-align:right">${esc(L.kota)}</p><div class="sign">${L.ttd.map(ttd).join('')}</div>${L.tahu ? `<p class="c" style="margin-top:12pt">Mengetahui,</p><div class="sign" style="margin-top:0">${ttd(L.tahu)}</div>` : ''}</div>`, namaBerkas('LPJ')]; };
})();
