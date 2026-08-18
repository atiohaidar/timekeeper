/**
 * TIMEKEEPER - MODULE: UI DETAIL, MINIMAL HUD & STAGE MODE
 * Fully Synchronized Timers across Main HUD, Stage Overlay & Pop-out Stage Monitor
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
      this.updateStageOverlay(activeAgenda, running);

      if (selected) {
        this.renderDetailDrawer(selected);
      }
    },

    renderMinimalHUD(agenda, running) {
      const titleEl = document.getElementById('hud-title');
      const digitsEl = document.getElementById('hud-digits');
      const targetEl = document.getElementById('hud-target');
      const tagEl = document.getElementById('hud-live-tag');
      const nextUpWrap = document.getElementById('hud-next-up');
      const nextUpTitle = document.getElementById('hud-next-title');

      const btnStart = document.getElementById('hud-btn-start');
      const btnStop = document.getElementById('hud-btn-stop');
      const btnPlus5 = document.getElementById('hud-btn-plus5');

      if (!agenda) {
        if (titleEl) titleEl.textContent = 'Belum ada agenda';
        if (digitsEl) { digitsEl.textContent = '00:00'; digitsEl.className = 'hud-digits'; }
        if (targetEl) targetEl.textContent = '/ 00:00';
        if (tagEl) tagEl.style.display = 'none';
        if (nextUpWrap) nextUpWrap.style.display = 'none';
        if (btnStart) btnStart.style.display = 'none';
        if (btnStop) btnStop.style.display = 'none';
        if (btnPlus5) btnPlus5.style.display = 'none';
        return;
      }

      // Next Up Queue Teaser
      const nextAgenda = State.getNextWaitingAgenda();
      if (nextAgenda && nextUpWrap && nextUpTitle) {
        nextUpWrap.style.display = 'block';
        nextUpTitle.textContent = `${nextAgenda.title} (${nextAgenda.pic || '-'} • ${nextAgenda.plannedDuration}m)`;
      } else if (nextUpWrap) {
        nextUpWrap.style.display = 'none';
      }

      const targetText = `/ ${String(agenda.plannedDuration).padStart(2, '0')}:00`;

      if (running && running.id === agenda.id) {
        if (titleEl) titleEl.innerHTML = `<span style="color: var(--color-danger); font-weight: 700;">LIVE:</span> ${agenda.title}`;
        if (targetEl) targetEl.textContent = targetText;
        if (tagEl) tagEl.style.display = 'inline-block';

        if (btnStart) btnStart.style.display = 'none';
        if (btnStop) btnStop.style.display = 'inline-flex';
        if (btnPlus5) btnPlus5.style.display = 'inline-flex';

        this.updateStopwatch(running);
      } else if (agenda.status === 'done') {
        if (titleEl) titleEl.innerHTML = `<span style="color: var(--color-success); font-weight: 700;">Selesai:</span> ${agenda.title}`;
        if (digitsEl) {
          digitsEl.textContent = Utils.formatSecondsMMSS(agenda.actualDurationSeconds || (agenda.plannedDuration * 60));
          digitsEl.className = 'hud-digits';
        }
        if (targetEl) targetEl.textContent = targetText;
        if (tagEl) tagEl.style.display = 'none';

        if (btnStart) { btnStart.style.display = 'inline-flex'; btnStart.textContent = '🔁 Lanjutkan'; }
        if (btnStop) btnStop.style.display = 'none';
        if (btnPlus5) btnPlus5.style.display = 'none';
      } else {
        if (titleEl) titleEl.textContent = agenda.title;
        if (digitsEl) { digitsEl.textContent = '00:00'; digitsEl.className = 'hud-digits'; }
        if (targetEl) targetEl.textContent = targetText;
        if (tagEl) tagEl.style.display = 'none';

        if (btnStart) { btnStart.style.display = 'inline-flex'; btnStart.textContent = '▶️ Mulai Sekarang'; }
        if (btnStop) btnStop.style.display = 'none';
        if (btnPlus5) btnPlus5.style.display = 'none';
      }
    },

    updateStopwatch(agenda) {
      const digitsEl = document.getElementById('hud-digits');
      const stageDigitsEl = document.getElementById('stage-digits');
      if (!agenda) return;

      const elapsed = agenda.actualDurationSeconds || 0;
      const targetSec = agenda.plannedDuration * 60;
      const remainingSec = targetSec - elapsed;

      const elapsedText = Utils.formatSecondsMMSS(elapsed);
      if (digitsEl) digitsEl.textContent = elapsedText;
      if (stageDigitsEl) stageDigitsEl.textContent = elapsedText;

      // Audio Alerts & Color Synchronization
      if (elapsed > targetSec) {
        // OVERTIME
        if (digitsEl) digitsEl.className = 'hud-digits overtime';
        if (stageDigitsEl) stageDigitsEl.className = 'stage-digits overtime';

        if (!State.data.audioMuted && !State.data.alarmOvertimePlayed) {
          Utils.playOvertimeAlarm();
          State.data.alarmOvertimePlayed = true;
        }
      } else if (remainingSec <= 300 && remainingSec > 0) {
        // 5-MINUTE WARNING
        if (digitsEl) digitsEl.className = 'hud-digits warning-5m';
        if (stageDigitsEl) stageDigitsEl.className = 'stage-digits warning-5m';

        if (!State.data.audioMuted && !State.data.chime5mPlayed && remainingSec <= 300 && remainingSec >= 298) {
          Utils.playWarningChime();
          State.data.chime5mPlayed = true;
        }
      } else {
        // NORMAL
        if (digitsEl) digitsEl.className = 'hud-digits';
        if (stageDigitsEl) stageDigitsEl.className = 'stage-digits';
      }
    },

    updateStageOverlay(agenda, running) {
      const titleEl = document.getElementById('stage-agenda-title');
      const picEl = document.getElementById('stage-agenda-pic');
      const digitsEl = document.getElementById('stage-digits');
      const stageTargetEl = document.getElementById('stage-target');
      const clockEl = document.getElementById('stage-current-clock');
      const eventNameEl = document.getElementById('stage-event-title');
      const nextValEl = document.getElementById('stage-next-val');
      const actionBtn = document.getElementById('stage-btn-action');

      if (clockEl) clockEl.textContent = Utils.formatTimeHHMMSS(State.data.currentTime);
      if (eventNameEl) eventNameEl.textContent = State.data.eventName;

      const nextAgenda = State.getNextWaitingAgenda();
      if (nextValEl) {
        nextValEl.textContent = nextAgenda ? `${nextAgenda.title} (${nextAgenda.pic || '-'} • ${nextAgenda.plannedDuration}m)` : 'Semua agenda selesai 🎉';
      }

      if (!agenda) {
        if (titleEl) titleEl.textContent = 'Belum Ada Agenda';
        if (picEl) picEl.textContent = 'Silakan tambahkan agenda';
        if (digitsEl) { digitsEl.textContent = '00:00'; digitsEl.className = 'stage-digits'; }
        if (stageTargetEl) stageTargetEl.textContent = '/ 00:00';
        if (actionBtn) actionBtn.style.display = 'none';
        return;
      }

      if (titleEl) titleEl.textContent = agenda.title;
      if (picEl) picEl.textContent = `PIC: ${agenda.pic || '-'} • Rencana: ${agenda.plannedDuration} menit`;
      if (stageTargetEl) stageTargetEl.textContent = `/ ${String(agenda.plannedDuration).padStart(2, '0')}:00`;

      if (running && running.id === agenda.id) {
        if (actionBtn) {
          actionBtn.style.display = 'inline-block';
          actionBtn.textContent = '✅ Selesai Sekarang (Spasi)';
          actionBtn.style.backgroundColor = 'var(--color-success)';
        }
        this.updateStopwatch(running);
      } else if (agenda.status === 'done') {
        if (digitsEl) {
          digitsEl.textContent = Utils.formatSecondsMMSS(agenda.actualDurationSeconds || (agenda.plannedDuration * 60));
          digitsEl.className = 'stage-digits';
        }
        if (actionBtn) {
          actionBtn.style.display = 'inline-block';
          actionBtn.textContent = '🔁 Lanjutkan Sesi (Spasi)';
          actionBtn.style.backgroundColor = 'var(--color-primary)';
        }
      } else {
        if (digitsEl) {
          digitsEl.textContent = '00:00';
          digitsEl.className = 'stage-digits';
        }
        if (actionBtn) {
          actionBtn.style.display = 'inline-block';
          actionBtn.textContent = '▶️ Mulai Sesi Ini (Spasi)';
          actionBtn.style.backgroundColor = 'var(--color-primary)';
        }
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
      if (durEl) durEl.textContent = `${agenda.plannedDuration} menit ${agenda.isFixedAnchor ? '🔒 (Waktu Terkunci)' : ''}`;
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
        if (hasDelay && !agenda.isFixedAnchor) {
          estWrap.style.display = 'block';
          if (estScheduleEl) estScheduleEl.textContent = `${Utils.formatTimeHHMM(estStart)} - ${Utils.formatTimeHHMM(estEnd)}`;
        } else {
          estWrap.style.display = 'none';
        }
      }

      // Render Retroactive Time Correction Box (For Done/Running sessions)
      const correctionWrap = document.getElementById('drawer-correction-box');
      if (correctionWrap) {
        if (agenda.status === 'done' || agenda.actualStartTime) {
          correctionWrap.style.display = 'flex';
          const actStartInp = document.getElementById('drawer-input-act-start');
          const actEndInp = document.getElementById('drawer-input-act-end');
          
          if (actStartInp && agenda.actualStartTime) {
            actStartInp.value = Utils.formatTimeHHMM(agenda.actualStartTime);
          }
          if (actEndInp && agenda.actualEndTime) {
            actEndInp.value = Utils.formatTimeHHMM(agenda.actualEndTime);
          }
        } else {
          correctionWrap.style.display = 'none';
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
