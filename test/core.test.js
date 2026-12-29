const test = require('node:test'), A = require('node:assert/strict'), C = require('../js/core.js');
const T = s => C.bacaJam(s), base = new Date(2026, 9, 10).getTime(), ms = s => base + T(s) * 60000;
const hari = () => C.segarkan(C.hariBaru({ rows: [['Registrasi', 30], ['Pembukaan', 15], ['Materi', 120], ['Tanya jawab', 45], ['Ishoma', 60, 705], ['Penutupan', 15]].map(([t, d, l]) => C.barisBaru({ t, d, l: l ?? null })) }));
const jams = (d, now) => C.hitung(d, now ?? null).map(o => C.jam(o.s));

test('jam dan durasi yang biasa diketik', () => {
  for (const [s, v] of [['8', 480], ['08.30', 510], ['0830', 510], ['8:30 PM', 1230], ['12:15 AM', 15], ['08:00:00', 480], ['09.00 WIB', 540], ['25:00', null], ['abc', null]]) A.equal(C.bacaJam(s), v, s);
  for (const [s, v] of [['30', 30], ['30 menit', 30], ["15'", 15], ['1 jam', 60], ['1,5 jam', 90], ['1 jam 30 menit', 90], ['0:45', 45], ['x', null]]) A.equal(C.bacaDurasi(s), v, s);
  A.deepEqual(C.bacaRentang('08.00 - 08.30 WIB'), [480, 510]); A.deepEqual(C.bacaRentang('08.00 s.d 09.00'), [480, 540]); A.deepEqual(C.bacaRentang('23:30-00:15'), [1410, 1455]);
});
test('jam berantai, sesi terkunci diam', () => {
  const d = hari(); A.deepEqual(jams(d), ['08:00', '08:30', '08:45', '10:45', '11:45', '12:45']);
  d.rows.splice(1, 1); C.segarkan(d); A.deepEqual(jams(d), ['08:00', '08:30', '10:30', '11:45', '12:45']);
});
test('mulai telat 20 menit', () => {
  const d = hari(); C.lanjut(d, ms('08:20')); let h = C.hitung(d, 500);
  A.equal(C.telat(d, h), 20); A.deepEqual(h.map(o => C.jam(o.s)), ['08:20', '08:50', '09:05', '11:05', '11:45', '12:45']);
  const p = C.perluPotong(h); A.equal(p.over, 5); A.deepEqual(p.potong.map(x => [x.r.t, x.n]), [['Materi', 5]]);
  C.lanjut(d, ms('08:50')); A.equal(d.rows[0].z, ms('08:50')); A.equal(d.rows[1].a, ms('08:50')); A.equal(d.rows[0].b, 480);
});
test('sesi sebelum jam terkunci selesai awal: tidak langsung memulai yang terkunci', () => {
  const d = hari(); for (const t of ['08:00', '08:30', '08:45', '10:45', '11:20']) C.lanjut(d, ms(t));
  A.ok(!d.rows.some(C.jalan)); A.equal(C.jam(C.hitung(d, 680)[4].s), '11:45'); C.lanjut(d, ms('11:45')); A.ok(C.jalan(d.rows[4]));
});
test('molor melewati jam terkunci', () => {
  const d = hari(); C.lanjut(d, ms('08:00')); const h = C.hitung(d, 720); A.equal(C.jam(h[0].e), '12:00'); A.ok(h[4].s >= 720);
});
test('sesi dilewati tidak makan waktu', () => { const d = hari(); C.lanjut(d, ms('08:00')); d.rows[2].skip = true; A.equal(C.jam(C.hitung(d, 480)[3].s), '08:45'); });
test('pindah urutan saat jalan', () => { const d = hari(); C.lanjut(d, ms('08:00')); const i = d.rows.map(r => r.id); [i[1], i[2]] = [i[2], i[1]]; C.pindah(d, i); A.deepEqual(jams(d, 480).slice(0, 3), ['08:00', '08:30', '10:30']); A.equal(d.rows[1].b, 525); A.equal(d.rows[1].q, 510); });

