/**
 * TIMEKEEPER - MODULE: STATE
 * Central Reactive Store, Base Start Time, Fixed Anchors, Undo/Redo & Multi-Window Sync
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { Utils } = window.Timekeeper;

  const STORAGE_KEY = 'timekeeper_clean_v2';
  const MAX_UNDO = 50;

  const PRESET_TEMPLATES = {
    seminar: {
      name: 'Seminar / Webinar Nasional',
      items: [
        { title: 'Registrasi Peserta & Check-in', duration: 30, pic: 'Kesekretariatan', desc: 'Peserta masuk dan presensi.', isFixedAnchor: false },
        { title: 'Pembukaan oleh MC', duration: 10, pic: 'MC', desc: 'Opening formal dan pembacaan tata tertib.', isFixedAnchor: false },
        { title: 'Menyanyikan Lagu Indonesia Raya', duration: 5, pic: 'Operator', desc: 'Semua hadirin berdiri.', isFixedAnchor: false },
        { title: 'Sambutan Ketua Panitia', duration: 10, pic: 'Ketua Panitia', desc: 'Laporan persiapan acara.', isFixedAnchor: false },
        { title: 'Penyampaian Materi Utama (Keynote)', duration: 45, pic: 'Narasumber', desc: 'Sesi paparan materi inti.', isFixedAnchor: false },
        { title: 'Sesi Tanya Jawab & Diskusi', duration: 20, pic: 'Moderator', desc: 'Sesi interaktif audiens.', isFixedAnchor: false },
        { title: 'Ishoma / Istirahat Siang', duration: 45, pic: 'Sie Konsumsi', desc: 'Sholat Dzuhur & makan siang.', isFixedAnchor: true },
        { title: 'Penyerahan Plakat & Sertifikat', duration: 5, pic: 'Pimpinan', desc: 'Foto bersama narasumber.', isFixedAnchor: false },
        { title: 'Doorprize & Penutupan', duration: 10, pic: 'MC', desc: 'Pengumuman pemenang dan penutup.', isFixedAnchor: false }
      ]
    },
    workshop: {
      name: 'Workshop & Pelatihan Praktik',
      items: [
        { title: 'Briefing Awal & Instalasi Tools', duration: 20, pic: 'Instruktur', desc: 'Persiapan software dan file materi.', isFixedAnchor: false },
        { title: 'Materi Konsep Dasar', duration: 30, pic: 'Pemateri', desc: 'Pengantar teori singkat.', isFixedAnchor: false },
        { title: 'Praktik Terbimbing (Hands-on Lab)', duration: 60, pic: 'Instruktur + Mentor', desc: 'Peserta mengerjakan studi kasus.', isFixedAnchor: false },
        { title: 'Review Hasil Karya & Q&A', duration: 25, pic: 'Instruktur', desc: 'Evaluasi hasil praktik peserta.', isFixedAnchor: false },
        { title: 'Foto Bersama & Pembagian Akses', duration: 10, pic: 'LO', desc: 'Dokumentasi dan link sertifikat.', isFixedAnchor: false }
      ]
    },
    rapat: {
      name: 'Rapat Kerja / Rapat Pleno',
      items: [
        { title: 'Pembukaan & Pembacaan Agenda Rapat', duration: 10, pic: 'Sekretaris', desc: 'Penetapan kuorum dan agenda.', isFixedAnchor: false },
        { title: 'Pemaparan Laporan Progress Divisi', duration: 35, pic: 'Koordinator', desc: 'Update capaian program kerja.', isFixedAnchor: false },
        { title: 'Sesi Diskusi Masalah & Solusi', duration: 40, pic: 'Pimpinan Rapat', desc: 'Brainstorming dan penyusunan mitigasi.', isFixedAnchor: false },
        { title: 'Pengambilan Keputusan & Action Items', duration: 20, pic: 'Pimpinan Rapat', desc: 'Penetapan timeline dan PIC tindak lanjut.', isFixedAnchor: false },
        { title: 'Penutupan & Notulensi', duration: 10, pic: 'Notulis', desc: 'Pengesahan ringkasan rapat.', isFixedAnchor: false }
      ]
    },
    wedding: {
      name: 'Akad Nikah & Resepsi Singkat',
      items: [
        { title: 'Penyambutan Keluarga & Kirab Masuk', duration: 15, pic: 'Protokoler', desc: 'Kedatangan rombongan mempelai.', isFixedAnchor: false },
        { title: 'Prosesi Ijab Qabul & Pembacaan Doa', duration: 30, pic: 'Penghulu / Petugas', desc: 'Rangkaian inti akad nikah.', isFixedAnchor: false },
        { title: 'Sungkeman & Nasehat Pernikahan', duration: 20, pic: 'Penceramah', desc: 'Sesi restu orang tua.', isFixedAnchor: false },
        { title: 'Sesi Foto Keluarga Inti', duration: 25, pic: 'Fotografer', desc: 'Dokumentasi bertahap keluarga.', isFixedAnchor: false },
        { title: 'Ramah Tamah & Jamuan Makan', duration: 60, pic: 'Sie Konsumsi', desc: 'Pemberian ucapan selamat dan santap bersama.', isFixedAnchor: false }
      ]
    }
  };

  const rawState = {
    eventName: 'Rundown Acara',
    baseStartTime: '08:00',
    agendas: [],
    selectedAgendaId: null,
    changeLog: [],
    isEditMode: false,

    // Time & Audio Controls
    currentTime: new Date(),
    isSimulated: false,
    isPaused: false,
    elapsedSeconds: 0,
    audioMuted: false,
    chime5mPlayed: false,
    alarmOvertimePlayed: false,

    // Undo / Redo
    undoStack: [],
    redoStack: [],
    isUndoing: false,

    // Drag and Drop
    draggedId: null
  };

  const syncChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('timekeeper_sync') : null;

  window.Timekeeper.State = {
    data: rawState,
    PRESET_TEMPLATES,

    broadcast() {
      if (syncChannel) {
        try {
          syncChannel.postMessage({ type: 'STATE_UPDATED', timestamp: Date.now() });
        } catch (e) {}
      }
    },

    getSortedAgendas() {
      return [...rawState.agendas].sort((a, b) => a.order - b.order);
    },

    getSelectedAgenda() {
      if (!rawState.selectedAgendaId) return null;
      return rawState.agendas.find(a => a.id === rawState.selectedAgendaId) || null;
    },

    getRunningAgenda() {
      return rawState.agendas.find(a => a.status === 'running') || null;
    },

    getNextWaitingAgenda() {
      const running = this.getRunningAgenda();
      const sorted = this.getSortedAgendas();
      if (running) {
        const runningIdx = sorted.findIndex(a => a.id === running.id);
        return sorted.slice(runningIdx + 1).find(a => a.status === 'waiting') || null;
      }
      return sorted.find(a => a.status === 'waiting') || null;
    },

    snapshot() {
      if (rawState.isUndoing) return;
      rawState.undoStack.push(JSON.stringify(rawState.agendas));
      if (rawState.undoStack.length > MAX_UNDO) rawState.undoStack.shift();
      rawState.redoStack = [];
      this.saveToStorage();
    },

    undo(callback) {
      const last = rawState.undoStack.pop();
      if (!last) return false;

      rawState.isUndoing = true;
      rawState.redoStack.push(JSON.stringify(rawState.agendas));

      try {
        rawState.agendas = JSON.parse(last, Utils.dateReviver);
        if (typeof callback === 'function') callback();
      } finally {
        rawState.isUndoing = false;
        this.saveToStorage();
      }
      return true;
    },

    redo(callback) {
      const next = rawState.redoStack.pop();
      if (!next) return false;

      rawState.isUndoing = true;
      rawState.undoStack.push(JSON.stringify(rawState.agendas));

      try {
        rawState.agendas = JSON.parse(next, Utils.dateReviver);
        if (typeof callback === 'function') callback();
      } finally {
        rawState.isUndoing = false;
        this.saveToStorage();
      }
      return true;
    },

    saveToStorage() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          eventName: rawState.eventName,
          baseStartTime: rawState.baseStartTime,
          agendas: rawState.agendas,
          changeLog: rawState.changeLog
        }));
        this.broadcast();
      } catch (e) {
        console.error('Storage save error', e);
      }
    },

    loadFromStorage() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw, Utils.dateReviver);
          if (parsed.eventName) rawState.eventName = parsed.eventName;
          if (parsed.baseStartTime) rawState.baseStartTime = parsed.baseStartTime;
          if (Array.isArray(parsed.agendas)) {
            rawState.agendas = parsed.agendas;
          }
          if (Array.isArray(parsed.changeLog)) rawState.changeLog = parsed.changeLog;
        } else {
          rawState.agendas = [];
        }
      } catch (e) {
        console.error('Storage load error', e);
        rawState.agendas = [];
      }

      if (rawState.agendas.length > 0) {
        rawState.selectedAgendaId = rawState.agendas[0].id;
      } else {
        rawState.selectedAgendaId = null;
      }
    },

    loadTemplate(templateKey) {
      const tpl = PRESET_TEMPLATES[templateKey];
      if (!tpl) return false;

      this.snapshot();
      rawState.eventName = tpl.name;

      const [h, m] = (rawState.baseStartTime || '08:00').split(':').map(Number);
      const base = new Date();
      base.setHours(h || 8, m || 0, 0, 0);

      let cumMins = 0;
      rawState.agendas = tpl.items.map((item, index) => {
        const start = new Date(base.getTime() + cumMins * 60000);
        cumMins += item.duration;

        return {
          id: Utils.generateId(),
          title: item.title,
          description: item.desc || '',
          pic: item.pic || '-',
          plannedStartTime: start,
          plannedDuration: item.duration,
          actualStartTime: null,
          actualEndTime: null,
          actualDurationSeconds: 0,
          status: 'waiting',
          isFixedAnchor: Boolean(item.isFixedAnchor),
          notes: '',
          order: index,
          reminders: []
        };
      });

      rawState.selectedAgendaId = rawState.agendas[0]?.id || null;
      this.saveToStorage();
      return true;
    },

    resetToDefault() {
      localStorage.removeItem(STORAGE_KEY);
      rawState.eventName = 'Rundown Acara';
      rawState.baseStartTime = '08:00';
      rawState.agendas = [];
      rawState.selectedAgendaId = null;
      rawState.changeLog = [];
      rawState.undoStack = [];
      rawState.redoStack = [];
      rawState.elapsedSeconds = 0;
      rawState.chime5mPlayed = false;
      rawState.alarmOvertimePlayed = false;
      this.saveToStorage();
    },

    addChangeLog(type, description, agenda) {
      const entry = {
        id: Utils.generateId(),
        timestamp: new Date(),
        type,
        description,
        agendaId: agenda ? agenda.id : 'system',
        agendaTitle: agenda ? agenda.title : 'Timekeeper System'
      };
      rawState.changeLog.unshift(entry);
      if (rawState.changeLog.length > 100) rawState.changeLog.pop();
      this.saveToStorage();
    }
  };
})(window);
