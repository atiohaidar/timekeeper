/* Tahap Susun: grid yang tombol-tombolnya sama dengan Excel, dan daftar kartu di layar sempit. */
(function () {
  'use strict';
  const C = Core, { $, esc } = TK;
  let S = { r: 0, c: 3, r2: 0, c2: 3 }, tabC = null, ed = null, drag = null;
  const sempit = TK.sempit = () => innerWidth < 821;
  const kolom = () => [{ k: 's', n: 'Mulai' }, { k: 'e', n: 'Selesai' }, { k: 'd', n: 'Durasi' }, { k: 't', n: 'Kegiatan' }, ...TK.ev.cols.map(c => ({ k: 'c', id: c.id, n: c.name }))];
  const area = () => ({ r0: Math.min(S.r, S.r2), r1: Math.max(S.r, S.r2), c0: Math.min(S.c, S.c2), c1: Math.max(S.c, S.c2) });
  const teks = (o, k) => !o ? '' : k.k === 's' ? C.jam(o.s) : k.k === 'e' ? (o.r.d == null ? '' : C.jam(o.e)) : k.k === 'd' ? (C.selesai(o.r) ? C.lt(o.e) - C.lt(o.s) : o.r.d ?? '') + '' : k.k === 't' ? o.r.t : o.r.c[k.id] || '';

  /** Tulis satu sel. Mengembalikan pesan kesalahan bila isinya tidak masuk akal. */
  function tulis(day, i, k, v) {
    v = String(v).trim(); let r = day.rows[i];
    if (!r) { if (!v) return; r = C.barisBaru(); day.rows.push(r); C.segarkan(day); i = day.rows.length - 1; }
    if (k.k === 't') { r.t = v; return; }
    if (k.k === 'c') { if (v) r.c[k.id] = v; else delete r.c[k.id]; return; }
    if (r.a != null) { // sesi sudah berjalan: yang diubah jam nyatanya
      if (k.k === 'd') { if (C.selesai(r)) return 'Sesi ini sudah selesai. Ubah jam mulai atau selesainya.'; const n = C.bacaDurasi(v); if (n == null) return `"${v}" bukan durasi.`; r.d = n; r.ub = true; return; }
      const m = C.bacaJam(v); if (m == null) return `"${v}" bukan jam. Contoh: 09:05.`; if (k.k === 'e' && !C.selesai(r)) { const s = C.lt(C.keMenit(day, r.a)); r.d = ((m - s) % 1440 + 1440) % 1440; return; } return C.koreksi(day, r.id, k.k === 's' ? 'a' : 'z', m);
    }
    if (k.k === 'd') { if (!v) { r.d = null; return; } const n = C.bacaDurasi(v); if (n == null && !r.t && /[a-z]{2}/i.test(v)) { r.t = v; return; } if (n == null || n > 1440) return `"${v}" bukan durasi. Contoh: 30 atau 1 jam 30 menit.`; if (r.d != null && r.d !== n) r.ub = true; r.d = n; return; }
    const h = C.hitung(day, C.mulaiHari(day) ? C.keMenit(day, Date.now()) : null)[i];
    if (k.k === 's') {
      if (!v) { r.l = null; return; } let m = C.bacaJam(v); if (m == null) return `"${v}" bukan jam. Contoh: 08:30.`;
      if (i === 0 && !C.mulaiHari(day)) { day.start = m; r.l = null; return; }
      if (m < h.s - 720) m += 1440; if (r.l == null && Math.abs(m - h.s) < 1) return;
      r.l = m; return;
    }
    if (!v) return; let m = C.bacaJam(v); if (m == null) return `"${v}" bukan jam. Contoh: 09:00.`; if (m <= h.s && h.s - m < 600 && r.d) { if (i === 0) return `Jam selesai ${v} lebih awal dari jam mulai.`; r.l = m - r.d; return; } if (m < h.s) m += 1440; if (m - h.s > 900) return `Jam selesai ${v} lebih awal dari jam mulai.`; r.d = Math.round(m - h.s);
  }
  const lain = d => { const r = d.rows[S.r]; return r && r.l != null; };

  // ---------- gambar ----------
  TK.susun = el => {
    const day = TK.hari(), H = TK.hitung(day), K = kolom(), n = H.length;
    if (!n && !TK.ketik) { kosong(el); return; }
    S.r = Math.min(S.r, n); S.r2 = Math.min(S.r2, n); S.c = Math.min(S.c, K.length - 1); S.c2 = Math.min(S.c2, K.length - 1);
    const sx = $('.gridwrap')?.scrollLeft || 0, sy = $('.gridwrap')?.scrollTop || 0;
    const lamaBar = $('.bar', el), tahan = lamaBar && document.activeElement?.matches('#tgl,#jmM') && lamaBar.contains(document.activeElement);
    const html = `<div class="bar"><label>Tanggal <input type="date" id="tgl" value="${esc(day.date)}"></label>${C.mulaiHari(day) ? '' : `<label>Mulai <input type="time" id="jmM" value="${C.jam(day.start)}"></label>`}<label class="pl">Tempat <input id="tmp" value="${esc(TK.ev.place)}" placeholder="Belum diisi"></label><span class="sp"></span>
      <button id="bU" ${TK.undoS.length ? '' : 'disabled'} title="Ctrl+Z">Urungkan</button><button id="bM">Masukkan dari Excel</button><button id="bB" class="pri">Bagikan / unduh</button></div>`
      + (sempit() ? kartu(day, H) : tabel(day, H, K)) + kaki(day, H);
    if (tahan) { const x = document.createElement('div'); x.innerHTML = html; const b = $('.bar', x), U = $('#bU', x).disabled; while (lamaBar.nextSibling) lamaBar.nextSibling.remove(); b.remove(); lamaBar.after(...x.childNodes); $('#bU').disabled = U; for (const [q, v] of [['#tgl', day.date], ['#jmM', C.jam(day.start)], ['#tmp', TK.ev.place]]) if ($(q) && $(q).value !== v) $(q).value = v; } else el.innerHTML = html;
    $('#tgl').onchange = e => TK.ubah((ev, d) => {
      const v = e.target.value, D = s => { const [y, m, h] = s.split('-').map(Number); return Date.UTC(y, m - 1, h); }, i = ev.days.indexOf(d), geser = v && d.date ? D(v) - D(d.date) : 0; d.date = v; if (!v) return;
      ev.days.forEach((x, j) => { if (j <= i || C.mulaiHari(x)) return; if (x.date) { if (geser) x.date = new Date(D(x.date) + geser).toISOString().slice(0, 10); } else x.date = new Date(D(v) + (j - i) * 864e5).toISOString().slice(0, 10); });
    }, TK.ev.days.length > 1 && TK.day < TK.ev.days.length - 1 ? 'Tanggal hari berikutnya ikut disesuaikan.' : '');
    if ($('#jmM')) $('#jmM').onchange = e => { const m = C.bacaJam(e.target.value); if (m != null) TK.ubah((ev, d) => { d.start = m; if (d.rows[0]) d.rows[0].l = null; }); };
    $('#tmp').onchange = e => TK.ubah(ev => { ev.place = e.target.value.trim(); });
    $('#bU').onclick = TK.undo; $('#bM').onclick = e => TK.menu(e.currentTarget, [{ t: 'Tempel tabel atau teks', k: 'Ctrl+V', f: TK.tempel }, { t: 'Buka berkas Excel atau CSV', f: () => $('#file').click() }]);
    $('#bB').onclick = e => bagikan(e.currentTarget);
    if (sempit()) pasangKartu(el, day); else { const w = $('.gridwrap'); w.scrollLeft = sx; w.scrollTop = sy; pasangGrid(w, day, H, K); }
  };
  function bagikan(at) {
    const KO = C.kolomOrang(TK.ev), pic = [...new Set(KO.flatMap(c => C.semuaPic(TK.ev, c.id)))], utama = C.semuaPic(TK.ev), tanpa = TK.ev.days.flatMap(d => d.rows).filter(r => !r.skip && !KO.some(c => C.adaIsi(r.c[c.id]))).length, bentrok = () => { for (const [i, d] of TK.ev.days.entries()) { const o = C.hitung(d, null).find(o => o.over > 0); if (o) return ` Awas, masih bentrok ${o.over} menit sebelum ${o.r.t}${TK.ev.days.length > 1 ? ` di Hari ${i + 1}` : ''}.`; } return ''; };
    TK.menu(at, [{ t: 'Salin teks untuk WhatsApp', f: () => TK.salin(C.teksRundown(TK.ev), 'Rundown tersalin. Tinggal tempel di WhatsApp.' + bentrok()) }, ...(TK.ev.cols.some(c => !KO.includes(c) && TK.ev.days.some(d => d.rows.some(r => C.adaIsi(r.c[c.id])))) ? [{ t: 'Salin teks WhatsApp dengan keterangan', f: () => TK.salin(C.teksRundown(TK.ev, null, true), 'Rundown dengan keterangan tersalin.' + bentrok()) }] : []), ...(pic.length ? [{ t: 'Salin jadwal per orang atau divisi', f: () => TK.menu(at, [{ t: 'Semua sekaligus', f: () => TK.salin((utama.length ? utama : pic).map(p => C.teksRundown(TK.ev, p)).join('\n\n'), `Jadwal ${(utama.length ? utama : pic).length} orang atau divisi tersalin.${tanpa ? ` ${tanpa} sesi belum ada petugasnya, jadi tidak ikut.` : ''}` + bentrok()) }, ...KO.flatMap(c => { const L = C.semuaPic(TK.ev, c.id); return L.length ? [{ info: c.name }, ...L.map(p => ({ t: p, f: () => TK.salin(C.teksRundown(TK.ev, p), `Jadwal ${p} tersalin.` + bentrok()) }))] : []; })]) }] : []), ...(TK.bisaTautan ? [{ t: 'Salin tautan untuk HP atau panitia lain', f: async () => TK.salin(`Rundown ${TK.ev.name || 'acara'}: ${await TK.tautan()}`, 'Tautan tersalin. Yang membuka mendapat salinan rundown saat ini, bukan jadwal yang ikut berubah.') }] : []), '-', ...(TK.ev.days.some(C.mulaiHari) ? [{ info: 'Rencana awal' }, { t: 'Unduh Excel rencana awal', f: () => TK.unduhExcel(TK.rencanaAwal()) }, { t: 'Cetak rencana awal', f: () => TK.cetakRundown(TK.rencanaAwal()) }, { t: 'Salin rencana awal untuk WhatsApp', f: () => TK.salin(C.teksRundown(TK.rencanaAwal()), 'Rencana awal tersalin.') }, { info: 'Dengan jam nyata' }] : []), { t: 'Unduh Excel', f: () => TK.unduhExcel() }, { t: 'Cetak atau simpan PDF', f: () => TK.cetakRundown() }]);
  }
  // tombol pada peringatan kelebihan, dipakai di Susun maupun Jalankan
  document.addEventListener('click', e => { const b = e.target.closest('[data-potong],[data-atur]'); if (!b) return; e.stopPropagation(); const p = C.perluPotong(TK.hitung(TK.hari())); if ('atur' in b.dataset) TK.aturPotong(p); else TK.potong(p); }, true);
  /** Setelah hari baru dibuat: kotak pertama langsung siap diketik. */
  TK.keAwal = () => { S = { r: 0, c: 2, r2: 0, c2: 2 }; TK.fokusGrid = true; TK.render(); };
  /** Tab lain mengubah urutan baris: sel yang aktif tetap menunjuk sesi yang sama. */
  TK.petaBaris = lama => { const R = TK.hari().rows, i = R.findIndex(r => r.id === lama[S.r]); if (i < 0 && S.r < lama.length) { if (ed) { const x = ed; ed = null; x.onblur = null; x.remove(); } S.r = Math.min(S.r, R.length); } else S.r = i < 0 ? R.length : i; S.r2 = S.r; };
  const rinci = p => p.potong.map(x => `${x.r.t} ${x.r.d} jadi ${x.r.d - x.n}`).join(', ');
  TK.potong = p => p && TK.ubah((ev, d) => { for (const x of p.potong) d.rows.find(r => r.id === x.r.id).d -= x.n; }, `Dipendekkan ${C.lama(p.over)}: ${rinci(p)} menit.`);
  TK.tombolPotong = p => p.potong.length ? `<button data-potong title="${esc(rinci(p))}">Pendekkan otomatis</button><button data-atur>Atur sendiri</button><small>${esc(rinci(p))} menit</small>` : p.calon.length ? '<button data-atur>Atur sendiri</button>' : '';
  /** Pilih sendiri sesi mana yang dipendekkan sambil melihat sisa kelebihannya. */
  TK.aturPotong = p => p && TK.dialog(`<h2>Pendekkan ${C.lama(p.over)}</h2><p class="help">Supaya ${esc(p.kunci.t)} tetap mulai ${C.jam(p.kunci.l)}.</p><div class="atur">${p.calon.map(r => `<label><span>${esc(r.t || 'Tanpa nama')}</span><span>${r.d} jadi</span><input inputmode="numeric" data-p="${r.id}" value="${r.d - (p.potong.find(x => x.r === r)?.n || 0)}"></label>`).join('')}</div><p id="aS" class="tag"></p><div class="end"><button type="button" data-no>Tutup</button><button type="button" class="pri" data-ok id="aO">Simpan</button></div>`, d => {
    const I = [...d.querySelectorAll('[data-p]')], nilai = x => C.bacaDurasi(x.value) ?? p.calon.find(r => r.id === x.dataset.p).d, hit = () => { const s = p.over - I.reduce((t, x) => t + p.calon.find(r => r.id === x.dataset.p).d - nilai(x), 0); $('#aS').textContent = s > 0 ? `Masih kelebihan ${C.lama(s)}` : s < 0 ? `Pas, ada sisa ${C.lama(-s)}` : 'Pas'; $('#aS').className = 'tag ' + (s > 0 ? 'bad' : 'ok'); };
    hit(); d.oninput = hit; $('#aO').onclick = () => { const N = Object.fromEntries(I.map(x => [x.dataset.p, nilai(x)])); d.oninput = null; d.close(); TK.ubah((ev, h) => { for (const r of h.rows) if (N[r.id] != null && N[r.id] !== r.d) { r.d = N[r.id]; r.ub = true; } }, 'Durasi disesuaikan.'); };
  });
  const info = (o, buka, tutup, H) => o.over ? `${buka}bad${tutup(`<span>${C.perluPotong(H)?.kunci === o.r && !C.perluPotong(H).potong.length ? `${esc(o.r.t || 'Sesi ini')} ditetapkan ${C.jam(o.r.l)}, tapi sesi sebelumnya baru selesai ${C.jam(o.r.l + o.over)}. Cek lagi jamnya atau kurangi sesinya.` : `Kelebihan ${C.lama(o.over)}: ${esc(o.r.t || 'sesi ini')} harus mulai ${C.jam(o.r.l)}.`}</span>` + (!C.mulaiHari(TK.hari()) && C.perluPotong(H)?.kunci === o.r ? TK.tombolPotong(C.perluPotong(H)) : ''))}` : o.gap ? `${buka}${tutup(`Jeda ${C.lama(o.gap)}`)}` : '';
  function tabel(day, H, K) {
    const mulai = C.mulaiHari(day);
    return `<div class="gridwrap" tabindex="0" role="grid" aria-label="Rundown. Ketik langsung di sel, seperti di Excel."><table class="grid"><thead><tr><th>No</th>${K.map((k, i) => `<th data-h="${i}">${esc(k.n)}${k.k === 'd' ? ' (mnt)' : ''}</th>`).join('')}<th class="act"><button class="flat" id="addC" title="Tambah kolom" aria-label="Tambah kolom">+</button></th></tr></thead><tbody>`
      + H.map((o, i) => info(o, '<tr class="info ', t => `"><td colspan="${K.length + 2}"><div>${t}</div></td></tr>`, H) + `<tr data-r="${i}" class="${o.r.skip ? 'skip' : C.selesai(o.r) ? 'done' : C.jalan(o.r) ? 'run' : ''}"><td class="no" title="Tarik untuk memindah, klik kanan untuk pilihan">${i + 1}</td>`
        + K.map((k, c) => { const t = teks(o, k), old = mulai && k.k === 's' && o.r.b != null && Math.abs(o.r.b - o.s) >= 1 ? `<span class="old">${C.jam(o.r.b)}</span>` : ''; return `<td data-c="${c}" class="${k.k === 't' ? 'name' : k.k === 'c' ? 'x' : 't'}${k.k === 'd' && o.r.d == null ? ' need' : ''}">${old}${k.k === 'd' && o.r.d == null ? 'isi' : esc(t)}${k.k === 's' && o.r.l != null ? '<span class="lk" title="Jam ini tidak ikut bergeser">jam tetap</span>' : ''}</td>`; }).join('')
        + `<td class="act"><button data-m="${i}" aria-label="Pilihan sesi ${i + 1}" tabindex="-1">⋯</button></td></tr>`).join('')
      + `<tr class="ghost" data-r="${H.length}"><td class="no">+</td>${K.map((k, c) => `<td data-c="${c}" class="${k.k === 't' ? 'name' : k.k === 'c' ? 'x' : 't'}">${k.k === 't' ? 'Ketik sesi baru di sini' : ''}</td>`).join('')}<td class="act"></td></tr></tbody></table></div>`;
  }
  function kaki(day, H) {
    const v = H.filter(o => !o.r.skip), dua = C.akhirDua(day, C.mulaiHari(day) ? C.keMenit(day, Date.now()) : null), need = v.filter(o => o.r.d == null).length; if (!v.length) return '<p class="sum">Isi durasi dan nama kegiatan. Jam mulai dan selesai terhitung sendiri.</p>';
    return `<p class="sum"><span><b>${v.length}</b> sesi</span><span>Mulai <b class="num">${C.jam(v[0].s)}</b>, selesai <b>${dua.teks}</b>${dua.b >= 1440 ? ' besoknya' : ''}</span><span>Rentang acara <b>${C.lama(dua.b - C.lt(v[0].s))}</b></span>${need ? `<span class="tag warn">${need} sesi belum ada durasi</span>` : ''}</p>`;
  }
  function kosong(el) {
    el.innerHTML = `<div class="empty"><div><h1>Mulai dari rundown yang sudah ada</h1><p class="help">Jam mulai dan selesai dihitung sendiri. Geser, hapus, atau ubah satu sesi, sisanya ikut menyesuaikan.</p></div>
      <div class="drop" id="drop"><h3>${sempit() ? 'Tempel rundown dari WhatsApp atau Excel' : 'Tempel tabel dari Excel atau Google Sheets'}</h3><p class="help">${sempit() ? 'Salin teks atau tabelnya dulu, lalu tekan tombol ini.' : 'Salin tabelnya, lalu tekan Ctrl+V di halaman ini. Bisa juga tarik berkas Excel ke sini. Teks rundown dari WhatsApp juga terbaca.'}</p><div class="row"><button class="pri" id="k1">Tempel rundown</button><button id="k2">Buka berkas Excel</button></div></div>
      <div class="row"><button id="k3">Ketik dari kosong</button><button class="flat" id="k4">Lihat contoh</button></div></div>`;
    $('#k1').onclick = TK.tempel; $('#k2').onclick = () => $('#file').click(); $('#k4').onclick = () => TK.tambahAcara(TK.contoh());
    $('#k3').onclick = () => { if (sempit()) return edit(null); TK.ketik = true; S = { r: 0, c: 2, r2: 0, c2: 2 }; TK.render(); $('.gridwrap').focus(); };
  }

  // ---------- grid ----------
  function sorot(w) {
    const a = area(); for (const td of w.querySelectorAll('.sel,.cur')) { td.classList.remove('sel', 'cur'); $('.fh', td)?.remove(); }
    for (const tr of w.querySelectorAll('tr[data-r]')) { const r = +tr.dataset.r; if (r < a.r0 || r > a.r1) continue; for (const td of tr.querySelectorAll('td[data-c]')) { const c = +td.dataset.c; if (c >= a.c0 && c <= a.c1 && (a.r0 !== a.r1 || a.c0 !== a.c1)) td.classList.add('sel'); if (r === S.r && c === S.c) { td.classList.add('cur'); td.id = 'aktif'; if (r < TK.hari().rows.length && !/^[se]$/.test(kolom()[c].k)) td.insertAdjacentHTML('beforeend', '<i class="fh" title="Tarik untuk mengisi ke bawah"></i>'); w.setAttribute('aria-activedescendant', 'aktif'); } else if (td.id) td.removeAttribute('id'); } }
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
    td.append(ed); ed.focus(); ed.setSelectionRange(ed.value.length, ed.value.length); let beres = false;
    const tutup = (simpan, dr, dc, tab, luar) => {
      if (beres) return; beres = true; const v = ed.value, semua = tab === 'isi'; ed.remove(); ed = null; if (luar) TK.tunda = true; else w.focus({ preventScroll: true });
      const r = S.r, c = S.c, baris = TK.hari().rows[r]; let err;
      const kunciLama = baris?.l;
      if (simpan && (v !== lama || semua)) { const a = area(), K = kolom(); TK.ubah((ev, d) => { if (semua) for (let y = a.r0; y <= Math.min(a.r1, d.rows.length - 1); y++) for (let x = a.c0; x <= a.c1; x++) err = tulis(d, y, K[x], v) || err; else err = tulis(d, r, k, v); }); const b = TK.hari().rows[r]; if (err) TK.toast(err); else if (/^[se]$/.test(k.k) && b && b.l != null && b.l !== kunciLama) TK.toast(k.k === 'e' ? `Mulai ditetapkan ${C.jam(b.l)} supaya selesai ${C.jam(b.l + (b.d || 0))}.` : `Jam ${C.jam(b.l)} ditetapkan, tidak ikut bergeser.`, 'Batal', TK.undo); }
      else if (!luar) TK.render();
      if (luar) { TK.tunda = false; return; } const w2 = $('.gridwrap'); if (!w2) return; w2.focus({ preventScroll: true }); if (semua) { sorot(w2); return; } let nr = r + dr, nc = c + dc;
      if (tab) { tabC ??= c; if (nc >= kolom().length) { nr++; nc = tabC; } if (nc < 0) nc = 0; } else if (dr) { if (tabC != null) nc = tabC; tabC = null; }
      ke(w2, nr, nc);
    };
    ed.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && e.altKey) { e.preventDefault(); ed.setRangeText(' ', ed.selectionStart, ed.selectionEnd, 'end'); } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); tutup(true, 0, 0, 'isi'); } else if (e.key === 'Enter') { e.preventDefault(); tutup(true, e.shiftKey ? -1 : 1, 0); } else if (e.key === 'Tab') { e.preventDefault(); tutup(true, 0, e.shiftKey ? -1 : 1, true); } else if (e.key === 'Escape') tutup(false, 0, 0); else if (awal != null && k.k !== 'c' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); tutup(true, e.key === 'ArrowDown' ? 1 : -1, 0); } };
    ed.onblur = () => tutup(true, 0, 0, false, true); ed.tutup = () => tutup(true, 0, 0);
  }
  const ubahBaris = {
    sisip: (i, n = 1) => { if (sempit()) return edit(null, i); TK.ubah((ev, d) => d.rows.splice(i, 0, ...Array.from({ length: n }, () => C.barisBaru()))); S = { r: i, c: 3, r2: i, c2: 3 }; TK.render(); fokus(); },
    hapus: (a, b) => { const d = TK.hari(); b = Math.min(b, d.rows.length - 1); if (b < a) return; const x = d.rows.slice(a, b + 1); if (x.some(r => r.a != null)) return TK.toast('Sesi yang sudah berjalan tidak bisa dihapus.'); TK.ubah((ev, d) => d.rows.splice(a, b - a + 1), x.length > 1 ? `${x.length} sesi dihapus. Jam menyesuaikan.` : `"${x[0].t || 'Sesi kosong'}" dihapus. Jam menyesuaikan.`); fokus(); },
    duplikat: i => { TK.ubah((ev, d) => { const r = d.rows[i]; d.rows.splice(i + 1, 0, C.barisBaru({ t: r.t, d: r.d, c: { ...r.c } })); }); S = { r: i + 1, c: 3, r2: i + 1, c2: 3 }; TK.render(); fokus(); },
    geser: (i, k, b = i) => { const d = TK.hari(), j = k < 0 ? i - 1 : b + 1; if (!d.rows[j] || !d.rows[b]) return; if (d.rows.slice(i, b + 1).some(r => r.a != null) || d.rows[j].a != null) return TK.toast('Sesi yang sudah berjalan tidak bisa dipindah.'); const ids = d.rows.map(r => r.id), [x] = ids.splice(j, 1); ids.splice(k < 0 ? b : i, 0, x); S.r += k; S.r2 += k; TK.ubah((ev, d) => C.pindah(d, ids)); fokus(); },
    kunci: i => TK.ubah((ev, d) => { const o = TK.hitung(d)[i], r = d.rows[i]; if (r.l != null) r.l = null; else r.l = Math.floor(o.s); }, TK.hari().rows[i].l != null ? 'Jam ini ikut bergeser lagi.' : `Jam mulai ditetapkan ${C.jam(TK.hitung()[i].s)}. ${sempit() ? 'Untuk jam lain, tekan sesinya lalu isi Jam tetap.' : 'Untuk jam lain, ketik langsung di sel Mulai.'}`),
    keHari: (at, i) => { const lain = TK.ev.days.map((d, j) => j).filter(j => j !== TK.day), ke = j => TK.menu(at, [{ info: `Taruh di Hari ${j + 1}` }, { t: 'Paling awal', f: () => taruh(j, 0) }, ...TK.ev.days[j].rows.map((r, n) => ({ t: 'Setelah ' + r.t, f: () => taruh(j, n + 1) }))]), taruh = (j, n) => TK.ubah((ev, d) => { const [r] = d.rows.splice(i, 1); r.l = r.b = r.q = r.d0 = null; ev.days[j].rows.splice(n, 0, r); }, `Dipindah ke Hari ${j + 1}. ${(() => { const x = TK.ev.days[j], c = JSON.parse(JSON.stringify(x)), r = { ...TK.hari().rows[i], l: null }; c.rows.splice(n, 0, r); const o = C.hitung(c, null).find(o => o.over > 0); return o ? `Hari ${j + 1} jadi kelebihan ${C.lama(o.over)} sebelum ${o.r.t}.` : 'Jam kedua hari menyesuaikan.'; })()}`); if (lain.length === 1) ke(lain[0]); else TK.menu(at, lain.map(j => ({ t: `Hari ${j + 1}`, f: () => ke(j) }))); },
    jadikan: i => { const d = TK.hari(); if (C.mulaiHari(d) && !d.isi && i <= d.rows.findLastIndex(x => x.a != null)) ubahBaris.pasangLagi(i); else ubahBaris.lewati(i); },
    pasangLagi: i => TK.ubah((ev, d) => C.pasangLagi(d, d.rows[i].id), 'Dipasang lagi sebagai sesi berikutnya.'),
    lewati: (i, tunda) => { const r = TK.hari().rows[i], ke = !r.skip; TK.ubah((ev, d) => { d.rows[i].skip = ke; d.rows[i].tunda = ke && !!tunda; if (d.isi) C.rantai(d); }, r.skip ? '' : tunda ? `${r.t} ditunda. Kalau sudah siap, buka titik tiganya lalu pasang lagi.` : `${r.t} ditandai tidak jadi. Kalau ternyata jadi, buka titik tiganya.`); }
  };
  TK.baris = ubahBaris;
  const fokus = () => $('.gridwrap')?.focus({ preventScroll: true });
  function menuBaris(at, i) {
    const day = TK.hari(), r = day.rows[i], jln = C.mulaiHari(day); if (!r) return;
    TK.menu(at, [...(sempit() || TK.view === 'jalan' ? [{ t: r.a != null ? 'Betulkan jam atau tulis catatan' : 'Ubah durasi atau isi', f: () => edit(i) }] : []), ...(r.a == null && r.skip ? [...(jln ? [{ t: 'Jadi, pasang setelah sesi sekarang', f: () => ubahBaris.pasangLagi(i) }] : []), ...(!jln || i > day.rows.findLastIndex(x => x.a != null) ? [{ t: 'Jadi, di urutan semula', f: () => ubahBaris.lewati(i) }] : [])] : r.a == null ? [...(jln ? [{ t: 'Tunda dulu', f: () => ubahBaris.lewati(i, true) }] : []), { t: 'Tidak jadi', f: () => ubahBaris.lewati(i) }] : []), '-', { t: 'Sisipkan sesi di atas', k: 'Ctrl +', f: () => ubahBaris.sisip(i) }, { t: 'Sisipkan sesi di bawah', f: () => ubahBaris.sisip(i + 1) }, { t: 'Gandakan', f: () => ubahBaris.duplikat(i) }, { t: 'Naikkan', k: 'Alt ↑', f: () => ubahBaris.geser(i, -1) }, { t: 'Turunkan', k: 'Alt ↓', f: () => ubahBaris.geser(i, 1) }, ...(r.a == null ? ['-', { t: r.l != null ? `Lepas jam tetap ${C.jam(r.l)}` : `Tetapkan mulai ${C.jam(TK.hitung(day)[i].s)}, tidak ikut bergeser`, f: () => ubahBaris.kunci(i) }, ...(TK.ev.days.length > 1 ? [{ t: 'Pindahkan ke hari lain', f: () => ubahBaris.keHari(at, i) }] : []), { t: 'Hapus sesi', k: 'Ctrl -', bad: true, f: () => ubahBaris.hapus(i, i) }] : [])]);
  }
  function menuKolom(at, i) {
    const k = kolom()[i]; if (k.k !== 'c') return;
    TK.menu(at, [{ t: 'Ganti nama kolom', f: () => namaKolom(k.id) }, { t: 'Hapus kolom', bad: true, f: () => TK.ubah(ev => { ev.cols = ev.cols.filter(c => c.id !== k.id); }, `Kolom ${k.n} dihapus.`) }]);
  }
  function namaKolom(id) {
    const c = TK.ev.cols.find(x => x.id === id);
    TK.dialog(`<h2>${c ? 'Ganti nama kolom' : 'Tambah kolom'}</h2><label>Nama kolom<input id="cn" value="${esc(c?.name || '')}" placeholder="Perlengkapan" required></label><div class="end"><button type="button" data-no>Batal</button><button type="button" class="pri" data-ok id="co">Simpan</button></div>`, d => { $('#cn').select(); $('#co').onclick = () => { const v = $('#cn').value.trim(); if (!v) return; d.close(); TK.ubah(ev => { if (c) ev.cols.find(x => x.id === id).name = v; else ev.cols.push({ id: C.uid(), name: v }); }); fokus(); }; });
  }
  function penuh(a) { return a.c0 === 0 && a.c1 === kolom().length - 1 && a.r0 < TK.hari().rows.length; }
  /** Baris utuh yang disalin disisipkan sebagai baris baru; jamnya mengikuti tempat baru. */
  let klip = null;
  function ambil(potong) { const a = area(), d = TK.hari(); klip = penuh(a) ? { teks: salinSel(), hari: d.id, rows: JSON.parse(JSON.stringify(d.rows.slice(a.r0, a.r1 + 1))), potong } : null; return klip?.teks ?? salinSel(); }
  function tempelBaris() {
    const d = TK.hari(), i = Math.min(area().r0, d.rows.length), k = klip, n = k.rows.length; if (d.rows[i]?.a != null) return TK.toast('Tidak bisa menyisipkan sebelum sesi yang sudah berjalan.');
    TK.ubah((ev, d) => { const R = k.rows.map(r => C.barisBaru(k.potong ? { ...r, id: C.uid(), c: { ...r.c }, ...(k.hari === d.id ? {} : { l: null, b: null, q: null, d0: null, i0: undefined, o: undefined }) } : { t: r.t, d: r.d, c: { ...r.c } })), x = d.rows[i]; d.rows.splice(i, x && !x.t && x.d == null && !Object.keys(x.c).length ? 1 : 0, ...R); if (k.potong && k.hari === d.id && C.mulaiHari(d)) C.pindah(d, d.rows.map(r => r.id)); }, `${n} sesi disisipkan. Jam menyesuaikan.`);
    k.potong = false; S = { r: i, c: 0, r2: i + n - 1, c2: kolom().length - 1 }; TK.render(); fokus();
  }
  function salinSel() { const a = area(), H = TK.hitung(), K = kolom(), semua = a.r0 === 0 && a.r1 >= H.length - 1 && a.c0 === 0 && a.c1 === K.length - 1 && H.length > 1; return (semua ? K.map(k => k.n).join('\t') + '\n' : '') + H.slice(a.r0, a.r1 + 1).map(o => K.slice(a.c0, a.c1 + 1).map(k => { const t = teks(o, k); return /[\t\n"]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join('\t')).join('\n'); }
  function kosongkan() { const a = area(), K = kolom(); if (a.c0 === 0 && a.c1 === K.length - 1) return ubahBaris.hapus(a.r0, a.r1); TK.ubah((ev, d) => { for (let r = a.r0; r <= Math.min(a.r1, d.rows.length - 1); r++) for (let c = a.c0; c <= a.c1; c++) if (K[c].k !== 'e') tulis(d, r, K[c], ''); }); fokus(); }
  TK.tempelTeks = t => {
    if (klip && t.replace(/\r/g, '').trim() === klip.teks.trim()) return tempelBaris();
    const M = C.pecah(t), day = TK.hari(), x = C.bacaRundown(M), lebar = Math.max(...M.map(r => r.length));
    if (x && (!day.rows.length || x.header || (M.length > 1 && lebar > 2 && S.r >= day.rows.length)) ) return TK.masuk(x, '', S.r);
    if (!day.rows.length && !TK.ketik) { TK.toast('Belum terbaca sebagai rundown. Salin tabel yang ada nama kegiatan dan jam atau durasinya.'); return; }
    let err, salah = 0; const K = kolom(), a = area(); if (M.length === 1 && lebar === 1 && (a.r0 !== a.r1 || a.c0 !== a.c1)) TK.ubah((ev, d) => { for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) err = tulis(d, r, K[c], M[0][0]) || err; });
    else TK.ubah((ev, d) => { const iD = K.findIndex(k => k.k === 'd') - a.c0, adaD = iD > 0 && M.some(r => r[iD]); let lewat = 0; M.forEach((row, i) => { if (!row.some(Boolean) && a.r0 + i - lewat >= d.rows.length) { lewat++; return; } i -= lewat; row.forEach((v, j) => { if (K[a.c0 + j] && !(adaD && j < iD && a.r0 + i > 0)) { const x = tulis(d, a.r0 + i, K[a.c0 + j], v); if (x) { err = x; salah++; } } }); }); });
    if (err) TK.toast(salah > 1 ? `${salah} isian tidak terbaca, jadi tidak diubah. ${err}` : err); S.r2 = Math.min(TK.hari().rows.length, a.r0 + M.length - 1); fokus(); const w = $('.gridwrap'); if (w) sorot(w);
  };
  function isiBawah(a, pola) { const K = kolom(), h = TK.hitung(); TK.ubah((ev, d) => { for (let r = a.r0 + pola; r <= Math.min(a.r1, d.rows.length - 1); r++) for (let c = a.c0; c <= a.c1; c++) if (!/^[se]$/.test(K[c].k)) tulis(d, r, K[c], teks(h[a.r0 + (r - a.r0) % pola], K[c])); }); fokus(); }
  function pasangGrid(w, day, H, K) {
    sorot(w); if (TK.fokusGrid) { TK.fokusGrid = false; w.focus({ preventScroll: true }); }
    $('#addC').onclick = () => namaKolom(null);
    w.onpointerdown = e => {
      if (e.target.closest('.fh')) { e.preventDefault(); const a = area(); let akhir = a.r1; const g = ev => { const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('tr[data-r]'); if (t) { akhir = Math.min(TK.hari().rows.length - 1, Math.max(a.r1, +t.dataset.r)); S = { r: S.r, c: S.c, r2: akhir, c2: S.c2 }; sorot($('.gridwrap')); } }; addEventListener('pointermove', g); addEventListener('pointerup', () => { removeEventListener('pointermove', g); if (akhir > a.r1) isiBawah({ ...a, r1: akhir }, a.r1 - a.r0 + 1); }, { once: true }); return; }
      if (e.target.closest('.ed') || e.button) return; if (ed) ed.tutup(); const g = $('.gridwrap');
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
      if (P && e.altKey && P[0]) { const a = area(); ubahBaris.geser(a.r0, P[0], Math.min(a.r1, H.length - 1)); }
      else if (P) { tabC = null; const a = e.shiftKey ? [S.r2, S.c2] : [S.r, S.c]; const j = m ? 999 : 1; ke(w, a[0] + P[0] * j, a[1] + P[1] * j, e.shiftKey); }
      else if (e.key === 'Enter' && !m) { const c = tabC ?? S.c; tabC = null; ke(w, S.r + (e.shiftKey ? -1 : 1), c); }
      else if (e.key === 'Tab') { if (e.shiftKey && S.c === 0 || !e.shiftKey && S.r === H.length && S.c === K.length - 1) return; tabC ??= S.c; if (e.shiftKey) ke(w, S.r, S.c - 1); else if (S.c === K.length - 1) ke(w, S.r + 1, tabC); else ke(w, S.r, S.c + 1); }
      else if (e.key === 'PageDown' || e.key === 'PageUp') ke(w, S.r + (e.key === 'PageDown' ? 10 : -10), S.c, e.shiftKey); else if (e.key === 'Home') ke(w, m ? 0 : S.r, 0); else if (e.key === 'End') ke(w, m ? H.length : S.r, K.length - 1);
      else if (e.key === ' ' && e.shiftKey) { S = { ...S, c: 0, c2: K.length - 1 }; sorot(w); } else if (e.key === ' ' && m) { S = { r: 0, c: S.c, r2: Math.max(0, H.length - 1), c2: S.c }; sorot(w); } else if (e.key === 'F2') buka(w); else if (e.key === 'Delete' || e.key === 'Backspace') kosongkan();
      else if (m && e.key.toLowerCase() === 'a') { S = { r: 0, c: 0, r2: Math.max(0, H.length - 1), c2: K.length - 1 }; sorot(w); }
      else if (m && e.key.toLowerCase() === 'd') { const a = area(), src = a.r0 === a.r1 ? a.r0 - 1 : a.r0; if (src >= 0) isiBawah({ ...a, r0: src }, 1); }
      else if (m && (e.key === '+' || e.key === '=')) { const a = area(); if (klip && penuh(a) && !klip.pakai) { klip.pakai = true; tempelBaris(); } else ubahBaris.sisip(a.r0, Math.min(a.r1, H.length) - a.r0 + 1); } else if (m && e.key === '-') { const a = area(); ubahBaris.hapus(a.r0, a.r1); }
      else if (!m && !e.altKey && e.key.length === 1) buka(w, e.key); else ok = false;
      if (ok) e.preventDefault();
    };
  }
  function mulaiGeser(w, r) {
    const day = TK.hari(); if (day.rows[r].a != null) return; const tr = w.querySelector(`tr[data-r="${r}"]`); let pindah = false;
    const B = () => [...w.querySelectorAll('tbody tr[data-r]:not(.ghost)')];
    const gerak = e => { if (!pindah) { const b = tr.getBoundingClientRect(); if (e.clientY > b.top - 4 && e.clientY < b.bottom + 4) return; pindah = true; for (const x of w.querySelectorAll('tr.info')) x.style.visibility = 'hidden'; tr.classList.add('drag'); } const L = B(), i = L.indexOf(tr), n = L[i + 1], p = L[i - 1]; if (n && e.clientY > n.getBoundingClientRect().top + n.offsetHeight / 2) tr.before(n); else if (p && day.rows[+p.dataset.r].a == null && e.clientY < p.getBoundingClientRect().top + p.offsetHeight / 2) tr.after(p); };
    addEventListener('pointermove', gerak); const lepas = () => { removeEventListener('pointermove', gerak); removeEventListener('pointerup', lepas); removeEventListener('pointercancel', lepas); if (!pindah) return; const u = B().map(x => +x.dataset.r), i = u.indexOf(r), ids = u.map(j => day.rows[j].id); S.r = S.r2 = i; if (i === r) TK.render(); else TK.ubah((ev, d) => C.pindah(d, ids), 'Urutan dipindah. Jam menyesuaikan.'); fokus(); };
    addEventListener('pointerup', lepas); addEventListener('pointercancel', lepas);
  }

  // ---------- kartu (HP) & form sesi ----------
  const kartuBaris = TK.kartuBaris = (H, mulai) => H.map((o, i) => info(o, '<li class="info ', t => `">${t}</li>`, H) + `<li data-r="${i}" class="${o.r.skip ? 'skip' : C.selesai(o.r) ? 'done' : C.jalan(o.r) ? 'run' : ''}"><span class="tm">${mulai && o.r.b != null && Math.abs(o.r.b - o.s) >= 1 && !o.r.skip ? `<s>${C.jam(o.r.b)}</s>` : ''}${o.r.skip ? '-' : C.jam(o.s)}</span><button class="main" data-e="${i}"><b>${esc(o.r.t || 'Tanpa nama')}</b><small>${esc([o.r.c.pic, o.r.skip ? o.r.tunda ? 'ditunda' : 'tidak jadi' : C.selesai(o.r) ? 'selesai' : C.jalan(o.r) ? 'berjalan' : o.r.l != null ? 'jam tetap' : ''].filter(Boolean).join(' · '))}</small>${(x => x ? `<small>${esc(x)}</small>` : '')(TK.ev.cols.filter(c => c.id !== 'pic').map(c => o.r.c[c.id]).filter(C.adaIsi).join(' · '))}</button><button class="side" data-m="${i}" aria-label="Pilihan ${esc(o.r.t)}">${C.selesai(o.r) ? C.lt(o.e) - C.lt(o.s) : o.r.d ?? '?'} mnt ⋯</button></li>`).join('');
  const kartu = (day, H) => `<ul class="cards">${kartuBaris(H, C.mulaiHari(day))}</ul><div class="bar" style="margin-top:12px"><button id="addR">Tambah sesi</button><button id="addK" class="flat">Tambah kolom</button></div>`;
  const pasangKartu = TK.pasangKartu = el => { el.onclick = e => { const a = e.target.closest('[data-e]'), m = e.target.closest('[data-m]'); if (a) edit(+a.dataset.e); else if (m && !m.closest('.gridwrap')) menuBaris(m, +m.dataset.m); }; if ($('#addR')) $('#addR').onclick = () => edit(null); if ($('#addK')) $('#addK').onclick = () => namaKolom(null); };
  const edit = TK.editSesi = (i, sisip) => {
    const day = TK.hari(), r = i != null ? day.rows[i] : null, lari = r && r.a != null, mulai = C.mulaiHari(day), h = r && TK.hitung(day)[i], pertama = !mulai && (i === 0 || (!r && !day.rows.length));
    TK.dialog(`<h2>${r ? 'Ubah sesi' : 'Tambah sesi'}</h2><label>Kegiatan<input id="iT" value="${esc(r?.t || '')}" required></label>
      ${lari ? `<div class="two"><label>Mulai sebenarnya<input id="iA" type="time" value="${C.jam(C.keMenit(day, r.a))}"></label>${C.selesai(r) ? `<label>Selesai sebenarnya<input id="iZ" type="time" value="${C.jam(C.keMenit(day, r.z))}"></label>` : ''}</div>` : ''}
      <div class="two" ${C.selesai(r || {}) ? 'hidden' : ''}><label>Durasi (menit)<input id="iD" inputmode="numeric" value="${r?.d ?? ''}" ${C.selesai(r || {}) ? 'disabled' : ''}></label><label ${lari ? 'hidden' : ''}>${pertama ? 'Jam mulai acara' : 'Jam tetap (boleh kosong)'}<input id="iL" type="time" value="${pertama ? C.jam(day.start) : r?.l != null ? C.jam(r.l) : ''}" ${lari ? 'disabled' : ''}></label></div>
      ${TK.ev.cols.map((c, j) => `<label>${esc(c.name)}<input data-col="${esc(c.id)}" value="${esc(r?.c[c.id] || '')}"></label>`).join('')}
      ${r && mulai ? `<label>Catatan untuk LPJ<textarea id="iN" rows="2">${esc(r.note)}</textarea></label>` : ''}
      <div class="end">${r && !lari ? `<button type="button" class="l dangertext" id="iH">Hapus</button>${mulai ? `${r.skip || day.isi ? '' : '<button type="button" id="iP">Tunda dulu</button>'}<button type="button" id="iS">${r.skip ? 'Jadi dilaksanakan' : 'Tidak jadi'}</button>` : ''}` : ''}<button type="button" data-no>Tutup</button>${!r ? '<button type="button" id="iB">Simpan, tambah lagi</button>' : ''}<button type="button" class="pri" data-ok id="iO">Simpan</button></div>`, d => {
      const simpan = lagi => {
        const t = $('#iT').value.trim(); if (!t) { $('#iT').focus(); return; } const dv = $('#iD').value.trim(), dn = dv ? C.bacaDurasi(dv) : null; if (dv && dn == null) { $('#iD').focus(); TK.toast('Durasi diisi angka menit.'); return; }
        const L = $('#iL').value, cs = [...d.querySelectorAll('[data-col]')].map(x => [x.dataset.col, x.value.trim()]), nt = $('#iN')?.value.trim(), jA = $('#iA')?.value, jZ = $('#iZ')?.value; let err; d.close();
        TK.ubah((ev, day) => { let x = r ? day.rows.find(y => y.id === r.id) : null; if (!x) { x = C.barisBaru(); day.rows.splice(sisip ?? day.rows.length, 0, x); } x.t = t; if (!C.selesai(x)) { if (r && x.d != null && x.d !== dn) x.ub = true; x.d = dn; } for (const [k, v] of cs) if (v) x.c[k] = v; else delete x.c[k]; if (nt != null) x.note = nt; const ubA = jA && jA !== C.jam(C.keMenit(day, x.a)), ubZ = jZ && jZ !== C.jam(C.keMenit(day, x.z)), kA = () => { if (ubA) err = C.koreksi(day, x.id, 'a', C.bacaJam(jA)) || err; }, kZ = () => { if (ubZ) err = C.koreksi(day, x.id, 'z', C.bacaJam(jZ)) || err; }; if (ubZ && C.bacaJam(jZ) > C.keMenit(day, x.z)) { kZ(); kA(); } else { kA(); kZ(); } if (!lari) { if (pertama) { if (L) day.start = C.bacaJam(L); } else { let m = L ? C.bacaJam(L) : null; if (m != null && h && m < h.s - 720) m += 1440; x.l = m; } } });
        if (err) TK.toast(err); if (lagi) edit(null, sisip != null ? sisip + 1 : undefined);
      };
      $('#iO').onclick = () => simpan(false); if ($('#iB')) $('#iB').onclick = () => simpan(true); if ($('#iH')) $('#iH').onclick = () => { d.close(); ubahBaris.hapus(i, i); }; if ($('#iS')) $('#iS').onclick = () => { d.close(); if (r.skip) ubahBaris.jadikan(i); else ubahBaris.lewati(i); }; if ($('#iP')) $('#iP').onclick = () => { d.close(); ubahBaris.lewati(i, true); }; if (!r) $('#iT').focus();
    });
  };
  addEventListener('copy', e => { if (TK.view === 'susun' && document.activeElement?.classList.contains('gridwrap')) { e.clipboardData.setData('text/plain', ambil(false)); e.preventDefault(); } });
  addEventListener('cut', e => { if (TK.view === 'susun' && document.activeElement?.classList.contains('gridwrap')) { const a = area(); if (penuh(a) && TK.hari().rows.slice(a.r0, a.r1 + 1).some(r => r.a != null)) { e.preventDefault(); return TK.toast('Sesi yang sudah berjalan tidak bisa dipindah.'); } e.clipboardData.setData('text/plain', ambil(true)); e.preventDefault(); kosongkan(); if (klip) TK.toast(`${klip.rows.length} sesi dipotong. Pilih tempat barunya, lalu Ctrl+V.`, 'Urungkan', TK.undo); } });
  addEventListener('paste', e => { if (TK.view !== 'susun' || $('#dlg').open || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return; const f = e.clipboardData.files[0], t = e.clipboardData.getData('text/plain'); if (t) { e.preventDefault(); TK.tempelTeks(t); } else if (f) TK.bukaFile(f); });
})();
