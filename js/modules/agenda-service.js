/**
 * TIMEKEEPER - MODULE: AGENDA SERVICE
 * Agenda Management, Workflow Transitions, Retroactive Time Adjustments & Fixed Anchors
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { State, Utils, TimeEngine } = window.Timekeeper;

  window.Timekeeper.AgendaService = {
    startAgenda(id, startAt, initialElapsed = 0, logDesc) {
      State.snapshot();
      const agenda = State.data.agendas.find(a => a.id === id);
      if (!agenda) return;

      const running = State.getRunningAgenda();
      if (running && running.id !== id) {
        this.stopAgenda(running.id, false);
      }

      const now = new Date(State.data.currentTime);
      const effectiveStart = startAt ? new Date(startAt) : now;

      agenda.status = 'running';
      agenda.actualStartTime = effectiveStart;
      agenda.actualEndTime = null;
      agenda.actualDurationSeconds = Math.max(0, initialElapsed);
      State.data.elapsedSeconds = Math.max(0, initialElapsed);

      State.addChangeLog('start', logDesc || `Dimulai pada ${Utils.formatTimeHHMM(effectiveStart)}`, agenda);
      TimeEngine.recalculateStartTimes();
    },

    startAgendaOnTime(id) {
      const agenda = State.data.agendas.find(a => a.id === id);
      if (!agenda) return;

      const now = new Date(State.data.currentTime);
      const planned = new Date(agenda.plannedStartTime);
      const effectiveStart = planned.getTime() <= now.getTime() ? planned : now;

      this.startAgenda(id, effectiveStart, 0, `Dimulai tepat jadwal pada ${Utils.formatTimeHHMM(effectiveStart)}`);
    },

    resumeAgenda(id) {
      const agenda = State.data.agendas.find(a => a.id === id);
      if (!agenda) return;

      const now = new Date(State.data.currentTime);
      const prevSecs = Math.max(0, agenda.actualDurationSeconds || 0);
      const resumedStart = new Date(now.getTime() - prevSecs * 1000);

      this.startAgenda(id, resumedStart, prevSecs, `Dilanjutkan kembali pada ${Utils.formatTimeHHMM(now)}`);
    },

    stopAgenda(id, markDone = true) {
      State.snapshot();
      const agenda = State.data.agendas.find(a => a.id === id);
      if (!agenda) return;

      const endedAt = new Date(State.data.currentTime);
      agenda.actualEndTime = endedAt;
      agenda.actualDurationSeconds = State.data.elapsedSeconds;

      if (markDone) {
        agenda.status = 'done';
        State.addChangeLog('done', `Selesai pada ${Utils.formatTimeHHMM(endedAt)} (${Math.round(State.data.elapsedSeconds / 60)} menit)`, agenda);

        // Auto-select next waiting agenda
        const sorted = State.getSortedAgendas();
        const currIdx = sorted.findIndex(a => a.id === id);
        if (currIdx !== -1 && currIdx < sorted.length - 1) {
          const next = sorted.slice(currIdx + 1).find(a => a.status === 'waiting');
          if (next) State.data.selectedAgendaId = next.id;
        }
      }

      State.data.elapsedSeconds = 0;
      TimeEngine.recalculateStartTimes();
    },

    // ------------------------------------------------------------------------
    // Retroactive Time Correction (Solves "Lupa Stop Timer" and manual overrides)
    // ------------------------------------------------------------------------
    updateActualTimes(id, startHHMM, endHHMM) {
      State.snapshot();
      const agenda = State.data.agendas.find(a => a.id === id);
      if (!agenda) return false;

      const base = new Date();
      if (startHHMM) {
        const [sh, sm] = startHHMM.split(':').map(Number);
        agenda.actualStartTime = new Date(base.setHours(sh || 8, sm || 0, 0, 0));
      }
      if (endHHMM) {
        const [eh, em] = endHHMM.split(':').map(Number);
        agenda.actualEndTime = new Date(base.setHours(eh || 8, em || 0, 0, 0));
      }

      if (agenda.actualStartTime && agenda.actualEndTime) {
        const diffMs = agenda.actualEndTime.getTime() - agenda.actualStartTime.getTime();
        agenda.actualDurationSeconds = Math.max(0, Math.floor(diffMs / 1000));
        agenda.status = 'done';
      }

      State.addChangeLog('adjust', `Koreksi waktu aktual: ${startHHMM} - ${endHHMM}`, agenda);
      TimeEngine.recalculateStartTimes();
      State.saveToStorage();
      return true;
    },

    snapActualToPlanned(id) {
      State.snapshot();
      const agenda = State.data.agendas.find(a => a.id === id);
      if (!agenda) return false;

      const start = agenda.actualStartTime ? new Date(agenda.actualStartTime) : new Date(agenda.plannedStartTime);
      agenda.actualStartTime = start;
      agenda.actualEndTime = new Date(start.getTime() + agenda.plannedDuration * 60000);
      agenda.actualDurationSeconds = agenda.plannedDuration * 60;
      agenda.status = 'done';

      State.addChangeLog('adjust', `Koreksi selesai tepat durasi rencana (${agenda.plannedDuration}m)`, agenda);
      TimeEngine.recalculateStartTimes();
      State.saveToStorage();
      return true;
    },

    cancelAgenda(id) {
      State.snapshot();
      const agenda = State.data.agendas.find(a => a.id === id);
      if (!agenda) return;

      if (agenda.status === 'running') {
        State.data.elapsedSeconds = 0;
      }

      agenda.status = 'cancelled';
      State.addChangeLog('cancel', 'Dibatalkan', agenda);

      const sorted = State.getSortedAgendas();
      const currIdx = sorted.findIndex(a => a.id === id);
      if (currIdx !== -1 && currIdx < sorted.length - 1) {
        const next = sorted.slice(currIdx + 1).find(a => a.status === 'waiting');
        if (next) State.data.selectedAgendaId = next.id;
      }

      TimeEngine.recalculateStartTimes();
    },

    adjustDuration(id, deltaMinutes) {
      State.snapshot();
      const agenda = State.data.agendas.find(a => a.id === id);
      if (!agenda) return false;

      if (agenda.plannedDuration + deltaMinutes < 1) {
        return false;
      }

      agenda.plannedDuration += deltaMinutes;
      const sign = deltaMinutes > 0 ? `+${deltaMinutes}` : `${deltaMinutes}`;
      State.addChangeLog('adjust', `Durasi diubah ${sign} menit (Total: ${agenda.plannedDuration}m)`, agenda);

      TimeEngine.recalculateStartTimes();
      return true;
    },

    addAgenda(data, insertAfterId) {
      State.snapshot();
      const id = Utils.generateId();
      const sorted = State.getSortedAgendas();
      let newOrder = sorted.length;

      if (insertAfterId) {
        const idx = sorted.findIndex(a => a.id === insertAfterId);
        if (idx !== -1) {
          newOrder = idx + 1;
          State.data.agendas.forEach(a => {
            if (a.order >= newOrder) a.order++;
          });
        }
      }

      const newAgenda = {
        id,
        title: data.title || 'Agenda Baru',
        pic: data.pic || '-',
        plannedStartTime: new Date(),
        plannedDuration: parseInt(data.plannedDuration, 10) || 15,
        actualStartTime: null,
        actualEndTime: null,
        actualDurationSeconds: 0,
        status: 'waiting',
        isFixedAnchor: Boolean(data.isFixedAnchor),
        description: data.description || '',
        notes: '',
        order: newOrder,
        reminders: []
      };

      State.data.agendas.push(newAgenda);
      TimeEngine.recalculateStartTimes();
      State.saveToStorage();
      State.data.selectedAgendaId = id;
      State.addChangeLog('adjust', `Menambahkan agenda "${newAgenda.title}"`, newAgenda);
      return newAgenda;
    },

    updateAgenda(id, updates) {
      State.snapshot();
      const agenda = State.data.agendas.find(a => a.id === id);
      if (agenda) {
        Object.assign(agenda, updates);
        TimeEngine.recalculateStartTimes();
        State.saveToStorage();
        State.addChangeLog('adjust', `Mengubah informasi agenda`, agenda);
      }
      return agenda;
    },

    deleteAgenda(id) {
      State.snapshot();
      const idx = State.data.agendas.findIndex(a => a.id === id);
      if (idx !== -1) {
        const [deleted] = State.data.agendas.splice(idx, 1);
        State.getSortedAgendas().forEach((a, i) => { a.order = i; });
        if (State.data.selectedAgendaId === id) {
          State.data.selectedAgendaId = State.data.agendas[0]?.id || null;
        }
        TimeEngine.recalculateStartTimes();
        State.saveToStorage();
        return deleted;
      }
      return null;
    },

    reorderAgendas(fromIndex, toIndex) {
      if (fromIndex === toIndex) return;
      State.snapshot();
      const sorted = State.getSortedAgendas();
      const [moved] = sorted.splice(fromIndex, 1);
      if (!moved) return;

      sorted.splice(toIndex, 0, moved);
      sorted.forEach((agenda, idx) => {
        const orig = State.data.agendas.find(a => a.id === agenda.id);
        if (orig) orig.order = idx;
      });

      State.addChangeLog('swap', `Urutan dipindahkan ke posisi #${toIndex + 1}`, moved);
      TimeEngine.recalculateStartTimes();
      State.saveToStorage();
    },

    updateNotes(id, text) {
      const agenda = State.data.agendas.find(a => a.id === id);
      if (agenda) {
        agenda.notes = text;
        State.saveToStorage();
      }
    }
  };
})(window);
