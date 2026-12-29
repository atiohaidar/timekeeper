# Timekeeper

Susun rundown seperti di Excel, jalankan acaranya, lalu unduh LPJ-nya.

## Tiga tahap

1. **Susun.** Tempel tabel dari Excel, Google Sheets, atau WhatsApp, buka berkas `.xlsx`, atau ketik langsung. Grid-nya memakai pintasan Excel. Jam mulai dan selesai dihitung sendiri, dan sesi yang jamnya dikunci (misalnya Ishoma) tidak ikut bergeser.
2. **Jalankan.** Satu tombol untuk pindah sesi, dengan sisa waktu, keterlambatan, sesi berikutnya, dan usulan pemotongan bila akan menabrak jam terkunci. Ada layar terpisah untuk pembicara.
3. **LPJ.** Rencana, jam nyata, selisih, dan ringkasan terisi dari catatan tadi. Bisa diedit, lalu diunduh sebagai Word, Excel, atau PDF.

Data tersimpan di browser perangkat yang dipakai dan tidak dikirim ke server mana pun. Untuk membuka rundown di HP atau perangkat lain, pakai Bagikan, lalu Salin tautan. Isi rundown ada di dalam tautan itu, jadi siapa pun yang memegang tautannya bisa membacanya. Tautan adalah salinan: perubahan sesudahnya tidak ikut terkirim.

## Menjalankan

Buka `index.html` di browser. Tidak ada langkah build.

Tes logika: `node --test test/*.test.js`

## Susunan kode

| Berkas | Isi |
|---|---|
| `js/core.js` | Hitungan jadwal, pembaca tabel, isi LPJ (tanpa DOM, dites) |
| `js/store.js` | Simpanan, undo/redo, dialog, menu |
| `js/files.js` | Baca `.xlsx`/CSV, tulis `.xlsx` dan `.docx`, cetak |
| `js/grid.js` | Tahap Susun |
| `js/live.js` | Tahap Jalankan dan layar pembicara |
| `js/report.js` | Tahap LPJ |
| `js/app.js` | Kerangka halaman |
| `vendor/` | ExcelJS 4.4.0, docx 9.22.0, dan huruf, disimpan lokal supaya jalan tanpa internet |

Keputusan proyek dicatat di `docs/decision-log.md`.