test('baca tabel Excel dengan judul, header, kolom tambahan, dan jeda', () => {
  const r = C.bacaRundown(C.pecah('RUNDOWN SEMINAR\t\t\t\t\nSabtu, 10 Oktober 2026\t\t\t\t\nNo\tWaktu\tKegiatan\tPIC\tPerlengkapan\n1\t08.00 - 08.30\tRegistrasi\tBudi\tMeja\n2\t08.30 - 09.00\tPembukaan\tMC\t\n3\t10.00 - 11.00\tMateri\tSiti\tProyektor'));
  A.equal(r.judul, 'SEMINAR'); A.equal(r.days[0].date, '2026-10-10'); A.deepEqual(r.cols.map(c => c.name), ['PIC', 'Perlengkapan']);
  A.deepEqual(jams(r.days[0]), ['08:00', '08:30', '10:00']); A.deepEqual(r.days[0].rows.map(x => x.l), [null, null, 600]); A.equal(r.days[0].rows[2].c.pic, 'Siti');
});
test('kolom Mulai, Selesai, Durasi terpisah', () => {
  const r = C.bacaRundown(C.pecah('Mulai\tSelesai\tDurasi\tAcara\tPenanggung Jawab Acara\n08:00\t08:30\t30\tRegistrasi\tBudi\n08:30\t09:00\t30\tPembukaan\tMC'));
  A.deepEqual(r.days[0].rows.map(x => [x.t, x.d, x.c.pic]), [['Registrasi', 30, 'Budi'], ['Pembukaan', 30, 'MC']]);
});
test('tanpa header', () => {
  const r = C.bacaRundown(C.pecah('08:00\t08:30\tRegistrasi\tBudi\n08:30\t09:00\tPembukaan\tMC')); A.deepEqual(r.days[0].rows.map(x => [x.t, x.d]), [['Registrasi', 30], ['Pembukaan', 30]]);
  const q = C.bacaRundown(C.pecah('Registrasi\t30\tBudi\nPembukaan\t15\tMC')); A.deepEqual(q.days[0].rows.map(x => [x.t, x.d, x.c.pic ?? Object.values(x.c)[0]]), [['Registrasi', 30, 'Budi'], ['Pembukaan', 15, 'MC']]);
});
test('jam mulai saja: durasi dari sesi berikutnya', () => {
  const r = C.bacaRundown(C.pecah('Jam\tKegiatan\n08.00\tRegistrasi\n08.30\tPembukaan\n09.00\tMateri')); A.deepEqual(r.days[0].rows.map(x => x.d), [30, 30, null]);
});
test('dua hari', () => {
  const r = C.bacaRundown(C.pecah('Waktu\tKegiatan\nHari 1 - Sabtu, 10 Oktober 2026\t\n08.00-09.00\tA\n09.00-10.00\tB\nHari 2 - Minggu, 11 Oktober 2026\t\n07.00-08.00\tC')); A.deepEqual(r.days.map(d => [d.date, d.start, d.rows.length]), [['2026-10-10', 480, 2], ['2026-10-11', 420, 1]]);
});
test('lewat tengah malam', () => { const r = C.bacaRundown(C.pecah('Waktu\tKegiatan\n22.00-23.30\tApi unggun\n23.30-00.30\tRenungan\n00.30-01.00\tTidur')); A.deepEqual(r.days[0].rows.map(x => x.l), [null, null, null]); A.deepEqual(jams(r.days[0]), ['22:00', '23:30', '00:30']); });
test('teks WhatsApp', () => { const r = C.bacaRundown(C.pecah('*Rundown*\n08.00-08.30 Registrasi (Budi)\n08.30 - 09.00 : Pembukaan\n')); A.deepEqual(r.days[0].rows.map(x => x.t), ['Registrasi', 'Pembukaan']); });
test('bukan rundown', () => { A.equal(C.bacaRundown(C.pecah('Budi\nSiti')), null); A.equal(C.bacaRundown(C.pecah('Budi\tMeja\nSiti\tKursi')), null); });
test('LPJ', () => {
  const ev = C.acaraBaru({ name: 'Seminar', days: [hari()] }), d = ev.days[0]; for (const t of ['08:20', '08:50', '09:05', '11:20', '11:45', '12:45', '13:05']) C.lanjut(d, ms(t));
  const k = C.rekap(d); A.equal(k.nyata.length, 6); A.equal(k.selisih, 5); A.equal(k.molor[0].r.t, 'Materi'); A.match(C.ringkasan(ev), /08:20-13:05, selesai 5 menit lebih lambat/);
});
test('detik tidak membuat selisih berbeda dari jam yang tampil', () => { const d = hari(); C.lanjut(d, ms('08:01') + 37000); A.equal(C.telat(d, C.hitung(d, 481.7)), 1); });
test('isi jam nyata dari catatan kertas', () => {
  const d = hari(), id = d.rows.map(r => r.id), N = () => C.rekap(d).rows.map(o => o.as == null ? null : C.jam(o.as) + '-' + (o.ae == null ? '' : C.jam(o.ae)));
  C.koreksi(d, id[0], 'a', 492); C.koreksi(d, id[2], 'z', 670); C.koreksi(d, id[4], 'a', 710); C.koreksi(d, id[4], 'z', 770); C.isiKosong(d);
  A.deepEqual(N(), ['08:12-08:42', '08:42-08:57', '08:57-11:10', '11:10-11:50', '11:50-12:50', '12:50-13:05']);
  C.koreksi(d, id[4], 'z', 760); A.equal(N()[5], '12:40-12:55'); d.rows[1].skip = true; C.rantai(d); A.equal(N()[2], '08:42-11:10');
});
test('koreksi batas dua sesi yang menempel', () => { const d = hari(); C.lanjut(d, ms('08:00')); C.lanjut(d, ms('08:36')); C.koreksi(d, d.rows[0].id, 'z', 510); A.equal(d.rows[1].a, ms('08:30')); A.ok(C.jalan(d.rows[1])); A.match(C.koreksi(d, d.rows[0].id, 'z', 470), /lebih awal/); });
test('sesi tambahan dibanding durasinya sendiri; acara belum tuntas tidak disimpulkan', () => {
  const ev = C.acaraBaru({ days: [hari()] }), d = ev.days[0]; C.lanjut(d, ms('08:00')); d.rows.splice(1, 0, C.barisBaru({ t: 'Selingan', d: 15 })); C.lanjut(d, ms('08:30')); C.lanjut(d, ms('08:44'));
  const o = C.rekap(d).rows[1]; A.equal(o.ps, null); A.equal(o.dDur, -1); A.match(C.ringkasan(ev), /Baru 2 dari 7/); A.doesNotMatch(C.ringkasan(ev), /lebih cepat/);
});
test('tunda lalu pasang lagi menyimpan rencana asli', () => { const d = hari(); C.lanjut(d, ms('08:00')); const r = d.rows[1]; r.skip = true; C.lanjut(d, ms('08:30')); A.equal(d.rows[2].a, ms('08:30')); C.pasangLagi(d, r.id); A.equal(d.rows[2].t, 'Pembukaan'); A.equal(r.b, 510); });
test('potongan besar dibagi ke beberapa sesi', () => { const d = C.segarkan(C.hariBaru({ rows: [['A', 60], ['B', 20], ['C', 50], ['D', 20], ['I', 60, 600]].map(([t, x, l]) => C.barisBaru({ t, d: x, l: l ?? null })) })); C.lanjut(d, ms('08:00')); const p = C.perluPotong(C.hitung(d, 480)); A.equal(p.over, 30); A.equal(p.potong.reduce((t, x) => t + x.n, 0), 30); A.ok(p.potong.every(x => x.r.d - x.n >= 5)); });
test('teks WhatsApp dengan judul, tanggal, tempat', () => { const r = C.bacaRundown(C.pecah('*RUNDOWN BUKBER ALUMNI*\nSabtu, 10 Oktober 2026\nRumah Pak RT\n\n16.30 - 17.00 : Kumpul (Dina)\n17.00 - selesai : Foto (Dina)')); A.equal(r.judul, 'Bukber Alumni'); A.equal(r.tempat, 'Rumah Pak RT'); A.equal(r.days[0].date, '2026-10-10'); });
test('tempat setelah tanggal', () => A.equal(C.bacaRundown(C.pecah('Sabtu, 10 Oktober 2026 - Aula Gedung B\t\nWaktu\tKegiatan\n08.00-09.00\tA')).tempat, 'Aula Gedung B'));
test('dipakai lagi: durasi kembali ke rencana', () => { const d = hari(); C.lanjut(d, ms('08:00')); d.rows[2].d = 60; C.polos(d); A.equal(d.rows[2].d, 120); A.equal(d.mid, null); });
test('pemendekan hanya di antara dua jam tetap dan langsung cukup', () => {
  const d = C.segarkan(C.hariBaru({ start: 270, rows: [['Subuh', 60], ['Olahraga', 90], ['Sarapan', 60], ['Games', 180, 510], ['Ishoma', 90], ['Materi', 120], ['Pulang', 150, 780]].map(([t, x, l]) => C.barisBaru({ t, d: x, l: l ?? null })) }));
  const p = C.perluPotong(C.hitung(d, null)); A.equal(p.over, 120); A.ok(p.potong.every(x => ['Games', 'Ishoma', 'Materi'].includes(x.r.t))); A.equal(p.potong.reduce((t, x) => t + x.n, 0), 120); A.ok(p.potong.every(x => (x.r.d - x.n) % 5 === 0));
});
test('penanggung jawab didahulukan dari pengisi', () => { const r = C.bacaRundown(C.pecah('Waktu\tAcara\tPengisi\tPenanggung Jawab\n13.00-13.30\tOpen gate\t-\tHumas\n13.30-14.00\tBand\tSenja\tPanggung')), ev = C.acaraBaru({ cols: r.cols, days: r.days }); A.deepEqual(C.semuaPic(ev), ['Humas', 'Panggung']); A.match(C.teksRundown(ev), /Open gate \(Humas\)/); A.match(C.teksRundown(ev, 'Senja'), /Band/); });
test('kalimat ringkasan yang tidak disentuh ikut diperbarui', () => {
  const a = 'Pensi dilaksanakan. Acara direncanakan pukul 13:00-17:15 dan selesai 17 menit lebih lambat. Durasi 2 dari 9 sesi aman. Sesi yang melebihi durasi: Band 1: Senja 11 menit lebih lama.', b = a.replace('17 menit', '10 menit').replace('11 menit', '12 menit');
  let x = C.perbaruiTeks(a.replace('Pensi dilaksanakan.', 'Pensi berjalan meriah.'), a, b); A.ok(!/17 menit|11 menit/.test(x.teks)); A.match(x.teks, /meriah/);
  x = C.perbaruiTeks(a.replace('selesai 17 menit lebih lambat', 'mundur 17 menit'), a, b); A.equal(x.basi, true); A.match(x.teks, /12 menit/);
});
test('sesi tanpa durasi tidak dihitung molor', () => { const ev = C.acaraBaru({ days: [C.segarkan(C.hariBaru({ rows: [C.barisBaru({ t: 'A', d: 30 }), C.barisBaru({ t: 'Foto', d: null })] }))] }), d = ev.days[0]; C.lanjut(d, ms('08:00')); C.lanjut(d, ms('08:30')); C.lanjut(d, ms('08:50')); A.equal(C.rekap(d).rows[1].dDur, null); A.doesNotMatch(C.ringkasan(ev), /lebih lama|lambat/); });
test('catatan baik tidak jadi kendala', () => { const ev = C.acaraBaru({ days: [hari()] }), d = ev.days[0]; C.lanjut(d, ms('08:00')); C.lanjut(d, ms('08:45')); C.lanjut(d, ms('09:00')); d.rows[0].note = 'Antre'; d.rows[1].note = 'Lancar'; A.equal(C.kendala(ev), '- ' + d.rows[0].t + ': Antre'); d.rows[1].kd = true; A.match(C.kendala(ev), /Lancar/); });
test('jam perkiraan disebut di ringkasan', () => { const ev = C.acaraBaru({ days: [hari()] }), d = ev.days[0]; C.koreksi(d, d.rows[0].id, 'a', 487); A.match(C.ringkasan(ev), /sejak pukul 08:07/); C.isiKosong(d); A.match(C.ringkasan(ev), /memakai perkiraan/); });

