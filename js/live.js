/* Tahap Jalankan: satu tombol besar, telat berapa, siapa berikutnya. */
(function () {
  'use strict';
  const C = Core, { $, esc } = TK; let ketuk = -9999, bunyi = null, sudah = '', kunciLayar = null;
  const mmss = s => { const a = Math.abs(s), h = Math.floor(a / 3600), p = n => String(n).padStart(2, '0'); return (h ? h + ':' : '') + p(Math.floor(a / 60) % 60) + ':' + p(a % 60); };
  function keadaan() {
    const day = TK.hari(), H = TK.hitung(day), now = TK.now(), c = H.find(o => C.jalan(o.r)), W = H.filter(o => C.tunggu(o.r)), on = C.mulaiHari(day);
    const x = { day, H, now, c, on, n: c ? W[0] : W[1], cur: c || W[0], telat: C.telat(day, H), dua: C.akhirDua(day, on ? C.keMenit(day, Date.now()) : null), habis: !c && !W.length };
    if (c) { x.sisa = Math.round((c.s + (c.r.d || 0) - now) * 60); x.total = (c.r.d || 0) * 60; } else if (x.cur && on) x.sisa = Math.round((x.cur.s - now) * 60);
    return x;
  }
  const kataTelat = n => n > 0 ? `Telat ${C.lama(n)}` : n < 0 ? `Lebih cepat ${C.lama(-n)}` : 'Tepat waktu';
  TK.jalan = el => {
    const day = TK.hari(); if (!day.rows.length) { el.innerHTML = `<div class="empty"><h1>Belum ada rundown</h1><p class="help">Isi dulu jadwalnya di Susun, lalu kembali ke sini saat acara mulai.</p><div class="row"><button class="pri" id="kS">Ke Susun</button></div></div>`; $('#kS').onclick = () => TK.go('susun'); return; }
    const k = keadaan(), usai = [...day.rows].reverse().find(r => C.selesai(r)), molor = usai ? C.lt(C.keMenit(day, usai.z)) - C.lt(C.keMenit(day, usai.a)) - (usai.d0 ?? 0) : 0, hr = TK.ev.days.length > 1 ? `Hari ${TK.day + 1}` : 'Acara', lanjutHari = TK.ev.days.findIndex((d, i) => i > TK.day && d.rows.length && !d.rows.some(C.selesai));
    if (day.isi && !k.habis && !k.c) { el.innerHTML = `<div class="empty"><h1>Jam nyata acara ini diisi lewat LPJ</h1><p class="help">Lanjutkan mengisinya di LPJ, atau hapus jam yang sudah diisi kalau acaranya baru akan dijalankan.</p><div class="row"><button class="pri" id="kS">Ke LPJ</button><button id="kH">Jalankan dari awal</button></div></div>`; $('#kS').onclick = () => TK.go('lpj'); $('#kH').onclick = () => TK.ubah((ev, d) => C.hapusCatatan(d), 'Jam yang tercatat dihapus.'); return; }
    el.innerHTML = `<div class="live"><section class="now" aria-live="off">${k.habis ? !usai ? '<p class="t">Tidak ada sesi yang dijalankan</p><p class="who">Semua sesi ditandai tidak jadi. Buka titik tiga di jadwal untuk memasangnya lagi.</p><button id="lU">Urungkan</button>' : `<p class="t">${hr} selesai</p><p class="who">Berakhir ${C.jam(C.akhir(k.H))}, rencana ${day.end0 == null ? 'tidak ditentukan' : C.jam(day.end0)}.</p>${lanjutHari > 0 ? `<button class="pri" id="kN" style="min-height:56px">Ke Hari ${lanjutHari + 1}</button><button id="kL">Lihat LPJ</button>` : '<button class="pri" id="kL" style="min-height:56px">Lihat LPJ</button>'}<button id="lU">Urungkan</button>`
      : `<div><p class="t">${esc(k.on && !k.c ? `Jeda sebelum ${k.cur.r.t}` : k.cur.r.t)}</p><p class="who">${esc(k.cur.r.c.pic || '')}</p></div>
      <div><div class="big" id="big"></div><p class="who"><span id="sub"></span>${k.c ? ` <button class="flat kcl" id="lB">Mulai ${C.jam(C.keMenit(day, k.c.r.a))}, betulkan</button>` : ''}</p></div><div class="meter" ${k.c ? '' : 'hidden'}><i id="mt"></i></div><p class="state" id="st"></p>${!k.on && day.date && day.date !== C.isoLokal(new Date()) ? `<p class="cut">Ini jadwal ${C.tanggal(day.date)}, bukan hari ini.</p>` : ''}<div class="cut" id="cut" hidden></div>
      <p class="nx" id="nx"></p><button class="pri" id="go"></button>
      <div class="acts"><button id="l5" ${k.c ? '' : 'disabled'}>+5 menit</button><button id="lM" ${k.c ? '' : 'disabled'}>-5 menit</button><button id="lU" ${TK.undoS.length ? '' : 'disabled'}>Urungkan</button></div>`}
      ${[k.c && ['lN', k.c.r, 'yang sedang berjalan'], usai && (!k.c || (molor > 5 && usai.d0 != null)) && ['lP', usai, molor > 5 && usai.d0 != null ? `molor ${molor} menit, kenapa?` : '']].filter(Boolean).map(([id, r, kata]) => `<div class="noteq"><label>Catatan ${esc(r.t)}${kata ? ` (${kata})` : ''}<input id="${id}" data-r="${r.id}" value="${esc(r.note)}" placeholder="Ikut masuk ke LPJ"></label><label class="ck"><input type="checkbox" id="${id}k" ${r.kd ? 'checked' : ''}> Ini kendala</label></div>`).join('')}</section>
      <section><div class="lhead"><h2>Jadwal</h2><button id="lW">Salin kabar WhatsApp</button><button id="lO">Lainnya</button></div><ul class="cards">${TK.kartuBaris(k.H, k.on)}</ul><p class="sum" id="fin"></p><div class="bar"><button id="addR">Tambah sesi</button></div></section></div>`;
    TK.pasangKartu(el); $('#lU').onclick = TK.undo; if ($('#kN')) $('#kN').onclick = () => { TK.day = lanjutHari; TK.render(); }; if ($('#lB')) $('#lB').onclick = () => betulkan(k.c.r); if ($('#kL')) $('#kL').onclick = () => TK.go('lpj');
    for (const [id, r] of [['lN', k.c?.r], ['lP', usai]]) if ($('#' + id)) { $('#' + id).oninput = e => { TK.catat((ev, d) => { const x = d.rows.find(x => x.id === r.id); x.note = e.target.value; x.kd ??= id === 'lP' && molor > 5; $('#' + id + 'k').checked = x.kd; }); }; $('#' + id + 'k').onchange = e => TK.catat((ev, d) => { d.rows.find(x => x.id === r.id).kd = e.target.checked; }); }
    $('#lW').onclick = () => TK.salin(kabar(), 'Kabar terkini tersalin. Tinggal tempel di grup.');
    $('#lO').onclick = e => TK.menu(e.currentTarget, [{ t: 'Buka layar untuk pembicara', f: () => open(location.pathname + '#layar', 'layar') }, { t: TK.db.bunyi ? 'Matikan bunyi pengingat' : 'Bunyikan saat sisa 5 menit dan habis', f: () => { TK.db.bunyi = !TK.db.bunyi; TK.simpan(); if (TK.db.bunyi) bip(1); TK.toast(TK.db.bunyi ? 'Bunyi pengingat nyala.' : 'Bunyi pengingat mati.'); } }, ...(k.on ? ['-', { t: 'Ulang dari awal, hapus jam yang tercatat', bad: true, f: () => TK.ubah((ev, d) => C.hapusCatatan(d), 'Jam yang tercatat dihapus.') }] : [])]);
    if (!k.habis) {
      $('#go').onclick = () => { if (performance.now() - ketuk < 900) return; ketuk = performance.now(); bip(0); TK.ubah((ev, d) => C.lanjut(d, Date.now()), '', false, k.c ? k.n ? `pindah ke ${k.n.r.t}` : 'menyelesaikan acara' : `mulai ${k.cur.r.t}`); layarNyala(); $('#view').scrollTop = 0; $('#go')?.focus({ preventScroll: true }); };
      $('#l5').onclick = () => TK.ubah((ev, d) => { const r = d.rows.find(C.jalan); r.d = r.d == null ? Math.ceil(C.keMenit(d, Date.now()) - C.keMenit(d, r.a)) + 5 : r.d + 5; }); $('#lM').onclick = () => TK.ubah((ev, d) => { const r = d.rows.find(C.jalan); r.d = Math.max(1, (r.d || 0) - 5); });
    }
    TK.detik(true);
  };
  function betulkan(r) {
    const day = TK.hari(), s = C.lt(C.keMenit(day, r.a)), now = C.lt(TK.now());
    TK.dialog(`<h2>${esc(r.t)} mulai jam berapa?</h2><p class="help">Jam selesai sesi sebelumnya ikut dibetulkan.</p><div class="row pil">${[1, 2, 3, 5, 10].map(n => `<button type="button" data-k="${n}">${n} menit lebih awal</button>`).join('')}</div><label>Mulai sebenarnya<input id="bA" type="time" value="${C.jam(s)}"></label><div class="end"><button type="button" data-no>Batal</button><button type="button" class="pri" data-ok id="bO">Simpan</button></div>`, d => {
      for (const b of d.querySelectorAll('[data-k]')) b.onclick = () => { $('#bA').value = C.jam(s - b.dataset.k); };
      $('#bO').onclick = () => { let m = C.bacaJam($('#bA').value); d.close(); if (m == null) return; if (m < s - 720) m += 1440; if (m > now) return TK.toast('Jam mulainya belum lewat.'); let err; TK.ubah((ev, x) => { err = C.koreksi(x, r.id, 'a', m); }, `${r.t} dibetulkan jadi mulai ${C.jam(m)}.`); if (err) TK.toast(err); };
    });
  }
  function kabar() {
    const k = keadaan(), L = [`*${TK.ev.name || 'Acara'}*, pukul ${C.jam(k.now)}`];
    if (k.habis) L.push(TK.ev.days.length > 1 ? `Hari ${TK.day + 1} selesai pukul ${C.jam(C.akhir(k.H))}.` : `Acara selesai pukul ${C.jam(C.akhir(k.H))}.`, '', C.ringkasan({ ...TK.ev, days: [k.day] })); else { if (k.c) L.push(`Sekarang: ${k.c.r.t} (sampai ${C.jam(k.c.e)})`); if (k.on) L.push(kataTelat(k.telat)); const s = k.H.filter(o => C.tunggu(o.r)); if (s.length) L.push('', 'Berikutnya:', ...s.map(o => `${C.jam(o.s)} ${o.r.t}${o.r.c.pic ? ` (${o.r.c.pic})` : ''}`)); const T = k.H.filter(o => o.r.skip); if (T.length && k.on) L.push('', `Ditunda atau batal: ${T.map(o => o.r.t + (o.r.c.pic ? ` (${o.r.c.pic})` : '')).join(', ')}`); const b = k.H.find(o => o.over > 0); if (b) L.push('', `Perlu dipendekkan ${C.lama(b.over)} supaya ${b.r.t} tetap ${C.jam(b.r.l)}.`); L.push('', `Perkiraan selesai ${k.dua.teks}`); }
    return L.join('\n');
  }
  let tanda = '';
  TK.detik = paksa => {
    if (TK.layar) return gambarLayar(); if (TK.view !== 'jalan' || !$('.live')) return; const k = keadaan();
    const t = k.H.map(o => C.jam(o.s) + o.over + '|' + o.gap).join(); if (!paksa && t !== tanda && TK.tekan()) return; if (!paksa && t !== tanda) { tanda = t; const u = $('.cards'); if (u) u.innerHTML = TK.kartuBaris(k.H, k.on); } tanda = t;
    const rn = k.day.end0, ak = k.dua.b, mundur = rn == null ? 0 : ak - rn; $('#fin').innerHTML = k.habis ? C.akhir(k.H) == null ? '' : `<span>Selesai <b class="num">${C.jam(C.akhir(k.H))}</b></span>` : `<span>Perkiraan selesai <b>${k.dua.teks}</b></span>${k.on && mundur ? `<span>rencana <span class="num">${C.jam(rn)}</span></span>` : ''}`; if (k.habis) return;
    const big = $('#big'); if (k.c && k.c.r.d == null) { big.textContent = mmss((k.now - k.c.s) * 60 | 0); big.className = 'big'; $('#sub').textContent = 'sudah berjalan, durasinya tidak diisi'; $('#mt').style.width = 0; } else if (k.c) { big.textContent = (k.sisa < 0 ? '+' : '') + mmss(k.sisa); big.className = 'big' + (k.sisa < 0 ? ' over' : '') + (Math.abs(k.sisa) >= 3600 ? ' jamnya' : ''); $('#sub').textContent = k.sisa < 0 ? 'lewat dari waktunya' : `sisa, selesai ${C.jam(k.c.s + (k.c.r.d || 0))}`; const p = k.total ? Math.min(100, (1 - k.sisa / k.total) * 100) : 100; $('#mt').style.width = p + '%'; $('#mt').className = k.sisa < 0 ? 'over' : k.sisa <= 300 ? 'low' : ''; }
    else if (k.on) { big.textContent = mmss(Math.max(0, k.sisa)); big.className = 'big' + (k.sisa >= 3600 ? ' jamnya' : ''); $('#sub').textContent = `menuju ${C.jam(k.cur.s)}`; } else { big.textContent = C.jam(k.cur.s); $('#sub').textContent = 'rencana mulai'; }
    const st = $('#st'); st.innerHTML = k.on ? `<span>${kataTelat(k.telat)}</span><span>Acara selesai <b class="num">${C.jam(ak)}</b>${mundur > 0 ? ` (mundur ${C.lama(mundur)})` : mundur < 0 ? ` (maju ${C.lama(-mundur)})` : ''}</span>` : `Sekarang pukul ${C.jam(k.now)}`; st.className = 'state' + (k.on ? k.telat > 0 ? ' late' : k.telat < 0 ? ' early' : '' : ' early');
    const p = k.on && C.perluPotong(k.H), cut = $('#cut'); cut.hidden = !p; if (p) { const m = `${p.over}|${p.potong.map(x => x.r.id + x.n)}`; if (cut.dataset.m !== m) { cut.dataset.m = m; cut.innerHTML = `<span>Kelebihan ${C.lama(p.over)} sebelum ${esc(p.kunci.t)} ${C.jam(p.kunci.l)}.</span>` + TK.tombolPotong(p); const b = $('button', cut); if (b) b.onclick = () => TK.potong(C.perluPotong(TK.hitung(TK.hari()))); } }
    $('#nx').innerHTML = k.n ? `Berikutnya <span class="num">${C.jam(k.n.s)}</span><br><b>${esc(k.n.r.t)}</b>${k.n.r.c.pic ? '<br>' + esc(k.n.r.c.pic) : ''}` : 'Ini sesi terakhir.';
    $('#go').textContent = !k.on ? 'Mulai acara' : !k.c ? `Mulai ${k.cur.r.t}` : k.n ? (k.n.gap > 1 && k.n.r.l != null ? 'Sesi ini selesai' : 'Lanjut ke sesi berikutnya') : TK.ev.days.length > 1 ? `Selesaikan Hari ${TK.day + 1}` : 'Selesaikan acara';
    if (TK.db.bunyi && k.c) { const s = k.c.r.id + (k.sisa <= 0 ? 'h' : k.sisa <= 300 && k.total > 300 ? '5' : ''); if (/[h5]$/.test(s.slice(k.c.r.id.length)) && s !== sudah) { sudah = s; bip(k.sisa <= 0 ? 3 : 1); } }
  };
  function bip(n) { try { bunyi ??= new AudioContext(); bunyi.resume(); for (let i = 0; i < n; i++) { const o = bunyi.createOscillator(), g = bunyi.createGain(), t = bunyi.currentTime + i * .35; o.frequency.value = 740; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g).connect(bunyi.destination); o.start(t); o.stop(t + .3); } if (n) navigator.vibrate?.(Array(n).fill(200)); } catch (e) { /* perangkat tanpa audio */ } }
  async function layarNyala() { try { if (!kunciLayar || kunciLayar.released) kunciLayar = await navigator.wakeLock?.request('screen'); } catch (e) { /* tidak didukung */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && TK.view === 'jalan' && TK.hari().rows.some(C.jalan)) layarNyala(); });
  function gambarLayar() {
    const i = TK.ev.days.findIndex(d => d.rows.some(C.jalan)); if (i >= 0) TK.day = i; const k = keadaan(), v = $('#view');
    v.innerHTML = k.habis ? `<div class="stage"><p class="t">Terima kasih</p></div>` : !k.cur ? '<div class="stage"><p class="t">Timekeeper</p></div>' : `<div class="stage ${k.c ? k.sisa < 0 ? 'over' : k.sisa <= 300 ? 'low' : '' : ''}"><p class="t">${esc(k.cur.r.t)}</p><p class="n">${k.c ? (k.sisa < 0 ? '+' : '') + mmss(k.sisa) : C.jam(k.now)}</p><p class="s">${k.c ? k.sisa < 0 ? 'Waktu habis' : 'sisa waktu' : 'Mulai ' + C.jam(k.cur.s)}</p></div>`;
  }
  setInterval(() => TK.detik?.(), 1000);
})();
