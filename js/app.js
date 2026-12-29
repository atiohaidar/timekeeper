/* Kerangka: pindah tahap, hari, daftar acara, pintasan, dan sinkron antar tab. */
(function () {
  'use strict';
  const C = Core, { $, esc } = TK;
  TK.go = v => { TK.view = v; TK.fokusGrid = v === 'susun'; try { history.replaceState(null, '', '#' + v); } catch (e) { /* file:// */ } TK.render(); $('#view').scrollTop = 0; };
  TK.render = () => {
    if (TK.layar) return TK.detik(); const ev = TK.ev, el = $('#view'), fid = document.activeElement?.id, top = el.scrollTop;
    if (document.activeElement !== $('#evName')) $('#evName').value = ev.name; document.title = (ev.name ? ev.name + ' - ' : '') + 'Timekeeper';
    for (const b of document.querySelectorAll('[data-view]')) if (b.dataset.view === TK.view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    const isi = ev.days.some(d => d.rows.length); $('#days').innerHTML = TK.view === 'lpj' || !isi ? '' : ev.days.map((d, i) => ev.days.length > 1 ? `<button role="tab" aria-selected="${i === TK.day}" data-d="${i}">Hari ${i + 1}${d.date ? ` · ${C.tanggal(d.date, true)}` : ''}</button>` : '').join('') + (TK.view === 'susun' ? '<button class="flat" id="addD">+ Tambah hari</button>' : '');
    el.onclick = el.onchange = null; el.innerHTML === '' || (el.scrollTop = top); ({ susun: TK.susun, jalan: TK.jalan, lpj: TK.laporan })[TK.view](el); el.scrollTop = top;
    if (fid && document.activeElement === document.body) document.getElementById(fid)?.focus({ preventScroll: true });
  };
  $('#top').onclick = e => { const b = e.target.closest('[data-view]'); if (b) TK.go(b.dataset.view); };
  $('#evName').onchange = e => TK.ubah(ev => { ev.name = e.target.value.trim(); }); $('#evName').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  $('#days').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'addD') { TK.ubah(ev => { const l = ev.days.at(-1); let date = ''; if (l.date) { const [y, m, d] = l.date.split('-').map(Number), n = new Date(y, m - 1, d + 1); date = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; } ev.days.push(C.hariBaru({ date, start: l.start })); TK.day = ev.days.length - 1; TK.ketik = true; }); return; } const i = +b.dataset.d; if (i === TK.day && TK.view === 'susun' && TK.ev.days.length > 1) return TK.menu(b, [{ t: `Hapus Hari ${i + 1}`, bad: true, f: () => TK.ubah(ev => { ev.days.splice(i, 1); TK.day = 0; }, `Hari ${i + 1} dihapus.`) }]); TK.day = i; TK.render(); };
  $('#evMenu').onclick = e => TK.menu(e.currentTarget, [...TK.db.events.map(x => ({ t: (x.id === TK.ev.id ? '✓ ' : '') + (x.name || 'Acara tanpa nama'), k: C.tanggal(x.days[0].date, true), f: () => TK.pilihAcara(x.id) })), '-', { t: 'Acara baru', f: () => { TK.ketik = false; TK.tambahAcara(C.acaraBaru()); } }, { t: 'Gandakan acara ini', f: () => { const x = JSON.parse(JSON.stringify(TK.ev)); x.id = C.uid(); x.name = (x.name || 'Acara') + ' (salinan)'; x.rep = {}; x.days.forEach(d => { C.hapusCatatan(d); d.rows.forEach(r => { r.note = ''; }); }); TK.tambahAcara(x); } }, { t: 'Hapus acara ini', bad: true, f: () => TK.dialog(`<h2>Hapus ${esc(TK.ev.name || 'acara ini')}?</h2><p class="help">Rundown, jam nyata, dan LPJ-nya ikut terhapus dan tidak bisa dikembalikan.</p><div class="end"><button type="button" data-no>Batal</button><button type="button" class="pri" id="hy">Hapus</button></div>`, d => { $('#hy').onclick = () => { d.close(); TK.db.events = TK.db.events.filter(x => x.id !== TK.ev.id); if (!TK.db.events.length) TK.db.events.push(C.acaraBaru()); TK.pilihAcara(TK.db.events[0].id); }; }) }]);
  $('#file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; TK.bukaFile(f); };
  addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('#drop')?.classList.add('over'); } }); addEventListener('dragleave', () => $('#drop')?.classList.remove('over'));
  addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); $('#drop')?.classList.remove('over'); TK.view = 'susun'; TK.bukaFile(f); } });
  addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || $('#dlg').open) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); (k === 'y' || e.shiftKey ? TK.redo : TK.undo)(); $('.gridwrap')?.focus({ preventScroll: true }); } });
  addEventListener('storage', e => { if (e.key !== 'timekeeper.v3') return; TK.muat(); if (!$('.ed') && !$('#dlg').open) TK.render(); });
  let lebar = TK.sempit(); addEventListener('resize', () => { if (TK.sempit() !== lebar) { lebar = TK.sempit(); TK.render(); } });
  TK.muat(); const h = location.hash.slice(1), hariIni = TK.ev.days.findIndex(d => d.date && d.date === C.isoLokal(new Date())); if (hariIni >= 0) TK.day = hariIni;
  if (h === 'layar') { TK.layar = true; document.body.classList.add('layar'); document.documentElement.ondblclick = () => document.documentElement.requestFullscreen?.(); }
  else if (['susun', 'jalan', 'lpj'].includes(h)) TK.view = h; else if (TK.ev.days.some(d => d.rows.some(C.jalan))) TK.view = 'jalan';
  TK.fokusGrid = true; TK.render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
