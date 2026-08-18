/**
 * TIMEKEEPER - MODULE: SPREADSHEET
 * 7-Column TSV/CSV Parser, Templates, AI Prompt Generator & Export Utilities
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { State, Utils, TimeEngine } = window.Timekeeper;

  window.Timekeeper.Spreadsheet = {
    parseSpreadsheetText(rawText, hasHeader = true) {
      if (!rawText || !rawText.trim()) return [];

      const lines = rawText.trim().split(/\r?\n/);
      if (lines.length === 0) return [];

      const dataLines = hasHeader ? lines.slice(1) : lines;

      return dataLines.map(line => {
        let cols = line.split('\t');
        if (cols.length < 2) {
          cols = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
        }

        const clean = (val) => (val || '').trim().replace(/^"|"$/g, '').replace(/""/g, '"');

        const title = clean(cols[0]) || 'Tanpa Judul';
        const rawDur = clean(cols[1]) || '15';
        const duration = Math.max(1, parseInt(rawDur.replace(/[^0-9]/g, ''), 10) || 15);
        const pic = clean(cols[2]) || '-';
        const description = clean(cols[3]) || '';

        const remOffset = clean(cols[4]);
        const remDiv = clean(cols[5]);
        const remMsg = clean(cols[6]);

        const reminders = [];
        if (remDiv || remMsg) {
          reminders.push({
            id: Utils.generateId(),
            offsetMinutes: parseInt(remOffset, 10) || 0,
            division: remDiv || 'Acara',
            message: remMsg || 'Pengingat',
            icon: '⏰'
          });
        }

        return {
          title,
          duration,
          pic,
          description,
          reminders
        };
      }).filter(item => item.title && item.title !== 'Tanpa Judul');
    },

    executeImport(parsedItems, baseStartTimeStr, replaceAll = false) {
      if (parsedItems.length === 0) return 0;
      State.snapshot();

      State.data.baseStartTime = baseStartTimeStr || '08:00';
      const [h, m] = State.data.baseStartTime.split(':').map(Number);
      let currentStart = new Date();
      currentStart.setHours(h || 8, m || 0, 0, 0);

      const newAgendas = parsedItems.map((item) => {
        const start = new Date(currentStart);
        currentStart = new Date(currentStart.getTime() + item.duration * 60000);

        return {
          id: Utils.generateId(),
          title: item.title,
          pic: item.pic,
          plannedStartTime: start,
          plannedDuration: item.duration,
          actualStartTime: null,
          actualEndTime: null,
          actualDurationSeconds: 0,
          status: 'waiting',
          description: item.description,
          notes: '',
          order: 0,
          reminders: item.reminders || []
        };
      });

      if (replaceAll) {
        State.data.agendas = newAgendas.map((a, i) => ({ ...a, order: i }));
        State.data.selectedAgendaId = State.data.agendas[0]?.id || null;
      } else {
        const lastOrder = Math.max(...State.data.agendas.map(a => a.order), -1);
        const appended = newAgendas.map((a, i) => ({ ...a, order: lastOrder + 1 + i }));
        State.data.agendas.push(...appended);
      }

      TimeEngine.recalculateStartTimes();
      State.saveToStorage();
      State.addChangeLog('import', `Import ${newAgendas.length} agenda dari spreadsheet (${replaceAll ? 'Ganti Semua' : 'Tambahkan'})`, State.data.agendas[0]);
      return newAgendas.length;
    },

    exportCurrentAgendasExcel() {
      const headers = ['Judul Agenda', 'Durasi (menit)', 'PIC', 'Deskripsi', 'Rem-Waktu', 'Rem-Divisi', 'Rem-Pesan'];
      const rows = State.getSortedAgendas().map(a => {
        const rem = a.reminders[0] || { offsetMinutes: '', division: '', message: '' };
        return [
          `"${a.title.replace(/"/g, '""')}"`,
          a.plannedDuration,
          `"${a.pic.replace(/"/g, '""')}"`,
          `"${a.description.replace(/"/g, '""')}"`,
          rem.offsetMinutes !== undefined ? rem.offsetMinutes : '',
          `"${(rem.division || '').replace(/"/g, '""')}"`,
          `"${(rem.message || '').replace(/"/g, '""')}"`
        ].join(',');
      });

      const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      this.downloadBlob(csvContent, `rundown-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
    },

    exportAuditReportCSV() {
      const headers = ['Judul', 'PIC', 'Status', 'Rencana Mulai', 'Rencana Durasi (m)', 'Aktual Mulai', 'Aktual Selesai', 'Aktual Durasi (m)', 'Catatan'];
      const rows = State.getSortedAgendas().map(a => {
        const actDur = a.actualDurationSeconds ? (a.actualDurationSeconds / 60).toFixed(1) : '';
        return [
          `"${a.title.replace(/"/g, '""')}"`,
          `"${a.pic.replace(/"/g, '""')}"`,
          a.status,
          Utils.formatTimeHHMM(a.plannedStartTime),
          a.plannedDuration,
          a.actualStartTime ? Utils.formatTimeHHMM(a.actualStartTime) : '-',
          a.actualEndTime ? Utils.formatTimeHHMM(a.actualEndTime) : '-',
          actDur,
          `"${a.notes.replace(/"/g, '""')}"`
        ].join(',');
      });

      const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      this.downloadBlob(csvContent, `laporan-timekeeper-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
    },

    downloadBlob(content, filename, type) {
      const blob = new Blob([content], { type });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };
})(window);
