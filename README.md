# Timekeeper ⏱️

Dashboard manajemen rundown acara yang modern, bersih, dan ultra-minimalis, dibangun dengan **Vanilla Web Architecture (HTML5, Modern CSS, Modular Vanilla JavaScript)** tanpa dependensi eksternal ataupun build step.

---

## 🌟 Fitur Utama

- 📋 **Tabel Rundown 4 Kolom Zen**: Tampilan bersih (*Waktu*, *Kegiatan*, *PIC*, *Status*) yang bebas distraksi.
- ⏱️ **Kalkulasi Waktu Cascading (Dynamic Shift)**: Jika suatu agenda molor atau durasinya disesuaikan (`+5 Menit`), seluruh jadwal agenda berikutnya otomatis bergeser maju secara real-time.
- 🔴 **Live Stopwatch & Countdown**: Timer presisi dengan penanda lembur (*overtime*) visual merah jika durasi melebihi rencana.
- 📥 **Import & Export Spreadsheet (Excel / Google Sheets)**:
  - Copy-paste baris tabel langsung dari Excel/Sheets.
  - Simpan dan unduh rundown ke format `.csv` (Excel-ready).
- 📂 **Slide-Over Detail Drawer**:
  - Catatan pelaksanaan sesi dengan auto-save.
  - Komparasi jadwal rencana vs estimasi aktual.
  - Form edit & hapus agenda.
- 🔄 **Undo & Redo Ring**: Riwayat 50 perubahan dengan shortcut `Ctrl+Z` dan `Ctrl+Y`.
- 💾 **LocalStorage Sync**: Data tersimpan otomatis di browser lokal.

---

## 🚀 Cara Menjalankan

Tidak perlu install Node.js, `npm install`, ataupun build server. Cukup:

1. Buka file `index.html` langsung di browser pilihan kamu (Chrome, Edge, Firefox, Safari, dll).
2. Selesai!

---

## 📁 Struktur Kode Modular

```bash
timekeeper/
├── index.html                   # Semantic HTML5 table viewport & modals
├── css/
│   └── style.css                # Minimalist CSS design system & typography
└── js/
    ├── modules/
    │   ├── utils.js             # Formatter waktu (HH:MM, HH:MM:SS), tanggal ID & helper
    │   ├── state.js             # Central store, storage sync, undo/redo
    │   ├── time-engine.js       # Dynamic cascading shift engine
    │   ├── agenda-service.js    # State machine (Start, Stop, Resume, Adjust, CRUD)
    │   ├── spreadsheet.js       # TSV/CSV Excel parser & CSV exporter
    │   ├── ui-modal.js          # Modal dialogs & toast popups
    │   ├── ui-timeline.js       # 4-Column Table View renderer
    │   └── ui-detail.js         # Minimalist Bottom HUD & Detail drawer
    └── app.js                   # Master bootstrap & clock interval
```
