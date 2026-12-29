/* Tahap Susun: grid yang tombol-tombolnya sama dengan Excel, dan daftar kartu di layar sempit. */
(function () {
  'use strict';
  const C = Core, { $, esc } = TK;
  let S = { r: 0, c: 3, r2: 0, c2: 3 }, tabC = null, ed = null, drag = null;
  const sempit = TK.sempit = () => innerWidth < 821;
  const kolom = () => [{ k: 's', n: 'Mulai' }, { k: 'e', n: 'Selesai' }, { k: 'd', n: 'Durasi' }, { k: 't', n: 'Kegiatan' }, ...TK.ev.cols.map(c => ({ k: 'c', id: c.id, n: c.name }))];
  const area = () => ({ r0: Math.min(S.r, S.r2), r1: Math.max(S.r, S.r2), c0: Math.min(S.c, S.c2), c1: Math.max(S.c, S.c2) });
  const teks = (o, k) => !o ? '' : k.k === 's' ? C.jam(o.s) : k.k === 'e' ? (o.r.d == null ? '' : C.jam(o.e)) : k.k === 'd' ? (o.r.d ?? '') + '' : k.k === 't' ? o.r.t : o.r.c[k.id] || '';

  /** Tulis satu sel. Mengembalikan pesan kesalahan bila isinya tidak masuk akal. */
  function tulis(day, i, k, v) {
    v = String(v).trim(); let r = day.rows[i];
    if (!r) { if (!v) return; r = C.barisBaru(); day.rows.push(r); C.segarkan(day); i = day.rows.length - 1; }
    if (k.k === 't') { r.t = v; return; }
    if (k.k === 'c') { if (v) r.c[k.id] = v; else delete r.c[k.id]; return; }
    if (r.a != null) return 'Sesi ini sudah berjalan. Koreksi jam nyatanya di LPJ.';
    if (k.k === 'd') { if (!v) { r.d = null; return; } const n = C.bacaDurasi(v); if (n == null || n > 1440) return `"${v}" bukan durasi. Contoh: 30 atau 1 jam 30 menit.`; r.d = n; return; }
    const h = C.hitung(day, C.mulaiHari(day) ? C.keMenit(day, Date.now()) : null)[i];
    if (k.k === 's') {
      if (!v) { r.l = null; return; } let m = C.bacaJam(v); if (m == null) return `"${v}" bukan jam. Contoh: 08:30.`;
      if (i === 0 && !C.mulaiHari(day)) { day.start = m; r.l = null; return; }
      if (m < h.s - 720) m += 1440; if (r.l == null && Math.abs(m - h.s) < 1) return;
      r.l = m; return;
    }
    if (!v) return; let m = C.bacaJam(v); if (m == null) return `"${v}" bukan jam. Contoh: 09:00.`; if (m < h.s) m += 1440; if (m - h.s > 900) return `Jam selesai ${v} lebih awal dari jam mulai.`; r.d = Math.round(m - h.s);
  }
  const lain = d => { const r = d.rows[S.r]; return r && r.l != null; };

  // ---------- gambar ----------
  TK.susun = el => {
    const day = TK.hari(), H = TK.hitung(day), K = kolom(), n = H.length;
    if (!n && !TK.ketik) { kosong(el); return; }
    S.r = Math.min(S.r, n); S.r2 = Math.min(S.r2, n); S.c = Math.min(S.c, K.length - 1); S.c2 = Math.min(S.c2, K.length - 1);
    const sx = $('.gridwrap')?.scrollLeft || 0;
    el.innerHTML = `<div class="bar"><label>Tanggal <input type="date" id="tgl" value="${esc(day.date)}"></label><label class="pl">Tempat <input id="tmp" value="${esc(TK.ev.place)}" placeholder="Belum diisi"></label><span class="sp"></span>
      <button id="bU" ${TK.undoS.length ? '' : 'disabled'} title="Ctrl+Z">Urungkan</button><button id="bM">Masukkan dari Excel</button><button id="bB" class="pri">Bagikan / unduh</button></div>`
      + (sempit() ? kartu(day, H) : tabel(day, H, K)) + kaki(day, H);
    $('#tgl').onchange = e => TK.ubah((ev, d) => { d.date = e.target.value; }); $('#tmp').onchange = e => TK.ubah(ev => { ev.place = e.target.value.trim(); });
    $('#bU').onclick = TK.undo; $('#bM').onclick = e => TK.menu(e.currentTarget, [{ t: 'Tempel tabel', k: 'Ctrl+V', f: TK.tempel }, { t: 'Buka berkas Excel atau CSV', f: () => $('#file').click() }]);
    $('#bB').onclick = e => bagikan(e.currentTarget);
    if (sempit()) pasangKartu(el, day); else { const w = $('.gridwrap'); w.scrollLeft = sx; pasangGrid(w, day, H, K); }
  };
  function bagikan(at) {
    const pic = [...new Set(TK.ev.days.flatMap(d => d.rows.map(r => (r.c.pic || '').trim())).filter(Boolean))].sort();
    TK.menu(at, [{ t: 'Salin teks untuk WhatsApp', f: () => TK.salin(C.teksRundown(TK.ev), 'Rundown tersalin. Tinggal tempel di WhatsApp.') }, ...(pic.length ? [{ t: 'Salin jadwal satu orang', f: () => TK.menu(at, pic.map(p => ({ t: p, f: () => TK.salin(C.teksRundown(TK.ev, p), `Jadwal ${p} tersalin.`) }))) }] : []), '-', { t: 'Unduh Excel (.xlsx)', f: TK.unduhExcel }, { t: 'Cetak atau simpan PDF', f: TK.cetakRundown }]);
  }
  const info = (o, buka, tutup) => o.over ? `${buka}bad${tutup(`Lewat ${o.over} menit dari jam terkunci ${C.jam(o.r.l)}. Pendekkan sesi di atasnya.`)}` : o.gap ? `${buka}${tutup(`Jeda ${C.lama(o.gap)}`)}` : '';
  function tabel(day, H, K) {
    const mulai = C.mulaiHari(day);
    return `<div class="gridwrap" tabindex="0" role="grid" aria-label="Rundown. Ketik langsung di sel, seperti di Excel."><table class="grid"><thead><tr><th>No</th>${K.map((k, i) => `<th data-h="${i}">${esc(k.n)}${k.k === 'd' ? ' (mnt)' : ''}</th>`).join('')}<th class="act"><button class="flat" id="addC" title="Tambah kolom" aria-label="Tambah kolom">+</button></th></tr></thead><tbody>`
      + H.map((o, i) => info(o, '<tr class="info ', t => `"><td colspan="${K.length + 2}">${t}</td></tr>`) + `<tr data-r="${i}" class="${o.r.skip ? 'skip' : C.selesai(o.r) ? 'done' : C.jalan(o.r) ? 'run' : ''}"><td class="no" title="Tarik untuk memindah, klik kanan untuk pilihan">${i + 1}</td>`
        + K.map((k, c) => { const t = teks(o, k), old = mulai && k.k === 's' && o.r.b != null && Math.abs(o.r.b - o.s) >= 1 ? `<span class="old">${C.jam(o.r.b)}</span>` : ''; return `<td data-c="${c}" class="${k.k === 't' ? 'name' : k.k === 'c' ? 'x' : 't'}${k.k === 'd' && o.r.d == null ? ' need' : ''}">${old}${k.k === 'd' && o.r.d == null ? 'isi' : esc(t)}${k.k === 's' && o.r.l != null ? '<span class="lk" title="Jam ini tidak ikut bergeser">terkunci</span>' : ''}</td>`; }).join('')
        + `<td class="act"><button data-m="${i}" aria-label="Pilihan sesi ${i + 1}" tabindex="-1">⋯</button></td></tr>`).join('')
      + `<tr class="ghost" data-r="${H.length}"><td class="no">+</td>${K.map((k, c) => `<td data-c="${c}" class="${k.k === 't' ? 'name' : k.k === 'c' ? 'x' : 't'}">${k.k === 't' ? 'Ketik sesi baru di sini' : ''}</td>`).join('')}<td class="act"></td></tr></tbody></table></div>`;
  }
  function kaki(day, H) {
    const v = H.filter(o => !o.r.skip), need = v.filter(o => o.r.d == null).length; if (!v.length) return '<p class="sum">Isi durasi dan nama kegiatan. Jam mulai dan selesai terhitung sendiri.</p>';
    return `<p class="sum"><span><b>${v.length}</b> sesi</span><span>Mulai <b class="num">${C.jam(v[0].s)}</b>, selesai <b class="num">${C.jam(C.akhir(H))}</b></span><span>Total <b>${C.lama(C.akhir(H) - v[0].s)}</b></span>${need ? `<span class="tag warn">${need} sesi belum ada durasi</span>` : ''}</p>`;
  }
  function kosong(el) {
    el.innerHTML = `<div class="empty"><div><h1>Mulai dari rundown yang sudah ada</h1><p class="help">Jam mulai dan selesai dihitung sendiri. Geser, hapus, atau ubah satu sesi, sisanya ikut menyesuaikan.</p></div>
      <div class="drop" id="drop"><h3>Tempel tabel dari Excel atau Google Sheets</h3><p class="help">${sempit() ? 'Teks rundown dari WhatsApp juga bisa.' : 'Salin tabelnya, lalu tekan Ctrl+V di halaman ini. Bisa juga tarik berkas Excel ke sini. Teks rundown dari WhatsApp juga terbaca.'}</p><div class="row"><button class="pri" id="k1">Tempel tabel</button><button id="k2">Buka berkas Excel</button></div></div>
      <div class="row"><button id="k3">Ketik dari kosong</button><button class="flat" id="k4">Lihat contoh</button></div></div>`;
    $('#k1').onclick = TK.tempel; $('#k2').onclick = () => $('#file').click(); $('#k4').onclick = () => TK.tambahAcara(TK.contoh());
    $('#k3').onclick = () => { if (sempit()) return edit(null); TK.ketik = true; S = { r: 0, c: 2, r2: 0, c2: 2 }; TK.render(); $('.gridwrap').focus(); };
  }

  // ---------- grid ----------
  function sorot(w) {
    const a = area(); for (const td of w.querySelectorAll('.sel,.cur')) td.classList.remove('sel', 'cur');
    for (const tr of w.querySelectorAll('tr[data-r]')) { const r = +tr.dataset.r; if (r < a.r0 || r > a.r1) continue; for (const td of tr.querySelectorAll('td[data-c]')) { const c = +td.dataset.c; if (c >= a.c0 && c <= a.c1 && (a.r0 !== a.r1 || a.c0 !== a.c1)) td.classList.add('sel'); if (r === S.r && c === S.c) { td.classList.add('cur'); td.id = 'aktif'; w.setAttribute('aria-activedescendant', 'aktif'); } else if (td.id) td.removeAttribute('id'); } }
  }
  const sel = (w, r, c) => w.querySelector(`tr[data-r="${r}"] td[data-c="${c}"]`);
  function ke(w, r, c, luas) {
    const n = TK.hari().rows.length, m = kolom().length - 1; r = Math.max(0, Math.min(n, r)); c = Math.max(0, Math.min(m, c));
    if (luas) { S.r2 = r; S.c2 = c; } else S = { r, c, r2: r, c2: c }; sorot(w); sel(w, r, c)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function buka(w, awal) {
    const td = sel(w, S.r, S.c), k = kolom()[S.c], o = TK.hitung()[S.r]; if (!td) return; const lama = teks(o, k);
    ed = document.createElement('input'); ed.className = 'ed'; ed.value = awal ?? lama; ed.setAttribute('aria-label', k.n); ed.autocomplete = 'off';
    if (k.k === 'c' || k.k === 't') { const L = [...new Set(TK.ev.days.flatMap(d => d.rows.map(r => k.k === 't' ? '' : r.c[k.id])).filter(Boolean))]; if (L.length && k.k === 'c') { const dl = document.createElement('datalist'); dl.id = 'dl'; dl.innerHTML = L.map(x => `<option value="${esc(x)}">`).join(''); td.append(dl); ed.setAttribute('list', 'dl'); } }
    td.append(ed); ed.focus(); if (awal == null) ed.select(); let beres = false;
    const tutup = (simpan, dr, dc, tab) => {
      if (beres) return; beres = true; const v = ed.value; ed.remove(); ed = null; w.focus({ preventScroll: true });
      const r = S.r, c = S.c, baris = TK.hari().rows[r]; let err;
      const kunciLama = baris?.l;
      if (simpan && v !== lama) { TK.ubah((ev, d) => { err = tulis(d, r, k, v); }); const b = TK.hari().rows[r]; if (err) TK.toast(err); else if (k.k === 's' && b && b.l != null && b.l !== kunciLama) TK.toast(`Jam ${C.jam(b.l)} dikunci, tidak ikut bergeser.`, 'Jangan kunci', TK.undo); }
      else TK.render();
      const w2 = $('.gridwrap'); if (!w2) return; w2.focus({ preventScroll: true }); let nr = r + dr, nc = c + dc;
      if (tab) { tabC ??= c; if (nc >= kolom().length) { nr++; nc = tabC; } if (nc < 0) nc = 0; } else if (dr) { if (tabC != null) nc = tabC; tabC = null; }
      ke(w2, nr, nc);
    };
    ed.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); tutup(true, e.shiftKey ? -1 : 1, 0); } else if (e.key === 'Tab') { e.preventDefault(); tutup(true, 0, e.shiftKey ? -1 : 1, true); } else if (e.key === 'Escape') tutup(false, 0, 0); else if (awal != null && k.k !== 'c' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); tutup(true, e.key === 'ArrowDown' ? 1 : -1, 0); } };
    ed.onblur = () => tutup(true, 0, 0);
  }
  const ubahBaris = {
    sisip: i => { TK.ubah((ev, d) => d.rows.splice(i, 0, C.barisBaru())); S = { r: i, c: 2, r2: i, c2: 2 }; TK.render(); fokus(); },
    hapus: (a, b) => { const d = TK.hari(); b = Math.min(b, d.rows.length - 1); if (b < a) return; const x = d.rows.slice(a, b + 1); if (x.some(r => r.a != null)) return TK.toast('Sesi yang sudah berjalan tidak bisa dihapus.'); TK.ubah((ev, d) => d.rows.splice(a, b - a + 1), x.length > 1 ? `${x.length} sesi dihapus. Jam menyesuaikan.` : `"${x[0].t || 'Sesi kosong'}" dihapus. Jam menyesuaikan.`); fokus(); },
    duplikat: i => { TK.ubah((ev, d) => { const r = d.rows[i]; d.rows.splice(i + 1, 0, C.barisBaru({ t: r.t, d: r.d, c: { ...r.c } })); }); S = { r: i + 1, c: 3, r2: i + 1, c2: 3 }; TK.render(); fokus(); },
    geser: (i, k) => { const d = TK.hari(), j = i + k; if (!d.rows[j] || !d.rows[i]) return; if (d.rows[i].a != null || d.rows[j].a != null) return TK.toast('Sesi yang sudah berjalan tidak bisa dipindah.'); const ids = d.rows.map(r => r.id);[ids[i], ids[j]] = [ids[j], ids[i]]; S.r = S.r2 = j; TK.ubah((ev, d) => C.pindah(d, ids)); fokus(); },
    kunci: i => TK.ubah((ev, d) => { const o = TK.hitung(d)[i], r = d.rows[i]; if (r.l != null) r.l = null; else r.l = Math.floor(o.s); }),
    lewati: i => TK.ubah((ev, d) => { d.rows[i].skip = !d.rows[i].skip; })
  };
  TK.baris = ubahBaris;
  const fokus = () => $('.gridwrap')?.focus({ preventScroll: true });
  function menuBaris(at, i) {
    const r = TK.hari().rows[i]; if (!r) return;
    TK.menu(at, [{ t: 'Sisipkan sesi di atas', k: 'Ctrl +', f: () => ubahBaris.sisip(i) }, { t: 'Sisipkan sesi di bawah', f: () => ubahBaris.sisip(i + 1) }, { t: 'Gandakan', f: () => ubahBaris.duplikat(i) }, { t: 'Naikkan', k: 'Alt ↑', f: () => ubahBaris.geser(i, -1) }, { t: 'Turunkan', k: 'Alt ↓', f: () => ubahBaris.geser(i, 1) }, ...(r.a == null ? ['-', { t: r.l != null ? 'Lepas kunci jam' : 'Kunci jam mulai (tidak ikut bergeser)', f: () => ubahBaris.kunci(i) }, { t: 'Hapus sesi', k: 'Ctrl -', bad: true, f: () => ubahBaris.hapus(i, i) }] : [])]);
  }
  function menuKolom(at, i) {
    const k = kolom()[i]; if (k.k !== 'c') return;
    TK.menu(at, [{ t: 'Ganti nama kolom', f: () => namaKolom(k.id) }, { t: 'Hapus kolom', bad: true, f: () => TK.ubah(ev => { ev.cols = ev.cols.filter(c => c.id !== k.id); }, `Kolom ${k.n} dihapus.`) }]);
  }
  function namaKolom(id) {
    const c = TK.ev.cols.find(x => x.id === id);
    TK.dialog(`<h2>${c ? 'Ganti nama kolom' : 'Tambah kolom'}</h2><label>Nama kolom<input id="cn" value="${esc(c?.name || '')}" placeholder="Perlengkapan" required></label><div class="end"><button type="button" data-no>Batal</button><button type="button" class="pri" data-ok id="co">Simpan</button></div>`, d => { $('#cn').select(); $('#co').onclick = () => { const v = $('#cn').value.trim(); if (!v) return; d.close(); TK.ubah(ev => { if (c) ev.cols.find(x => x.id === id).name = v; else ev.cols.push({ id: C.uid(), name: v }); }); fokus(); }; });
  }
  function salinSel() { const a = area(), H = TK.hitung(), K = kolom(); return H.slice(a.r0, a.r1 + 1).map(o => K.slice(a.c0, a.c1 + 1).map(k => { const t = teks(o, k); return /[\t\n"]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join('\t')).join('\n'); }
  function kosongkan() { const a = area(), K = kolom(); if (a.c0 === 0 && a.c1 === K.length - 1) return ubahBaris.hapus(a.r0, a.r1); TK.ubah((ev, d) => { for (let r = a.r0; r <= Math.min(a.r1, d.rows.length - 1); r++) for (let c = a.c0; c <= a.c1; c++) if (K[c].k !== 'e') tulis(d, r, K[c], ''); }); fokus(); }
  TK.tempelTeks = t => {
    const M = C.pecah(t), day = TK.hari(), x = C.bacaRundown(M), lebar = Math.max(...M.map(r => r.length));
    if (x && (!day.rows.length || x.header || (M.length > 1 && lebar > 2 && S.r >= day.rows.length)) ) return TK.masuk(x);
    if (!day.rows.length && !TK.ketik) { TK.toast('Belum terbaca sebagai rundown. Salin tabel yang ada nama kegiatan dan jam atau durasinya.'); return; }
    let err; const K = kolom(), a = area(); if (M.length === 1 && lebar === 1 && (a.r0 !== a.r1 || a.c0 !== a.c1)) TK.ubah((ev, d) => { for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) err = tulis(d, r, K[c], M[0][0]) || err; });
    else TK.ubah((ev, d) => { M.forEach((row, i) => row.forEach((v, j) => { if (K[a.c0 + j]) err = tulis(d, a.r0 + i, K[a.c0 + j], v) || err; })); });
    if (err) TK.toast(err); S.r2 = Math.min(TK.hari().rows.length, a.r0 + M.length - 1); fokus(); const w = $('.gridwrap'); if (w) sorot(w);
  };
  function pasangGrid(w, day, H, K) {
    sorot(w); if (TK.fokusGrid) { TK.fokusGrid = false; w.focus({ preventScroll: true }); }
    $('#addC').onclick = () => namaKolom(null);
    w.onpointerdown = e => {
      if (e.target.closest('.ed') || e.button) return; if (ed) ed.blur(); const g = $('.gridwrap');
      const no = e.target.closest('td.no'), td = e.target.closest('td[data-c]'), th = e.target.closest('th[data-h]');
      if (th) { const i = +th.dataset.h; if (K[i].k === 'c') menuKolom(th, i); return; }
      if (no) { const r = +no.parentNode.dataset.r; e.preventDefault(); g.focus({ preventScroll: true }); S = e.shiftKey ? { ...S, r2: r, c: 0, c2: K.length - 1 } : { r, c: 0, r2: r, c2: K.length - 1 }; sorot(g); if (r < day.rows.length && !e.shiftKey) mulaiGeser(g, r); else if (r === day.rows.length) ke(g, r, 3); return; }
      if (!td) return; e.preventDefault(); tabC = null; g.focus({ preventScroll: true }); const r = +td.parentNode.dataset.r, c = +td.dataset.c; ke(g, r, c, e.shiftKey);
      const gerak = ev => { const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.grid td[data-c]'); if (t) { S.r2 = +t.parentNode.dataset.r; S.c2 = +t.dataset.c; sorot($('.gridwrap')); } };
      addEventListener('pointermove', gerak); addEventListener('pointerup', () => removeEventListener('pointermove', gerak), { once: true });
    };
    w.ondblclick = e => { if (e.target.closest('td[data-c]')) buka(w); };
    w.onclick = e => { const b = e.target.closest('[data-m]'); if (b) menuBaris(b, +b.dataset.m); };
    w.oncontextmenu = e => { const tr = e.target.closest('tr[data-r]'); if (!tr || +tr.dataset.r >= day.rows.length) return; e.preventDefault(); const r = +tr.dataset.r; S = { r, c: S.c, r2: r, c2: S.c }; sorot(w); menuBaris({ x: e.clientX, y: e.clientY }, r); };
    w.onkeydown = e => {
      if (ed || e.target !== w) return; const m = e.ctrlKey || e.metaKey, P = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; let ok = true;
      if (P && e.altKey && P[0]) ubahBaris.geser(S.r, P[0]);
      else if (P) { tabC = null; const a = e.shiftKey ? [S.r2, S.c2] : [S.r, S.c]; const j = m ? 999 : 1; ke(w, a[0] + P[0] * j, a[1] + P[1] * j, e.shiftKey); }
      else if (e.key === 'Enter' && !m) { const c = tabC ?? S.c; tabC = null; ke(w, S.r + (e.shiftKey ? -1 : 1), c); }
      else if (e.key === 'Tab') { if (e.shiftKey && S.c === 0 || !e.shiftKey && S.r === H.length && S.c === K.length - 1) return; tabC ??= S.c; if (e.shiftKey) ke(w, S.r, S.c - 1); else if (S.c === K.length - 1) ke(w, S.r + 1, tabC); else ke(w, S.r, S.c + 1); }
      else if (e.key === 'Home') ke(w, m ? 0 : S.r, 0); else if (e.key === 'End') ke(w, m ? H.length : S.r, K.length - 1);
      else if (e.key === 'F2') buka(w); else if (e.key === 'Delete' || e.key === 'Backspace') kosongkan();
      else if (m && e.key.toLowerCase() === 'a') { S = { r: 0, c: 0, r2: Math.max(0, H.length - 1), c2: K.length - 1 }; sorot(w); }
      else if (m && e.key.toLowerCase() === 'd') { const a = area(), K2 = kolom(), src = a.r0 === a.r1 ? a.r0 - 1 : a.r0; if (src >= 0) { const h = TK.hitung(); TK.ubah((ev, d) => { for (let r = src + 1; r <= Math.min(a.r1, d.rows.length - 1); r++) for (let c = a.c0; c <= a.c1; c++) if (K2[c].k !== 's' && K2[c].k !== 'e') tulis(d, r, K2[c], teks(h[src], K2[c])); }); fokus(); } }
      else if (m && (e.key === '+' || e.key === '=')) ubahBaris.sisip(S.r); else if (m && e.key === '-') { const a = area(); ubahBaris.hapus(a.r0, a.r1); }
      else if (!m && !e.altKey && e.key.length === 1) buka(w, e.key); else ok = false;
      if (ok) e.preventDefault();
    };
  }
  function mulaiGeser(w, r) {
    const day = TK.hari(); if (day.rows[r].a != null) return; const tr = w.querySelector(`tr[data-r="${r}"]`); let pindah = false;
    const B = () => [...w.querySelectorAll('tbody tr[data-r]:not(.ghost)')];
    const gerak = e => { if (!pindah) { const b = tr.getBoundingClientRect(); if (e.clientY > b.top - 4 && e.clientY < b.bottom + 4) return; pindah = true; for (const x of w.querySelectorAll('tr.info')) x.remove(); tr.classList.add('drag'); } const L = B(), i = L.indexOf(tr), n = L[i + 1], p = L[i - 1]; if (n && e.clientY > n.getBoundingClientRect().top + n.offsetHeight / 2) tr.before(n); else if (p && day.rows[+p.dataset.r].a == null && e.clientY < p.getBoundingClientRect().top + p.offsetHeight / 2) tr.after(p); };
    addEventListener('pointermove', gerak); const lepas = () => { removeEventListener('pointermove', gerak); removeEventListener('pointerup', lepas); removeEventListener('pointercancel', lepas); if (!pindah) return; const u = B().map(x => +x.dataset.r), i = u.indexOf(r), ids = u.map(j => day.rows[j].id); S.r = S.r2 = i; if (i === r) TK.render(); else TK.ubah((ev, d) => C.pindah(d, ids), 'Urutan dipindah. Jam menyesuaikan.'); fokus(); };
    addEventListener('pointerup', lepas); addEventListener('pointercancel', lepas);
  }

  // ---------- kartu (HP) & form sesi ----------
  const kartuBaris = TK.kartuBaris = (H, mulai) => H.map((o, i) => info(o, '<li class="info ', t => `">${t}</li>`) + `<li data-r="${i}" class="${o.r.skip ? 'skip' : C.selesai(o.r) ? 'done' : C.jalan(o.r) ? 'run' : ''}"><span class="tm">${mulai && o.r.b != null && Math.abs(o.r.b - o.s) >= 1 && !o.r.skip ? `<s>${C.jam(o.r.b)}</s>` : ''}${o.r.skip ? '-' : C.jam(o.s)}</span><button class="main" data-e="${i}"><b>${esc(o.r.t || 'Tanpa nama')}</b><small>${esc([o.r.c.pic, o.r.skip ? 'dilewati' : o.r.l != null ? 'terkunci' : C.selesai(o.r) ? 'selesai' : C.jalan(o.r) ? 'berjalan' : ''].filter(Boolean).join(' · '))}</small></button><button class="side" data-m="${i}" aria-label="Pilihan ${esc(o.r.t)}">${C.selesai(o.r) ? Math.round(o.e - o.s) : o.r.d ?? '?'} mnt ⋯</button></li>`).join('');
  const kartu = (day, H) => `<ul class="cards">${kartuBaris(H, C.mulaiHari(day))}</ul><div class="bar" style="margin-top:12px"><button id="addR">Tambah sesi</button></div>`;
  const pasangKartu = TK.pasangKartu = el => { el.onclick = e => { const a = e.target.closest('[data-e]'), m = e.target.closest('[data-m]'); if (a) edit(+a.dataset.e); else if (m && !m.closest('.gridwrap')) menuBaris(m, +m.dataset.m); }; if ($('#addR')) $('#addR').onclick = () => edit(null); };
  const edit = TK.editSesi = i => {
    const day = TK.hari(), r = i != null ? day.rows[i] : null, lari = r && r.a != null, mulai = C.mulaiHari(day), h = r && TK.hitung(day)[i], pertama = !mulai && (i === 0 || (!r && !day.rows.length));
    TK.dialog(`<h2>${r ? 'Ubah sesi' : 'Tambah sesi'}</h2><label>Kegiatan<input id="iT" value="${esc(r?.t || '')}" required></label>
      <div class="two"><label>Durasi (menit)<input id="iD" inputmode="numeric" value="${r?.d ?? ''}" ${C.selesai(r || {}) ? 'disabled' : ''}></label><label>${pertama ? 'Jam mulai acara' : 'Kunci di jam (boleh kosong)'}<input id="iL" type="time" value="${pertama ? C.jam(day.start) : r?.l != null ? C.jam(r.l) : ''}" ${lari ? 'disabled' : ''}></label></div>
      ${TK.ev.cols.map((c, j) => `<label>${esc(c.name)}<input data-col="${esc(c.id)}" value="${esc(r?.c[c.id] || '')}"></label>`).join('')}
      ${r && mulai ? `<label>Catatan untuk LPJ<textarea id="iN" rows="2">${esc(r.note)}</textarea></label>` : ''}
      <div class="end">${r && !lari ? `<button type="button" class="l dangertext" id="iH">Hapus</button>${mulai ? `<button type="button" id="iS">${r.skip ? 'Batal lewati' : 'Lewati sesi'}</button>` : ''}` : ''}<button type="button" data-no>Batal</button>${!r ? '<button type="button" id="iB">Simpan, tambah lagi</button>' : ''}<button type="button" class="pri" data-ok id="iO">Simpan</button></div>`, d => {
      const simpan = lagi => {
        const t = $('#iT').value.trim(); if (!t) { $('#iT').focus(); return; } const dv = $('#iD').value.trim(), dn = dv ? C.bacaDurasi(dv) : null; if (dv && dn == null) { $('#iD').focus(); TK.toast('Durasi diisi angka menit.'); return; }
        const L = $('#iL').value, cs = [...d.querySelectorAll('[data-col]')].map(x => [x.dataset.col, x.value.trim()]), nt = $('#iN')?.value.trim(); d.close();
        TK.ubah((ev, day) => { let x = r ? day.rows.find(y => y.id === r.id) : null; if (!x) { x = C.barisBaru(); day.rows.push(x); } x.t = t; if (!C.selesai(x)) x.d = dn; for (const [k, v] of cs) if (v) x.c[k] = v; else delete x.c[k]; if (nt != null) x.note = nt; if (!lari) { if (pertama) { if (L) day.start = C.bacaJam(L); } else { let m = L ? C.bacaJam(L) : null; if (m != null && h && m < h.s - 720) m += 1440; x.l = m; } } });
        if (lagi) edit(null);
      };
      $('#iO').onclick = () => simpan(false); if ($('#iB')) $('#iB').onclick = () => simpan(true); if ($('#iH')) $('#iH').onclick = () => { d.close(); ubahBaris.hapus(i, i); }; if ($('#iS')) $('#iS').onclick = () => { d.close(); ubahBaris.lewati(i); }; if (!r) $('#iT').focus();
    });
  };
  addEventListener('copy', e => { if (TK.view === 'susun' && document.activeElement?.classList.contains('gridwrap')) { e.clipboardData.setData('text/plain', salinSel()); e.preventDefault(); } });
  addEventListener('cut', e => { if (TK.view === 'susun' && document.activeElement?.classList.contains('gridwrap')) { e.clipboardData.setData('text/plain', salinSel()); e.preventDefault(); kosongkan(); } });
  addEventListener('paste', e => { if (TK.view !== 'susun' || $('#dlg').open || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return; const f = e.clipboardData.files[0], t = e.clipboardData.getData('text/plain'); if (t) { e.preventDefault(); TK.tempelTeks(t); } else if (f) TK.bukaFile(f); });
})();
