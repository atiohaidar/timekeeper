/**
 * TIMEKEEPER - MODULE: UI DETAIL & MINIMALIST BOTTOM HUD
 * Controls Minimal Bottom HUD Stopwatch & Slide-Over Detail Drawer
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { State, Utils, TimeEngine, AgendaService, UIModal } = window.Timekeeper;

  window.Timekeeper.UIDetail = {
    render() {
      const selected = State.getSelectedAgenda();
      const running = State.getRunningAgenda();
      const activeAgenda = running || selected || State.getSortedAgendas()[0];

      this.renderMinimalHUD(activeAgenda, running);
      if (selected) {
        this.renderDetailDrawer(selected);
      }
    },

    renderMinimalHUD(agenda, running) {
      const titleEl = document.getElementById('hud-title');
      const digitsEl = document.getElementById('hud-digits');
      const targetEl = document.getElementById('hud-target');
      const dotEl = document.getElementById('hud-live-dot');

      const btnStart = document.getElementById('hud-btn-start');
      const btnStop = document.getElementById('hud-btn-stop');
      const btnPlus5 = document.getElementById('hud-btn-plus5');

      if (!agenda) {
        if (titleEl) titleEl.textContent = 'Belum ada agenda';
        if (digitsEl) digitsEl.textContent = '00:00';
        if (targetEl) targetEl.textContent = '/ 00:00';
        if (dotEl) dotEl.style.display = 'none';
        if (btnStart) btnStart.style.display = 'none';
        if (btnStop) btnStop.style.display = 'none';
        if (btnPlus5) btnPlus5.style.display = 'none';
        return;
      }

      if (running && running.id === agenda.id) {
        if (titleEl) titleEl.innerHTML = `<span style="color: var(--color-danger); font-weight: 700;">LIVE:</span> ${agenda.title}`;
        if (targetEl) targetEl.textContent = `/ ${agenda.plannedDuration}:00`;
        if (dotEl) dotEl.style.display = 'block';

        if (btnStart) btnStart.style.display = 'none';
        if (btnStop) btnStop.style.display = 'inline-flex';
        if (btnPlus5) btnPlus5.style.display = 'inline-flex';

        this.updateStopwatch(running);
      } else if (agenda.status === 'done') {
        if (titleEl) titleEl.innerHTML = `<span style="color: var(--color-success); font-weight: 700;">Selesai:</span> ${agenda.title}`;
        if (digitsEl) digitsEl.textContent = Utils.formatSecondsMMSS(agenda.actualDurationSeconds || (agenda.plannedDuration * 60));
        if (targetEl) targetEl.textContent = `/ ${agenda.plannedDuration}:00`;
        if (dotEl) dotEl.style.display = 'none';

        if (btnStart) { btnStart.style.display = 'inline-flex'; btnStart.textContent = '🔁 Lanjutkan'; }
        if (btnStop) btnStop.style.display = 'none';
        if (btnPlus5) btnPlus5.style.display = 'none';
      } else {
        if (titleEl) titleEl.textContent = agenda.title;
        if (digitsEl) digitsEl.textContent = '00:00';
        if (targetEl) targetEl.textContent = `/ ${agenda.plannedDuration}:00`;
        if (dotEl) dotEl.style.display = 'none';

        if (btnStart) { btnStart.style.display = 'inline-flex'; btnStart.textContent = '▶️ Mulai Sekarang'; }
        if (btnStop) btnStop.style.display = 'none';
        if (btnPlus5) btnPlus5.style.display = 'none';
      }
    },

    updateStopwatch(agenda) {
      const digitsEl = document.getElementById('hud-digits');
      if (!digitsEl || !agenda) return;

      const elapsed = agenda.actualDurationSeconds || 0;
      const targetSec = agenda.plannedDuration * 60;

      digitsEl.textContent = Utils.formatSecondsMMSS(elapsed);

      if (elapsed > targetSec) {
        digitsEl.classList.add('overtime');
      } else {
        digitsEl.classList.remove('overtime');
      }
    },

    renderDetailDrawer(agenda) {
      const titleEl = document.getElementById('drawer-title');
      const picEl = document.getElementById('drawer-pic');
      const durEl = document.getElementById('drawer-duration');
      const descEl = document.getElementById('drawer-desc');
      const scheduleEl = document.getElementById('drawer-schedule');
      const estWrap = document.getElementById('drawer-delay-wrap');
      const estScheduleEl = document.getElementById('drawer-est-schedule');
      const statusPill = document.getElementById('drawer-status-pill');
      const notesEl = document.getElementById('drawer-notes');

      if (titleEl) titleEl.textContent = agenda.title;
      if (picEl) picEl.textContent = agenda.pic || '-';
      if (durEl) durEl.textContent = `${agenda.plannedDuration} menit`;
      if (descEl) descEl.textContent = agenda.description || 'Tidak ada deskripsi.';
      if (notesEl) notesEl.value = agenda.notes || '';

      if (statusPill) {
        statusPill.className = `status-pill ${agenda.status}`;
        statusPill.textContent = agenda.status === 'waiting' ? '⏳ Menunggu' : agenda.status === 'running' ? '🔴 LIVE' : agenda.status === 'done' ? '✓ Selesai' : 'Dibatalkan';
      }

      const estMap = TimeEngine.getEstimatedStartTimesMap();
      const estStart = estMap.get(agenda.id) || agenda.plannedStartTime;
      const estEnd = new Date(estStart.getTime() + agenda.plannedDuration * 60000);
      const plannedEnd = new Date(agenda.plannedStartTime.getTime() + agenda.plannedDuration * 60000);
      const hasDelay = Math.abs(estStart.getTime() - agenda.plannedStartTime.getTime()) > 60000;

      if (scheduleEl) scheduleEl.textContent = `${Utils.formatTimeHHMM(agenda.plannedStartTime)} - ${Utils.formatTimeHHMM(plannedEnd)}`;
      if (estWrap) {
        if (hasDelay) {
          estWrap.style.display = 'block';
          if (estScheduleEl) estScheduleEl.textContent = `${Utils.formatTimeHHMM(estStart)} - ${Utils.formatTimeHHMM(estEnd)}`;
        } else {
          estWrap.style.display = 'none';
        }
      }
    },

    openDrawer() {
      document.getElementById('detail-drawer')?.classList.add('open');
      document.getElementById('detail-drawer-backdrop')?.classList.add('active');
    },

    closeDrawer() {
      document.getElementById('detail-drawer')?.classList.remove('open');
      document.getElementById('detail-drawer-backdrop')?.classList.remove('active');
    }
  };
})(window);
