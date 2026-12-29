/* Tahap LPJ: laporan terisi sendiri dari jam yang tercatat, semua bagiannya bisa diedit. */
(function () {
  'use strict';
  const C = Core, { $, esc } = TK;
  TK.laporan = el => {
    const ev = TK.ev, R = ev.rep; if (!ev.days.some(d => d.rows.length)) { el.innerHTML = `<div class="empty"><h1>LPJ terisi sendiri dari rundown</h1><p class="help">Isi rundown dulu. Setelah acara dijalankan, jam nyata dan selisihnya muncul di sini.</p><div class="row"><button class="pri" id="kS">Ke Susun</button></div></div>`; $('#kS').onclick = () => TK.go('susun'); return; }
    const ada = ev.days.some(d => C.rekap(d).nyata.length), belum = ev.days.reduce((n, d) => n + d.rows.filter(r => r.z == null && !r.skip).length, 0);
    const kd = R.kendala ?? C.kendala(ev);
    el.innerHTML = `<div class="lpj"><div class="bar"><span class="help">${!ada ? 'Belum ada jam nyata. Jalankan acaranya, atau isi kolom Realisasi di bawah.' : belum ? `${belum} sesi belum ada jam nyatanya.` : 'Semua sesi sudah tercatat.'}</span>${belum ? '<button id="isi">Isi yang kosong sesuai rencana</button>' : ''}<span class="sp"></span><button id="dC">Cetak / PDF</button><button id="dX">Unduh Excel</button><button id="dW" class="pri">Unduh Word</button></div>
      <article class="paper"><h1>Laporan Pelaksanaan ${esc(ev.name || 'Acara')}</h1>
      <div class="meta"><label>Tempat<input data-p="place" value="${esc(ev.place)}"></label><label>Jumlah peserta<input data-f="peserta" value="${esc(R.peserta || '')}" inputmode="numeric"></label></div>
      <section><h2>Ringkasan</h2><textarea data-f="ringkasan" rows="5">${esc(R.ringkasan ?? C.ringkasan(ev))}</textarea>${R.ringkasan != null ? '<div><button class="flat" id="rA">Kembalikan ke ringkasan otomatis</button></div>' : ''}</section>
      <section><h2>Realisasi rundown</h2>${ev.days.map((d, di) => `${ev.days.length > 1 ? `<h3>Hari ${di + 1}${d.date ? ', ' + C.tanggal(d.date) : ''}</h3>` : ''}<div class="scroll"><table class="rep"><thead><tr><th>No</th><th>Kegiatan</th><th>PIC</th><th>Rencana</th><th>Mulai nyata</th><th>Selesai nyata</th><th>Selisih durasi</th><th>Catatan</th></tr></thead><tbody>${C.rekap(d).rows.map((o, i) => `<tr data-d="${di}" data-i="${i}"><td class="num">${i + 1}</td><td>${esc(o.r.t)}</td><td>${esc(o.r.c.pic || '')}</td><td class="num">${o.ps == null ? 'Tambahan' : C.jam(o.ps) + '-' + C.jam(o.pe)}</td>${o.r.skip ? '<td colspan="2">Tidak dilaksanakan</td>' : `<td><input class="jm" data-t="a" aria-label="Mulai nyata ${esc(o.r.t)}" value="${o.r.a != null ? C.jam(C.keMenit(d, o.r.a)) : ''}" placeholder="--:--"></td><td><input class="jm" data-t="z" aria-label="Selesai nyata ${esc(o.r.t)}" value="${o.r.z != null ? C.jam(C.keMenit(d, o.r.z)) : ''}" placeholder="--:--"></td>`}<td class="num ${o.dDur > C_TOL ? 'plus' : o.dDur < -C_TOL ? 'minus' : ''}">${o.r.skip ? '-' : TK.lpj.pm(o.dDur)}</td><td class="nt"><input data-n aria-label="Catatan ${esc(o.r.t)}" value="${esc(o.r.note)}" placeholder="Tambah catatan"></td></tr>`).join('')}</tbody></table></div>`).join('')}</section>
      <section><h2>Kendala</h2><textarea data-f="kendala" rows="4" placeholder="Terisi dari catatan tiap sesi, atau tulis di sini.">${esc(kd)}</textarea></section>
      <section><h2>Saran</h2><textarea data-f="saran" rows="3" placeholder="Untuk acara berikutnya">${esc(R.saran || '')}</textarea></section>
      <section><h2>Tanda tangan</h2><div class="meta"><label>Jabatan<input data-f="j1" value="${esc(R.j1 ?? 'Ketua Panitia')}"></label><label>Nama<input data-f="n1" value="${esc(R.n1 || '')}"></label><label>Jabatan<input data-f="j2" value="${esc(R.j2 ?? 'Penyusun')}"></label><label>Nama<input data-f="n2" value="${esc(R.n2 || '')}"></label></div></section></article></div>`;
    for (const t of el.querySelectorAll('textarea')) { const f = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; }; f(); t.addEventListener('input', f); }
    el.onclick = null; el.onchange = e => {
      const x = e.target, v = x.value.trim(), tr = x.closest('tr[data-i]');
      if (x.dataset.f) { const auto = x.dataset.f === 'ringkasan' ? C.ringkasan(ev) : x.dataset.f === 'kendala' ? C.kendala(ev) : null; TK.ubah(ev => { if (auto != null && v === auto.trim()) delete ev.rep[x.dataset.f]; else ev.rep[x.dataset.f] = v; }); }
      else if (x.dataset.p) TK.ubah(ev => { ev.place = v; });
      else if (tr && 'n' in x.dataset) TK.ubah(ev => { ev.days[tr.dataset.d].rows[tr.dataset.i].note = v; });
      else if (tr) { const err = jamNyata(+tr.dataset.d, +tr.dataset.i, x.dataset.t, v); if (err) { TK.toast(err); TK.render(); } }
    };
    if ($('#isi')) $('#isi').onclick = () => TK.ubah(ev => ev.days.forEach(isiRencana), 'Jam yang kosong diisi sesuai rencana.');
    if ($('#rA')) $('#rA').onclick = () => TK.ubah(ev => { delete ev.rep.ringkasan; });
    const aman = f => async () => { try { document.activeElement?.blur?.(); await f(); } catch (e) { TK.toast('Gagal membuat berkas: ' + e.message); } }; $('#dW').onclick = aman(TK.lpjWord); $('#dX').onclick = aman(TK.lpjExcel); $('#dC').onclick = aman(TK.lpjCetak);
  };
  const C_TOL = 5;
  const dasar = d => { if (d.mid != null) return; C.segarkan(d); const x = /^(\d+)-(\d+)-(\d+)$/.exec(d.date || ''); d.mid = x ? new Date(+x[1], x[2] - 1, +x[3]).getTime() : C.tengahMalam(Date.now()); };
  function isiRencana(d) { dasar(d); let c = null; for (const r of d.rows) { if (r.skip) continue; if (r.z != null) { c = C.keMenit(d, r.z); continue; } const s = r.a != null ? C.keMenit(d, r.a) : Math.max(c ?? -1, r.b ?? c ?? 0); r.a = C.keMs(d, s); r.z = C.keMs(d, s + (r.d0 ?? r.d ?? 0)); c = s + (r.d0 ?? r.d ?? 0); } }
  function jamNyata(di, i, t, v) {
    let m = v ? C.bacaJam(v) : null; if (v && m == null) return `"${v}" bukan jam. Contoh: 09:05.`; let err;
    TK.ubah(ev => { const d = ev.days[di], r = d.rows[i]; dasar(d); if (m != null && r.b != null && m < r.b - 720) m += 1440;
      if (m == null) { if (t === 'a') r.a = r.z = null; else r.z = null; return; }
      if (t === 'a') { if (r.z != null && C.keMenit(d, r.z) < m) err = 'Jam mulai lebih lambat dari jam selesai.'; else r.a = C.keMs(d, m); }
      else { if (r.a == null) { const p = d.rows.slice(0, i).filter(x => x.z != null).at(-1); r.a = p ? p.z : C.keMs(d, r.b ?? m); } if (C.keMenit(d, r.a) > m) err = 'Jam selesai lebih awal dari jam mulai.'; else r.z = C.keMs(d, m); } });
    return err;
  }
})();
