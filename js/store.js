/* Simpanan acara di perangkat, undo/redo, dan alat bantu halaman. */
(function () {
  'use strict';
  const C = Core, KEY = 'timekeeper.v3', $ = (s, el) => (el || document).querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const TK = window.TK = { $, esc, view: 'susun', day: 0, db: null, undoS: [], redoS: [], subs: [] };
  const contoh = () => {
    const b = [['Registrasi peserta', 30, 'Kesekretariatan', 'Meja, daftar hadir'], ['Pembukaan', 10, 'MC', ''], ['Sambutan ketua panitia', 10, 'Ketua panitia', ''], ['Materi utama', 90, 'Pemateri', 'Proyektor, clicker'], ['Tanya jawab', 30, 'Moderator', '2 mic'], ['Ishoma', 60, 'Konsumsi', 'Snack dan makan siang', 720], ['Doorprize', 15, 'MC', ''], ['Penutupan dan foto', 15, 'MC', '']];
    const t = new Date(), iso = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    return C.acaraBaru({ name: 'Contoh: Seminar', place: 'Aula', days: [C.segarkan(C.hariBaru({ date: iso, start: 510, rows: b.map(([x, d, p, k, l]) => C.barisBaru({ t: x, d, l: l ?? null, c: { pic: p, ket: k } })) }))] });
  };
  TK.muat = () => {
    let db = null; try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* rusak atau diblokir */ }
    if (!db || !Array.isArray(db.events) || !db.events.length) { const e = C.acaraBaru(); db = { events: [e], cur: e.id }; }
    TK.db = db; TK.ev = db.events.find(e => e.id === db.cur) || db.events[0]; db.cur = TK.ev.id; TK.day = Math.min(TK.day, TK.ev.days.length - 1);
  };
  TK.simpan = () => {
    const el = $('#saved');
    try { localStorage.setItem(KEY, JSON.stringify(TK.db)); el.className = ''; el.textContent = 'Tersimpan di perangkat ini'; }
    catch (e) { el.className = 'err'; el.textContent = 'Gagal menyimpan. Unduh Excel sebagai cadangan.'; }
  };
  TK.hari = () => TK.ev.days[TK.day];
  TK.now = () => { const d = TK.hari(); return C.mulaiHari(d) ? C.keMenit(d, Date.now()) : (Date.now() - C.tengahMalam(Date.now())) / C.MENIT; };
  TK.hitung = d => C.hitung(d || TK.hari(), C.mulaiHari(d || TK.hari()) ? C.keMenit(d || TK.hari(), Date.now()) : null);
  /** Ishoma, sholat, dan buka puasa biasanya tidak boleh bergeser: beri tahu sekali saat itu terjadi. */
  const PEKA = /ishoma|sholat|shalat|\bsalat\b|buka puasa|maghrib|dzuhur|zuhur|ashar/i, sudah = new Set();
  function ingatkanGeser(lama) {
    const d = TK.hari(), l = lama.days.find(x => x.id === d.id); if (!l || C.mulaiHari(d) || TK.view !== 'susun') return;
    for (const r of d.rows) { const x = l.rows.find(y => y.id === r.id); if (!x || r.l != null || x.l != null || r.skip || x.b == null || r.b === x.b || sudah.has(r.id) || !PEKA.test(r.t)) continue; const asal = r.o ?? x.b; if (asal === r.b) continue; sudah.add(r.id); TK.toast(`${r.t} bergeser dari ${C.jam(asal)} ke ${C.jam(r.b)}.`, `Tetapkan ${C.jam(asal)}`, () => TK.ubah((ev, h) => { h.rows.find(y => y.id === r.id).l = asal; })); return; }
  }
  /** Di HP peringatan kelebihan bisa berada di luar layar, jadi disebut juga di pesan bawah. */
  function ingatkanLebih(lama) {
    if (TK.view !== 'susun' || !TK.sempit()) return false; const d = TK.hari(), l = lama.days.find(x => x.id === d.id), f = x => x && C.hitung(x, null).find(o => o.over > 0), a = f(d), b = f(l); if (!a || C.mulaiHari(d) || (b && b.over >= a.over)) return false;
    TK.toast(`Kelebihan ${C.lama(a.over)} sebelum ${a.r.t}.`, 'Lihat', () => $('.cards .info.bad')?.scrollIntoView({ block: 'center' })); return true;
  }
  /** Semua perubahan lewat sini supaya bisa diurungkan. */
  const simpanUndo = () => { try { sessionStorage.setItem('tk.undo', JSON.stringify({ id: TK.ev.id, u: TK.undoS.slice(-15) })); } catch (e) { /* penuh */ } };
  TK.lupaUndo = () => { TK.undoS = []; TK.redoS = []; simpanUndo(); };
  TK.muatUndo = () => { try { const x = JSON.parse(sessionStorage.getItem('tk.undo')); if (x?.id === TK.ev.id) TK.undoS = x.u; } catch (e) { /* kosong */ } };
  /** Ketikan catatan dan isian laporan: langsung tersimpan tanpa menggambar ulang halaman. */
  TK.catat = fn => { fn(TK.ev, TK.hari()); TK.simpan(); };
  /** Gambar ulang setelah klik yang sedang terjadi selesai, supaya kotak atau tombol yang dituju tidak hilang di tengah klik. */
  let tekan = false, jadwal = 0; TK.tekan = () => tekan; addEventListener('pointerdown', () => { tekan = true; }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { tekan = false; }, true);
  TK.nanti = () => { clearTimeout(jadwal); jadwal = setTimeout(() => tekan || $('.ed') ? TK.nanti() : TK.render(), 160); };
  addEventListener('change', () => { TK.tunda = true; }, true); addEventListener('change', () => { TK.tunda = false; });
  TK.ubah = (fn, label, rep, nama) => {
    const before = JSON.stringify(TK.ev), tempat = TK.ev.place; fn(TK.ev, TK.hari()); TK.ev.days.forEach(C.segarkan);
    if (JSON.stringify(TK.ev) === before) return false;
    TK.undoS.push({ s: before, day: TK.day, rep, n: nama || label, tp: TK.ev.place !== tempat }); if (TK.undoS.length > 200) TK.undoS.shift(); TK.redoS = []; simpanUndo();
    TK.simpan(); TK.toast(''); if (TK.tunda) TK.nanti(); else TK.render(); if (label) TK.toast(label, 'Urungkan', TK.undo); else if (!ingatkanLebih(JSON.parse(before))) ingatkanGeser(JSON.parse(before)); return true;
  };
  const balik = (dari, ke) => {
    const x = dari.pop(); if (!x) return; ke.push({ s: JSON.stringify(TK.ev), day: TK.day, rep: x.rep, n: x.n, tp: x.tp });
    const e = JSON.parse(x.s), N = Object.fromEntries(TK.ev.days.flatMap(d => d.rows.map(r => [r.id, r]))), ring = e.rep; // catatan dan isian laporan tidak ikut diurungkan
    e.rep = { ...TK.ev.rep }; if (x.rep) for (const k of ['ringkasan', 'ringkasan0', 'ringkasanB']) if (ring[k] == null) delete e.rep[k]; else e.rep[k] = ring[k];
    if (!x.tp) e.place = TK.ev.place; for (const d of e.days) for (const r of d.rows) if (N[r.id]) { r.note = N[r.id].note; if (N[r.id].kd == null) delete r.kd; else r.kd = N[r.id].kd; }
    const i = TK.db.events.findIndex(y => y.id === TK.ev.id); TK.db.events[i] = TK.ev = e; TK.day = Math.min(x.day, e.days.length - 1); TK.simpan(); simpanUndo(); TK.toast(''); TK.render(); const n = (x.n || '').replace(/\.? ?(Jam menyesuaikan|Pilih tempat).*$/, '').replace(/\.$/, ''); if (dari === TK.undoS) { if (n || TK.view === 'jalan') TK.toast(n ? `Dibatalkan: ${n}` : 'Dibatalkan.', 'Ulangi', TK.redo); }
  };
  TK.undo = () => balik(TK.undoS, TK.redoS); TK.redo = () => balik(TK.redoS, TK.undoS);
  TK.pilihAcara = id => { TK.db.cur = id; TK.ev = TK.db.events.find(e => e.id === id); TK.day = 0; TK.undoS = []; TK.redoS = []; TK.simpan(); TK.go('susun'); };
  TK.tambahAcara = ev => { ev.days.forEach(C.segarkan); TK.db.events = TK.db.events.filter(e => e.name || e.days.some(d => d.rows.length)); TK.db.events.unshift(ev); TK.pilihAcara(ev.id); };
  TK.contoh = contoh;

  let tt; TK.toast = (msg, btn, fn) => {
    const el = $('#toast'); clearTimeout(tt); el.hidden = !msg; if (!msg) return;
    el.innerHTML = `<span>${esc(msg)}</span>` + (btn ? `<button>${esc(btn)}</button>` : ''); if (btn) $('button', el).onclick = () => { el.hidden = true; fn(); };
    tt = setTimeout(() => el.hidden = true, btn ? 7000 : 4500);
  };
  TK.menu = (at, items) => {
    const m = $('#menu'), asal = document.activeElement; m.innerHTML = items.map((x, i) => x === '-' ? '<hr>' : x.info ? `<small>${esc(x.info)}</small>` : `<button role="menuitem" data-i="${i}" class="${x.bad ? 'dangertext' : ''}"><span>${esc(x.t)}</span>${x.k ? `<kbd>${x.k}</kbd>` : ''}</button>`).join('');
    m.hidden = false; const r = at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, bottom: at.y, right: at.x, top: at.y };
    m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - m.offsetHeight - 4) : r.bottom + 4) + 'px';
    const tutup = f => { m.hidden = true; removeEventListener('pointerdown', luar, true); if (f) asal?.focus?.(); };
    const luar = e => { if (!m.contains(e.target)) tutup(); }; addEventListener('pointerdown', luar, true);
    m.onclick = e => { const b = e.target.closest('button'); if (!b) return; tutup(true); items[b.dataset.i].f(); };
    m.onkeydown = e => { const B = [...m.querySelectorAll('button')], i = B.indexOf(document.activeElement); if (e.key === 'Escape') tutup(true); else if (e.key === 'ArrowDown') B[(i + 1) % B.length].focus(); else if (e.key === 'ArrowUp') B[(i - 1 + B.length) % B.length].focus(); else return; e.preventDefault(); e.stopPropagation(); };
    $('button', m)?.focus();
  };
  TK.dialog = (html, siap) => { const d = $('#dlg'); d.innerHTML = `<form method="dialog">${html}</form>`; d.showModal(); d.onclose = () => { d.oninput = null; if (TK.usang) { TK.usang = false; TK.render(); } }; siap?.(d); const f = $('form', d); f.onsubmit = e => { e.preventDefault(); $('[data-ok]', f)?.click(); }; for (const b of d.querySelectorAll('[data-no]')) b.onclick = () => d.close(); return d; };
  TK.salin = async (teks, pesan) => {
    try { await navigator.clipboard.writeText(teks); TK.toast(pesan || 'Tersalin.'); }
    catch (e) { TK.dialog(`<h2>Salin teks ini</h2><textarea rows="12" id="sx">${esc(teks)}</textarea><div class="end"><button type="button" data-no>Tutup</button></div>`, () => $('#sx').select()); }
  };
})();
