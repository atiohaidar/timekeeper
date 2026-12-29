/* Masuk dan keluar berkas: baca .xlsx/.csv/paste, tulis .xlsx, .docx, dan cetak. */
(function () {
  'use strict';
  const C = Core, { esc } = TK, muat = {};
  const skrip = src => muat[src] ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete muat[src]; no(new Error('Gagal memuat ' + src)); }; document.head.append(s); });
  const unduh = (blob, nama) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); TK.toast('Terunduh: ' + nama); };
  const namaBerkas = p => (p + ' ' + (TK.ev.name || 'acara').replace(new RegExp('^' + p + '\\b\\s*', 'i'), '')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const jamDate = d => C.jam(d.getUTCHours() * 60 + d.getUTCMinutes() + (d.getUTCSeconds() >= 30 ? 1 : 0));
  function sel(cell) {
    let v = cell.value; if (cell.isMerged && cell.master !== cell) return '';
    if (v && typeof v === 'object' && !(v instanceof Date)) { if ('result' in v || 'formula' in v || 'sharedFormula' in v) v = v.result ?? ''; else if (v.richText) v = v.richText.map(x => x.text).join(''); else if ('text' in v) v = v.text?.richText ? v.text.richText.map(x => x.text).join('') : v.text; else if (v.error) v = ''; }
    if (v instanceof Date) return v.getUTCFullYear() < 1901 ? jamDate(v) : /h/i.test(cell.numFmt || '') && !/[dy]/i.test(cell.numFmt || '') ? jamDate(v) : v.toISOString().slice(0, 10);
    if (typeof v === 'number' && /h/i.test(cell.numFmt || '')) return C.jam((v % 1) * 1440 + .01);
    return String(v ?? '').trim();
  }
  async function bacaFile(file) {
    let hasil = [], nama = file.name.replace(/\.\w+$/, '').replace(/[_]+/g, ' ').replace(/^rundown\s+/i, '').replace(/^./, x => x.toUpperCase());
    if (/\.xlsx$/i.test(file.name)) {
      await skrip('vendor/exceljs.min.js'); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer());
      wb.eachSheet(ws => { if (ws.state && ws.state !== 'visible') return; const M = []; ws.eachRow(r => { const a = []; for (let i = 1; i <= Math.min(ws.columnCount, 40); i++) a.push(sel(r.getCell(i))); M.push(a); }); const x = C.bacaRundown(M); if (x) { if (x.days.length === 1 && !x.days[0].date) x.days[0].date = C.bacaTanggal(ws.name); hasil.push(x); } });
    } else if (/\.xls$/i.test(file.name)) throw new Error('Berkas .xls lama belum bisa dibaca. Simpan ulang sebagai .xlsx, atau salin tabelnya lalu tempel di sini.');
    else { const x = C.bacaRundown(C.pecah(await file.text())); if (x) hasil.push(x); }
    if (!hasil.length) throw new Error('Tidak ada tabel rundown yang terbaca. Pastikan ada kolom kegiatan, dan kolom waktu atau durasi.');
    return { x: gabung(hasil), nama };
  }
  /** Satukan beberapa lembar jadi beberapa hari dengan kolom yang sama namanya disatukan. */
  function gabung(H) {
    const out = H[0]; for (const h of H.slice(1)) { out.judul ||= h.judul; out.tempat ||= h.tempat; const peta = {}; for (const c of h.cols) { let a = out.cols.find(y => y.name.toLowerCase() === c.name.toLowerCase()); if (!a) { a = c; if (out.cols.some(y => y.id === a.id)) a.id = C.uid(); out.cols.push(a); } peta[c.id] = a.id; } for (const d of h.days) { for (const r of d.rows) r.c = Object.fromEntries(Object.entries(r.c).map(([k, v]) => [peta[k] || k, v])); out.days.push(d); } }
    return out;
  }
  const tempatSama = (ev, cols) => { const peta = {}; for (const c of cols) { let a = ev.cols.find(y => y.name.toLowerCase() === c.name.toLowerCase() || (c.id.length < 4 && y.id === c.id)); if (!a) { a = { ...c, id: ev.cols.some(y => y.id === c.id) ? C.uid() : c.id }; ev.cols.push(a); } peta[c.id] = a.id; } return peta; };
  const jumlah = x => x.days.reduce((n, d) => n + d.rows.length, 0);
  function pasang(x, cara, nama) {
    TK.ubah((ev, day) => {
      const peta = cara === 'ganti' ? (ev.cols = x.cols.length ? x.cols.map(c => ({ ...c })) : ev.cols, null) : tempatSama(ev, x.cols);
      if (peta) for (const d of x.days) for (const r of d.rows) r.c = Object.fromEntries(Object.entries(r.c).map(([k, v]) => [peta[k], v]));
      if (cara === 'ganti') { x.days.forEach((d, i) => { d.date ||= i === 0 ? ev.days[0].date : ''; }); ev.days = x.days; if (!ev.name) ev.name = x.judul || nama || ''; if (!ev.place) ev.place = x.tempat || ''; TK.day = 0; }
      else { for (const r of x.days[0].rows) day.rows.push(r); if (x.days.length > 1) ev.days.splice(TK.day + 1, 0, ...x.days.slice(1)); }
    });
    const n = jumlah(x), kosong = x.days.reduce((k, d) => k + d.rows.filter(r => r.d == null).length, 0);
    TK.toast(`${n} sesi masuk${x.days.length > 1 ? ` untuk ${x.days.length} hari` : ''}.` + (kosong ? ` ${kosong} sesi belum ada durasinya.` : ' Jam sudah dihitung.'), 'Urungkan', TK.undo);
  }
  TK.masuk = (x, nama, bawah) => {
    if (!TK.ev.days.some(d => d.rows.length)) return pasang(x, 'ganti', nama);
    TK.dialog(`<h2>${jumlah(x)} sesi terbaca</h2><p class="help">Acara ini sudah berisi jadwal. Mau diapakan?</p><div class="end"><button type="button" data-no class="l">Batal</button><button type="button" id="mT" class="${bawah ? 'pri' : ''}">Tambah di bawah</button><button type="button" id="mB">Jadikan acara baru</button><button type="button" id="mG" class="${bawah ? '' : 'pri'}">Ganti jadwal</button></div>`, d => {
      TK.$('.pri', d).focus(); TK.$('#mG').onclick = () => { d.close(); pasang(x, 'ganti', nama); }; TK.$('#mT').onclick = () => { d.close(); pasang(x, 'tambah'); };
      TK.$('#mB').onclick = () => { d.close(); TK.tambahAcara(C.acaraBaru({ name: x.judul || nama || 'Acara baru', place: x.tempat || '', cols: x.cols, days: x.days })); };
    });
  };
  TK.bukaFile = async f => { if (!f) return; TK.toast('Membaca ' + f.name + '...'); try { const { x, nama } = await bacaFile(f); TK.toast(''); TK.masuk(x, nama); } catch (e) { TK.toast(e.message || 'Berkas tidak terbaca.'); } };
  TK.tempel = () => TK.dialog(`<h2>Tempel rundown</h2><p class="help">Salin tabelnya dari Excel, Google Sheets, atau WhatsApp, lalu tempel di sini. Judul kolom ikut terbaca.</p><textarea id="px" rows="9" placeholder="08.00-08.30   Registrasi   Budi"></textarea><p id="pm" class="dangertext"></p><div class="end"><button type="button" data-no>Batal</button><button type="button" data-ok class="pri" id="po">Masukkan</button></div>`, d => {
    TK.$('#px').focus(); TK.$('#po').onclick = () => { const x = C.bacaRundown(C.pecah(TK.$('#px').value)); if (!x) { TK.$('#pm').textContent = 'Belum terbaca sebagai rundown. Tiap baris butuh nama kegiatan dan jam atau durasi.'; return; } d.close(); TK.masuk(x); };
  });

  // ---------- keluar ----------
  const garis = { top: { style: 'thin', color: { argb: 'FFBBBBB4' } }, left: { style: 'thin', color: { argb: 'FFBBBBB4' } }, bottom: { style: 'thin', color: { argb: 'FFBBBBB4' } }, right: { style: 'thin', color: { argb: 'FFBBBBB4' } } };
  const gaya = (ws, n, w) => { const r = ws.getRow(n); r.eachCell(c => { c.font = { bold: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9E9E4' } }; c.border = garis; c.alignment = { vertical: 'middle', wrapText: true }; }); w.forEach((x, i) => ws.getColumn(i + 1).width = x); };
  const lembar = (wb, nama, land) => wb.addWorksheet(nama, { pageSetup: { paperSize: 9, orientation: land ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const simpanWb = async (wb, nama) => unduh(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nama + '.xlsx');
  const labelHari = (d, i) => TK.ev.days.length > 1 ? `Hari ${i + 1}` : 'Rundown';
  TK.unduhExcel = async () => {
    await skrip('vendor/exceljs.min.js'); const wb = new ExcelJS.Workbook(), ev = TK.ev;
    ev.days.forEach((d, i) => {
      const ws = lembar(wb, labelHari(d, i), ev.cols.length > 2); ws.addRow([ev.name || 'Rundown acara']).font = { bold: true, size: 14 }; ws.addRow([[C.tanggal(d.date), ev.place].filter(Boolean).join(', ')]); ws.addRow([]);
      ws.addRow(['No', 'Mulai', 'Selesai', 'Durasi (menit)', 'Kegiatan', ...ev.cols.map(c => c.name)]); gaya(ws, 4, [5, 9, 9, 10, 38, ...ev.cols.map(() => 24)]); ws.pageSetup.printTitlesRow = '4:4';
      const V = C.hitung(d, null).filter(o => !o.r.skip); V.forEach((o, n) => {
        const k = 5 + n, s = (o.s % 1440) / 1440, e = (o.e % 1440) / 1440;
        const r = ws.addRow([n + 1, n && o.r.l == null ? { formula: `C${k - 1}`, result: s } : s, { formula: `MOD(B${k}+D${k}/1440,1)`, result: e }, o.r.d ?? null, o.r.t, ...ev.cols.map(c => o.r.c[c.id] || '')]);
        r.getCell(2).numFmt = r.getCell(3).numFmt = 'hh:mm'; r.eachCell({ includeEmpty: true }, c => { c.border = garis; c.alignment = { vertical: 'top', wrapText: true }; });
      });
      if (V.length) ws.addRow([null, null, null, { formula: `SUM(D5:D${4 + V.length})`, result: V.reduce((n, o) => n + (o.r.d || 0), 0) }, 'Total']).font = { bold: true };
    });
    await simpanWb(wb, namaBerkas('Rundown'));
  };
  const isiLPJ = () => {
    const ev = TK.ev, R = ev.rep; return { ev, judul: 'Laporan Pelaksanaan ' + (ev.name || 'Acara'), ringkas: R.ringkasan ?? C.ringkasan(ev), kendala: R.kendala ?? C.kendala(ev), saran: R.saran || '', info: [['Nama acara', ev.name], ['Tanggal', ev.days.map(d => C.tanggal(d.date)).filter(Boolean).join('; ')], ['Tempat', ev.place], ['Jumlah peserta', /^\d+$/.test(R.peserta || '') ? R.peserta + ' orang' : R.peserta]].filter(x => x[1]), kota: [R.kota, R.tgl ?? C.tanggal(ev.days.at(-1).date).replace(/^\S+,\s*/, '')].filter(Boolean).join(', '),
      ttd: [[R.j1 ?? 'Ketua Panitia', R.n1, R.i1], [R.j2 ?? 'Sekretaris', R.n2, R.i2]].filter(x => x[0] || x[1]), tahu: R.n3 || R.j3 ? [R.j3 || '', R.n3, R.i3] : null };
  };
  const pm = n => n == null ? '-' : n === 0 ? 'Sesuai' : (n > 0 ? '+' : '-') + Math.abs(n) + ' menit';
  const barisLPJ = d => C.rekap(d).rows.map((o, i) => [String(i + 1), o.r.t, o.r.c.pic || '', o.ps == null ? 'Tambahan' : C.jam(o.ps) + '-' + C.jam(o.pe), o.r.skip ? 'Tidak dilaksanakan' : o.as == null ? '-' : C.jam(o.as) + '-' + C.jam(o.ae), o.r.skip ? '-' : pm(o.dDur), o.r.note || '']);
  const KOL = ['No', 'Kegiatan', 'PIC', 'Rencana', 'Realisasi', 'Selisih durasi', 'Catatan'];
  TK.lpj = { isiLPJ, barisLPJ, KOL, pm };
  TK.lpjExcel = async () => {
    await skrip('vendor/exceljs.min.js'); const wb = new ExcelJS.Workbook(), L = isiLPJ(), ev = TK.ev;
    ev.days.forEach((d, i) => {
      const ws = lembar(wb, ev.days.length > 1 ? `LPJ Hari ${i + 1}` : 'LPJ', true); ws.addRow([L.judul]).font = { bold: true, size: 14 }; ws.addRow([[C.tanggal(d.date), ev.place, ev.rep.peserta && 'Jumlah peserta: ' + ev.rep.peserta].filter(Boolean).join(' | ')]); ws.addRow([]); ws.addRow(['No', 'Kegiatan', 'PIC', 'Rencana mulai', 'Rencana selesai', 'Realisasi mulai', 'Realisasi selesai', 'Selisih durasi (menit)', 'Catatan']); gaya(ws, 4, [5, 34, 22, 11, 11, 11, 11, 13, 40]);
      const jf = m => m == null ? null : (Math.floor(m + 1e-6) % 1440) / 1440;
      C.rekap(d).rows.forEach((o, n) => { const k = 5 + n, r = ws.addRow([n + 1, o.r.t, o.r.c.pic || '', jf(o.ps), jf(o.pe), jf(o.as), jf(o.ae), o.dDur != null && o.ps != null ? { formula: `ROUND((MOD(G${k}-F${k},1)-MOD(E${k}-D${k},1))*1440,0)`, result: o.dDur } : o.dDur, o.r.skip ? 'Tidak dilaksanakan. ' + (o.r.note || '') : o.r.note || '']); for (let c = 4; c < 8; c++) r.getCell(c).numFmt = 'hh:mm'; r.eachCell({ includeEmpty: true }, c => { c.border = garis; c.alignment = { vertical: 'top', wrapText: true }; }); });
      if (i === 0) { ws.addRow([]); for (const [h, t] of [['Ringkasan', L.ringkas], ['Kendala', L.kendala], ['Saran', L.saran], ['Tanda tangan', [L.kota, ...L.ttd.concat(L.tahu ? [L.tahu] : []).filter(x => x[1]).map(x => `${x[0]}: ${x[1]}${x[2] ? ` (${x[2]})` : ''}`)].filter(Boolean).join('\n')]]) if (t) { ws.addRow([h]).font = { bold: true }; const r = ws.addRow([t]); ws.mergeCells(r.number, 1, r.number, 9); r.getCell(1).alignment = { wrapText: true, vertical: 'top' }; r.height = 16 * t.split('\n').reduce((n, l) => n + Math.ceil((l.length || 1) / 130), 0) + 4; } }
    });
    await simpanWb(wb, namaBerkas('LPJ'));
  };
  TK.lpjWord = async () => {
    await skrip('vendor/docx.js'); const D = docx, L = isiLPJ(), ev = TK.ev;
    const P = (t, o = {}) => new D.Paragraph({ spacing: { after: 80 }, ...o, children: [new D.TextRun({ text: t, bold: o.bold, size: o.size })] }), H = t => new D.Paragraph({ heading: D.HeadingLevel.HEADING_2, spacing: { before: 240, after: 80 }, keepNext: true, children: [new D.TextRun({ text: t })] });
    const para = (t, nempel) => t.split('\n').filter(x => x.trim()).map((x, i, A) => /^- /.test(x) ? new D.Paragraph({ bullet: { level: 0 }, keepNext: !!nempel && i === A.length - 1, children: [new D.TextRun(x.slice(2))] }) : P(x, { alignment: D.AlignmentType.JUSTIFIED, keepNext: !!nempel && i === A.length - 1 }));
    const W = [520, 2350, 1500, 1330, 1330, 1130, 1480], sel = (t, i, h) => new D.TableCell({ width: { size: W[i], type: D.WidthType.DXA }, margins: { top: 40, bottom: 40, left: 80, right: 80 }, shading: h ? { fill: 'E9E9E4' } : undefined, children: [new D.Paragraph({ children: [new D.TextRun({ text: t, bold: h, size: 19 })] })] });
    const tabel = d => new D.Table({ columnWidths: W, width: { size: W.reduce((a, b) => a + b), type: D.WidthType.DXA }, rows: [new D.TableRow({ tableHeader: true, children: KOL.map((t, i) => sel(t, i, true)) }), ...barisLPJ(d).map(r => new D.TableRow({ cantSplit: true, children: r.map((t, i) => sel(t, i)) }))] });
    const polos = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' }, tanpa = { top: polos, bottom: polos, left: polos, right: polos, insideHorizontal: polos, insideVertical: polos };
    const isi = [new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, alignment: D.AlignmentType.CENTER, spacing: { after: 240 }, children: [new D.TextRun(L.judul)] }), ...L.info.map(([a, b]) => new D.Paragraph({ tabStops: [{ type: D.TabStopType.LEFT, position: 2200 }], children: [new D.TextRun({ text: a + '\t: ' + b })] })), H('Ringkasan'), ...para(L.ringkas)];
    H && isi.push(H('Realisasi rundown')); ev.days.forEach((d, i) => { if (ev.days.length > 1) isi.push(P(`Hari ${i + 1}${d.date ? ', ' + C.tanggal(d.date) : ''}`, { bold: true, spacing: { before: 160, after: 80 } })); isi.push(tabel(d)); });
    if (L.kendala) isi.push(H('Kendala'), ...para(L.kendala, !L.saran)); if (L.saran) isi.push(H('Saran'), ...para(L.saran, true));
    // tanda tangan menempel ke isi di atasnya supaya tidak sendirian di halaman baru
    const N = (t, o = {}) => new D.Paragraph({ keepNext: true, alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: t, bold: o.bold })] }), kol = ([j, n, i]) => [N(j), N(''), N(''), N(''), N(n || '( ........................................ )', { bold: !!n }), ...(i ? [N(i)] : [])];
    const T = (K, w) => new D.Table({ alignment: D.AlignmentType.CENTER, width: { size: w * K.length, type: D.WidthType.DXA }, columnWidths: K.map(() => w), borders: tanpa, rows: [new D.TableRow({ cantSplit: true, children: K.map(k => new D.TableCell({ borders: tanpa, width: { size: w, type: D.WidthType.DXA }, children: kol(k) })) })] });
    isi.push(new D.Paragraph({ keepNext: true, spacing: { before: 280, after: 120 }, alignment: D.AlignmentType.RIGHT, children: [new D.TextRun(L.kota)] })); if (L.ttd.length) isi.push(T(L.ttd, 9640 / Math.max(2, L.ttd.length)));
    if (L.tahu) isi.push(new D.Paragraph({ keepNext: true, alignment: D.AlignmentType.CENTER, spacing: { before: 200 }, children: [new D.TextRun('Mengetahui,')] }), T([L.tahu], 4820));
    const doc = new D.Document({ styles: { default: { document: { run: { font: 'Calibri', size: 22 } }, heading1: { run: { font: 'Calibri', size: 32, bold: true, color: '000000' } }, heading2: { run: { font: 'Calibri', size: 25, bold: true, color: '000000' } } } }, sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1133, bottom: 1133, left: 1133, right: 1133 } } }, children: isi }] });
    unduh(await D.Packer.toBlob(doc), namaBerkas('LPJ') + '.docx');
  };
  const ttd = ([j, n, i]) => `<div>${esc(j)}\n\n\n\n<b>${esc(n || '( ........................................ )')}</b>${i ? '\n' + esc(i) : ''}</div>`;
  const tab = (h, b) => `<table><thead><tr>${h.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${b.map(r => `<tr>${r.map(x => `<td${/^\d\d:\d\d-\d\d:\d\d$/.test(x) ? ' style="white-space:nowrap"' : ''}>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const cetak = (html, judul) => { TK.$('#print').innerHTML = html; const t = document.title; document.title = judul; print(); document.title = t; };
  TK.cetakRundown = () => { const ev = TK.ev; cetak(`<h1>${esc(ev.name || 'Rundown acara')}</h1><p class="c">${esc(ev.place)}</p>` + ev.days.map((d, i) => `<h2>${ev.days.length > 1 ? `Hari ${i + 1} ` : ''}${esc(C.tanggal(d.date))}</h2>` + tab(['No', 'Waktu', 'Kegiatan', ...ev.cols.map(c => c.name)], C.hitung(d, null).filter(o => !o.r.skip).map((o, n) => [n + 1, C.jam(o.s) + '-' + C.jam(o.e), o.r.t, ...ev.cols.map(c => o.r.c[c.id] || '')]))).join(''), namaBerkas('Rundown')); };
  TK.lpjCetak = () => { const L = isiLPJ(); cetak(`<h1>${esc(L.judul)}</h1>${L.info.map(([a, b]) => `<p style="margin:0"><b>${esc(a)}:</b> ${esc(b)}</p>`).join('')}<h2>Ringkasan</h2><p>${esc(L.ringkas)}</p><h2>Realisasi rundown</h2>${TK.ev.days.map((d, i) => (TK.ev.days.length > 1 ? `<p><b>Hari ${i + 1} ${esc(C.tanggal(d.date))}</b></p>` : '') + tab(KOL, barisLPJ(d))).join('')}${L.kendala ? `<h2>Kendala</h2><p>${esc(L.kendala)}</p>` : ''}${L.saran ? `<h2>Saran</h2><p>${esc(L.saran)}</p>` : ''}<div class="ttd"><p style="text-align:right">${esc(L.kota)}</p><div class="sign">${L.ttd.map(ttd).join('')}</div>${L.tahu ? `<p class="c" style="margin-top:12pt">Mengetahui,</p><div class="sign" style="margin-top:0">${ttd(L.tahu)}</div>` : ''}</div>`, namaBerkas('LPJ')); };
})();