const baca = t => C.bacaRundown(C.pecah(t)), inti = x => x.days.map(d => [d.date, ...d.rows.map(r => [C.jam(r.b), r.d, r.t].join(' '))]), DUA = [['', '08:00 60 A', '09:00 60 B']];
test('CSV: koma di dalam kutipan dan jam di kolom pertama', () => {
  const x = baca('Waktu,Kegiatan,PIC\n08.00-09.00,"Sambutan, doa",Budi\n09.00-10.00,Materi,Siti'); A.deepEqual(inti(x), [['', '08:00 60 Sambutan, doa', '09:00 60 Materi']]); A.equal(x.days[0].rows[0].c.pic, 'Budi');
  A.deepEqual(inti(baca('Mulai;Selesai;Kegiatan;PIC\n08:00;09:00;A;Budi\n09:00;10:00;B;Ani')), DUA);
});
test('hari dari kolom, tanggal saja, atau tulisan', () => {
  const B = [['2026-10-10', '08:00 60 A'], ['2026-10-11', '08:00 60 B']];
  A.deepEqual(inti(baca('Hari/Tanggal\tWaktu\tKegiatan\nSabtu, 10 Oktober 2026\t08.00-09.00\tA\nMinggu, 11 Oktober 2026\t08.00-09.00\tB')), B);
  A.deepEqual(inti(baca('Seminar\n10 Oktober 2026\nWaktu\tKegiatan\n08.00-09.00\tA\n11 Oktober 2026\n08.00-09.00\tB')), B);
  A.equal(baca('HARI PERTAMA\nWaktu\tKegiatan\n08.00-09.00\tA\nHARI KEDUA\n08.00-09.00\tB').days.length, 2);
  A.deepEqual(baca('Waktu\tKegiatan\tPIC\n09.00-11.30\tMateri\tA\n\tSholat Jumat\t\n13.00-14.00\tMateri 2\tB').days.map(d => d.rows.map(r => r.t)), [['Materi', 'Sholat Jumat', 'Materi 2']]);
});
test('judul kolom dan penulisan jam yang tidak rapi', () => {
  A.deepEqual(inti(baca('No\tAlokasi Waktu\tKegiatan\n1\t08.00-09.00\tA\n2\t09.00-10.00\tB')), DUA);
  A.deepEqual(inti(baca('Waktu\tTempat Kegiatan\tKegiatan\n08.00-09.00\tAula\tA\n09.00-10.00\tLab\tB')), DUA);
  for (const t of ['Pukul 08.00 - 09.00 A\nPukul 09.00 hingga 10.00 B', '🕗 08.00-09.00 A\n🕘 09.00-10.00 B', '[08.00-09.00] A\n[09.00-10.00] B', 'Waktu\tKegiatan\n8 - 9\tA\n9 - 10\tB', 'Waktu\tKegiatan\n08 : 00 - 09 : 00\tA\n09 : 00 - 10 : 00\tB']) A.deepEqual(inti(baca(t)), DUA, t);
});
const hr = (start, R) => C.segarkan(C.hariBaru({ start, date: '2026-10-10', rows: R.map(r => C.barisBaru(r)) })), wk = (dd, h, m) => new Date(2026, 9, dd, h, m).getTime(), tl = (d, t) => C.telat(d, C.hitung(d, C.keMenit(d, t)));
test('mulai di sekitar tengah malam memakai hari yang benar', () => {
  let d = hr(1430, [{ t: 'A', d: 30 }, { t: 'B', d: 30 }]); C.mulai(d, d.rows[0].id, wk(11, 0, 5)); A.equal(tl(d, wk(11, 0, 5)), 15);
  d = hr(0, [{ t: 'A', d: 30 }, { t: 'B', d: 30 }]); C.mulai(d, d.rows[0].id, wk(9, 23, 55)); A.equal(tl(d, wk(9, 23, 55)), -5);
});
test('sesi tanpa durasi tidak dianggap makin telat', () => { const d = hr(480, [{ t: 'A', d: 30 }, { t: 'Bebas', d: null }]); C.mulai(d, d.rows[0].id, wk(10, 8, 0)); C.lanjut(d, wk(10, 8, 30)); A.equal(tl(d, wk(10, 9, 0)), 0); });
test('pendekkan: batas yang batal dilewati, sesi yang baru diatur dipotong terakhir', () => {
  const p = d => { const x = C.perluPotong(C.hitung(d, null)); return [x.over, ...x.potong.map(y => y.r.t + y.n)]; };
  A.deepEqual(p(hr(480, [{ t: 'A', d: 30 }, { t: 'B', d: 60 }, { t: 'X', d: 10, l: 560, skip: true }, { t: 'C', d: 10, l: 560 }])), [10, 'B10']);
  A.deepEqual(p(hr(480, [{ t: 'A', d: 60 }, { t: 'B', d: 75, ub: true }, { t: 'C', d: 10, l: 600 }])), [15, 'A15']);
});
test('ringkasan dua hari yang kalimatnya kembar diperbarui di hari yang benar', () => {
  const L = 'Hari 1: selesai tepat waktu.\nHari 2: selesai tepat waktu.', x = C.perbaruiTeks(L + ' Peserta antusias.', L, 'Hari 1: selesai tepat waktu.\nHari 2: selesai 30 menit lebih lambat.');
  A.equal(x.teks, 'Hari 1: selesai tepat waktu.\nHari 2: selesai 30 menit lebih lambat. Peserta antusias.');
});
test('pemisah hari dengan emoji atau kata lain, dan judul kolom "Jenis Kegiatan"', () => {
  for (const [a, b] of [['📅 Sabtu, 10 Oktober 2026', '📅 Minggu, 11 Oktober 2026'], ['Rundown Hari 1', 'Rundown Hari 2'], ['=== Hari 1 ===', '=== Hari 2 ==='], ['[Hari 1]', '[Hari 2]']]) A.equal(baca(`${a}\n08.00-09.00 A (Budi)\n09.00-10.00 B\n${b}\n08.00-09.00 C\n09.00-10.00 D`).days.length, 2, a);
  const x = baca('No\tWaktu\tJenis Kegiatan\tPIC\n1\t08.00-09.00\tA\tBudi\n2\t09.00-10.00\tB\tAni'); A.deepEqual(inti(x), DUA); A.equal(x.cols[0].name, 'PIC');
  A.deepEqual(inti(baca('No\tJenis Kegiatan\tDurasi\tPIC\n1\tA\t60\tBudi\n2\tB\t60\tAni')), DUA);
});
test('ringkasan dengan paragraf pembuka sendiri tetap diperbarui', () => {
  const x = C.perbaruiTeks('Puji syukur.\n\nAcara selesai. Baru 1 dari 3 sesi.', 'Acara selesai. Baru 1 dari 3 sesi.', 'Acara selesai. Lamanya semua sesi sesuai rencana.'); A.equal(x.teks, 'Puji syukur.\n\nAcara selesai. Lamanya semua sesi sesuai rencana.'); A.equal(x.basi, false);
});
test('koreksi jam sebelum tengah malam untuk rencana lewat tengah malam', () => { const d = hr(10, [{ t: 'A', d: 30 }, { t: 'B', d: 30 }]); C.mulai(d, d.rows[0].id, wk(10, 23, 50)); A.equal(C.koreksi(d, d.rows[0].id, 'a', 1435), undefined); A.equal(d.rows[0].a, wk(10, 23, 55)); });
test('menunda sesi berikutnya tidak mengubah status telat', () => {
  const d = hr(480, [{ t: 'A', d: 30 }, { t: 'B', d: 45 }, { t: 'C', d: 30 }]); C.mulai(d, d.rows[0].id, wk(10, 8, 8)); const t = wk(10, 8, 10); A.equal(tl(d, t), 8); d.rows[1].skip = true; A.equal(tl(d, t), 8);
});
test('rencana awal memakai rundown sebelum acara mulai', () => {
  const d = hr(480, [{ t: 'A', d: 30 }, { t: 'B', d: 45, skip: true }, { t: 'C', d: 30 }, { t: 'D', d: 30 }]), R = () => C.hitung(C.rencanaHari(d), null).filter(o => !o.r.skip).map(o => C.jam(o.s) + o.r.t), awal = ['08:00A', '08:30C', '09:00D'];
  A.deepEqual(R(), awal); C.mulai(d, d.rows[0].id, wk(10, 8, 10)); A.deepEqual(R(), awal); d.rows[3].l = 900; d.rows.splice(2, 1); d.rows[0].d = 90; A.deepEqual(R(), awal);
});
test('jam tetap yang sudah lewat tidak membuat jadwal mundur', () => {
  const d = hr(840, [{ t: 'A', d: 60 }, { t: 'B', d: 20 }, { t: 'Asar', d: 20, l: 920 }]); C.mulai(d, d.rows[0].id, wk(10, 14, 0)); const h = C.hitung(d, 924); A.deepEqual(h.map(o => C.jam(o.s)), ['14:00', '15:24', '15:44']); A.equal(C.perluPotong(h), null);
});
test('ringkasan menyebut sesi yang urutannya berubah', () => {
  const ev = C.acaraBaru({ days: [hr(480, [{ t: 'A', d: 30 }, { t: 'B', d: 30 }, { t: 'C', d: 30 }])] }), d = ev.days[0]; C.mulai(d, d.rows[0].id, wk(10, 8, 0)); d.rows[1].skip = true; C.lanjut(d, wk(10, 8, 30)); C.pasangLagi(d, d.rows[1].id); C.lanjut(d, wk(10, 9, 0)); C.lanjut(d, wk(10, 9, 30)); A.match(C.ringkasan(ev), /Urutan yang berubah: B dari 08:30 ke 09:00\./);
});
test('durasi 5.00, jam bulat 8.00, tanggal berisi jam, dan kolom ruang', () => {
  A.deepEqual(baca('Durasi (menit)\tKegiatan\n30.00\tA\n5.00\tB').days[0].rows.map(r => r.d), [30, 5]);
  A.deepEqual(inti(baca('Waktu\tKegiatan\n8.00\tA\n9.00\tB\n10.00\tC')), [['', '08:00 60 A', '09:00 60 B', '10:00  C']]);
  A.deepEqual(baca('Mulai\tKegiatan\n2026-10-10 22:00\tA\n2026-10-11 00:00\tB\n2026-10-11 01:00\tC').days[0].rows.map(r => r.d), [120, 60, null]);
  A.deepEqual(baca('Waktu\tMateri\tNama Ruang\tPIC\n08.00-09.00\tAljabar\tR1\tBudi\n09.00-10.00\tKalkulus\tR2\tAni').days[0].rows.map(r => r.t), ['Aljabar', 'Kalkulus']);
  A.equal(baca('Rundown Hari 1 Seminar Nasional AI\n08.00-09.00 A\n09.00-10.00 B').judul, 'Hari 1 Seminar Nasional AI');
});
