/* Tahap Jalankan: satu tombol besar, telat berapa, siapa berikutnya. */
(function () {
  'use strict';
  const C = Core, { $, esc } = TK; let bunyi = null, sudah = '', kunciLayar = null;
  const mmss = s => { const a = Math.abs(s), h = Math.floor(a / 3600), p = n => String(n).padStart(2, '0'); return (h ? h + ':' : '') + p(Math.floor(a / 60) % 60) + ':' + p(a % 60); };
  function keadaan() {
    const day = TK.hari(), H = TK.hitung(day), now = TK.now(), c = H.find(o => C.jalan(o.r)), W = H.filter(o => C.tunggu(o.r)), on = C.mulaiHari(day);
    const x = { day, H, now, c, on, n: c ? W[0] : W[1], cur: c || W[0], telat: C.telat(day, H), habis: on && !c && !W.length };
    if (c) { x.sisa = Math.round((c.s + (c.r.d || 0) - now) * 60); x.total = (c.r.d || 0) * 60; } else if (x.cur && on) x.sisa = Math.round((x.cur.s - now) * 60);
    return x;
  }
  const kataTelat = n => n > 0 ? `Telat ${C.lama(n)}` : n < 0 ? `Lebih cepat ${C.lama(-n)}` : 'Tepat waktu';
  TK.jalan = el => {
    const day = TK.hari(); if (!day.rows.length) { el.innerHTML = `<div class="empty"><h1>Belum ada rundown</h1><p class="help">Isi dulu jadwalnya di Susun, lalu kembali ke sini saat acara mulai.</p><div class="row"><button class="pri" id="kS">Ke Susun</button></div></div>`; $('#kS').onclick = () => TK.go('susun'); return; }
    const k = keadaan(), usai = [...day.rows].reverse().find(r => C.selesai(r)), molor = usai ? Math.round((usai.z - usai.a) / C.MENIT - (usai.d0 ?? 0)) : 0;
    el.innerHTML = `<div class="live"><section class="now" aria-live="off">${k.habis ? `<p class="t">Acara selesai</p><p class="who">Berakhir ${C.jam(C.akhir(k.H))}, rencana ${C.jam(day.end0)}.</p><button class="pri" id="kL" style="min-height:56px">Lihat LPJ</button><button id="lU">Urungkan</button>`
      : `<div><p class="t">${esc(k.on && !k.c ? `Jeda sebelum ${k.cur.r.t}` : k.cur.r.t)}</p><p class="who">${esc(k.cur.r.c.pic || '')}</p></div>
      <div><div class="big" id="big"></div><p class="who" id="sub"></p></div><div class="meter" ${k.c ? '' : 'hidden'}><i id="mt"></i></div><p class="state" id="st"></p><div class="cut" id="cut" hidden></div>
      <p class="nx" id="nx"></p><button class="pri" id="go"></button>
      <div class="acts"><button id="l5" ${k.c ? '' : 'disabled'}>+5 menit</button><button id="lM" ${k.c ? '' : 'disabled'}>-5 menit</button><button id="lU" ${TK.undoS.length ? '' : 'disabled'}>Urungkan</button></div>`}
      ${usai ? `<div class="noteq"><label>Catatan ${esc(usai.t)}${molor > 5 ? ` (molor ${molor} menit, kenapa?)` : ''}<input id="lN" value="${esc(usai.note)}" placeholder="Masuk ke LPJ"></label></div>` : ''}</section>
      <section><div class="lhead"><h2>Jadwal</h2><button id="lW">Salin kabar WhatsApp</button><button id="lO">Lainnya</button></div><ul class="cards">${TK.kartuBaris(k.H, k.on)}</ul><p class="sum" id="fin"></p><div class="bar"><button id="addR">Tambah sesi</button></div></section></div>`;
    TK.pasangKartu(el); $('#lU').onclick = TK.undo; if ($('#kL')) $('#kL').onclick = () => TK.go('lpj');
    if ($('#lN')) $('#lN').onchange = e => { const v = e.target.value.trim(); TK.ubah((ev, d) => { d.rows.find(r => r.id === usai.id).note = v; }); };
    $('#lW').onclick = () => TK.salin(kabar(), 'Kabar terkini tersalin. Tinggal tempel di grup.');
    $('#lO').onclick = e => TK.menu(e.currentTarget, [{ t: 'Buka layar untuk pembicara', f: () => open(location.pathname + '#layar', 'layar') }, { t: TK.db.bunyi ? 'Matikan bunyi pengingat' : 'Bunyikan saat sisa 5 menit dan habis', f: () => { TK.db.bunyi = !TK.db.bunyi; TK.simpan(); if (TK.db.bunyi) bip(1); TK.toast(TK.db.bunyi ? 'Bunyi pengingat nyala.' : 'Bunyi pengingat mati.'); } }, ...(k.on ? ['-', { t: 'Ulang dari awal, hapus jam yang tercatat', bad: true, f: () => TK.ubah((ev, d) => C.hapusCatatan(d), 'Jam yang tercatat dihapus.') }] : [])]);
    if (!k.habis) {
      $('#go').onclick = () => { bip(0); TK.ubah((ev, d) => C.lanjut(d, Date.now())); layarNyala(); $('#go')?.focus({ preventScroll: true }); };
      $('#l5').onclick = () => TK.ubah((ev, d) => { const r = d.rows.find(C.jalan); r.d = (r.d || 0) + 5; }); $('#lM').onclick = () => TK.ubah((ev, d) => { const r = d.rows.find(C.jalan); r.d = Math.max(1, (r.d || 0) - 5); });
    }
    TK.detik(true);
  };
  function kabar() {
    const k = keadaan(), L = [`*${TK.ev.name || 'Acara'}*, pukul ${C.jam(k.now)}`];
    if (k.habis) L.push('Acara selesai.'); else { if (k.c) L.push(`Sekarang: ${k.c.r.t} (sampai ${C.jam(k.c.e)})`); if (k.on) L.push(kataTelat(k.telat)); const s = k.H.filter(o => C.tunggu(o.r)); if (s.length) L.push('', 'Berikutnya:', ...s.slice(0, 5).map(o => `${C.jam(o.s)} ${o.r.t}${o.r.c.pic ? ` (${o.r.c.pic})` : ''}`)); L.push('', `Perkiraan selesai ${C.jam(C.akhir(k.H))}`); }
    return L.join('\n');
  }
  let tanda = '';
  TK.detik = paksa => {
    if (TK.layar) return gambarLayar(); if (TK.view !== 'jalan' || !$('.live')) return; const k = keadaan();
    const t = k.H.map(o => C.jam(o.s) + o.over + '|' + o.gap).join(); if (!paksa && t !== tanda && document.activeElement?.id !== 'lN') { tanda = t; const u = $('.cards'); if (u) u.innerHTML = TK.kartuBaris(k.H, k.on); } tanda = t;
    const rn = k.day.end0, ak = C.akhir(k.H); $('#fin').innerHTML = `<span>Perkiraan selesai <b class="num">${C.jam(ak)}</b></span>${k.on && Math.abs(ak - rn) >= 1 ? `<span>rencana <span class="num">${C.jam(rn)}</span></span>` : ''}`; if (k.habis) return;
    const big = $('#big'); if (k.c) { big.textContent = (k.sisa < 0 ? '+' : '') + mmss(k.sisa); big.className = 'big' + (k.sisa < 0 ? ' over' : ''); $('#sub').textContent = k.sisa < 0 ? 'lewat dari waktunya' : `sisa, selesai ${C.jam(k.c.s + (k.c.r.d || 0))}`; const p = k.total ? Math.min(100, (1 - k.sisa / k.total) * 100) : 100; $('#mt').style.width = p + '%'; $('#mt').className = k.sisa < 0 ? 'over' : k.sisa <= 300 ? 'low' : ''; }
    else if (k.on) { big.textContent = mmss(Math.max(0, k.sisa)); $('#sub').textContent = `menuju ${C.jam(k.cur.s)}`; } else { big.textContent = C.jam(k.cur.s); $('#sub').textContent = 'rencana mulai'; }
    const st = $('#st'); st.textContent = k.on ? kataTelat(k.telat) : `Sekarang pukul ${C.jam(k.now)}`; st.className = 'state' + (k.on ? k.telat > 0 ? ' late' : k.telat < 0 ? ' early' : '' : ' early');
    const p = k.on && C.perluPotong(k.H), cut = $('#cut'); cut.hidden = !p; if (p) { const m = `${p.over}|${p.dari?.id}`; if (cut.dataset.m !== m) { cut.dataset.m = m; cut.innerHTML = `<span>Lebih ${p.over} menit sebelum ${esc(p.kunci.t)} ${C.jam(p.kunci.l)}.</span>` + (p.dari ? `<button>Potong ${esc(p.dari.t)} ${p.over} menit</button>` : ''); if (p.dari) $('button', cut).onclick = () => TK.ubah((ev, d) => { d.rows.find(r => r.id === p.dari.id).d -= p.over; }, `${p.dari.t} dipotong ${p.over} menit.`); } }
    $('#nx').innerHTML = k.n ? `Berikutnya <span class="num">${C.jam(k.n.s)}</span><br><b>${esc(k.n.r.t)}</b>${k.n.r.c.pic ? '<br>' + esc(k.n.r.c.pic) : ''}` : 'Ini sesi terakhir.';
    $('#go').textContent = !k.on ? 'Mulai acara' : !k.c ? `Mulai ${k.cur.r.t}` : k.n ? (k.n.gap > 1 && k.n.r.l != null ? 'Sesi ini selesai' : 'Lanjut ke sesi berikutnya') : 'Selesaikan acara';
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
