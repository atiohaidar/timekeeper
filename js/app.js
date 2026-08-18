/**
 * ============================================================================
 * TIMEKEEPER - MASTER APPLICATION BOOTSTRAP & EVENT ORCHESTRATOR
 * Multi-Monitor Stage Sync, Retroactive Corrections, Sound Toggle & Hotkeys
 * ============================================================================
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { State, Utils, TimeEngine, AgendaService, Spreadsheet, UIModal, UITimeline, UIDetail } = window.Timekeeper;

  const syncChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('timekeeper_sync') : null;

  const App = {
    // ------------------------------------------------------------------------
    // Public App Actions
    // ------------------------------------------------------------------------
    selectAgenda(id, openDrawer = false) {
      State.data.selectedAgendaId = id;
      UITimeline.highlightSelectedBlock();
      UIDetail.render();
      if (openDrawer) {
        UIDetail.openDrawer();
      }
    },

    renderAll() {
      this.renderHeader();
      UITimeline.render();
      UIDetail.render();
      UIModal.renderChangeLog();
    },

    renderHeader() {
      const nameEl = document.getElementById('display-event-name');
      const inputEl = document.getElementById('input-event-name');
      const baseTimeInput = document.getElementById('input-base-start-time');
      const soundBtn = document.getElementById('btn-toggle-sound');

      if (nameEl) nameEl.textContent = State.data.eventName;
      if (inputEl) inputEl.value = State.data.eventName;
      if (baseTimeInput) baseTimeInput.value = State.data.baseStartTime || '08:00';

      if (soundBtn) {
        if (State.data.audioMuted) {
          soundBtn.textContent = '🔇';
          soundBtn.title = 'Notifikasi Suara: Bisu (Klik untuk Aktifkan)';
          soundBtn.classList.add('muted');
        } else {
          soundBtn.textContent = '🔊';
          soundBtn.title = 'Notifikasi Suara: Aktif (Klik untuk Bisu)';
          soundBtn.classList.remove('muted');
        }
      }
    },

    // ------------------------------------------------------------------------
    // Clock Loop & Audio Synthesizer Triggers
    // ------------------------------------------------------------------------
    initClockLoop() {
      setInterval(() => {
        State.data.currentTime = new Date();

        // Header Clock
        const clockEl = document.getElementById('clock-display');
        if (clockEl) clockEl.textContent = Utils.formatTimeHHMMSS(State.data.currentTime);

        // Active Stopwatch
        const running = State.getRunningAgenda();
        if (running && running.actualStartTime) {
          const diffMs = State.data.currentTime.getTime() - new Date(running.actualStartTime).getTime();
          State.data.elapsedSeconds = Math.max(0, Math.floor(diffMs / 1000));
          running.actualDurationSeconds = State.data.elapsedSeconds;
          UIDetail.updateStopwatch(running);
        }

        // Live Header finish time sync
        UITimeline.updateHeaderFinishTime();
      }, 1000);
    },

    // ------------------------------------------------------------------------
    // Event Listeners Binding
    // ------------------------------------------------------------------------
    setupEventListeners() {
      // 1. Inline Event Name Edit
      const titleEl = document.getElementById('display-event-name');
      const titleInput = document.getElementById('input-event-name');

      if (titleEl && titleInput) {
        titleEl.addEventListener('click', () => {
          titleEl.style.display = 'none';
          titleInput.style.display = 'inline-block';
          titleInput.focus();
          titleInput.select();
        });

        const saveEventName = () => {
          if (titleInput.value.trim()) {
            State.data.eventName = titleInput.value.trim();
            titleEl.textContent = State.data.eventName;
            State.saveToStorage();
          }
          titleEl.style.display = 'inline-block';
          titleInput.style.display = 'none';
          UIDetail.render();
        };

        titleInput.addEventListener('blur', saveEventName);
        titleInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') saveEventName();
          else if (e.key === 'Escape') {
            titleInput.value = State.data.eventName;
            titleEl.style.display = 'inline-block';
            titleInput.style.display = 'none';
          }
        });
      }

      // 1b. Base Start Time Change
      const baseTimeInput = document.getElementById('input-base-start-time');
      if (baseTimeInput) {
        baseTimeInput.addEventListener('change', (e) => {
          const newTime = e.target.value;
          if (newTime) {
            TimeEngine.recalculateStartTimes(newTime);
            UIModal.showToast(`Jam mulai acara diset ke ${newTime} 📅`, 'info');
            this.renderAll();
          }
        });
      }

      // 1c. Sound Mute / Unmute Toggle (Also unlocks browser AudioContext policy)
      const soundBtn = document.getElementById('btn-toggle-sound');
      if (soundBtn) {
        soundBtn.addEventListener('click', () => {
          State.data.audioMuted = !State.data.audioMuted;
          if (!State.data.audioMuted) {
            Utils.playWarningChime();
            UIModal.showToast('Suara notifikasi aktif 🔊', 'info');
          } else {
            UIModal.showToast('Suara notifikasi dibisukan 🔇', 'info');
          }
          this.renderHeader();
        });
      }

      // 2. Menu Dropdown Toggle
      const btnMenu = document.getElementById('btn-menu-toggle');
      const dropdown = document.getElementById('menu-dropdown');

      if (btnMenu && dropdown) {
        btnMenu.addEventListener('click', (e) => {
          e.stopPropagation();
          dropdown.style.display = dropdown.style.display === 'block' ? 'none' : 'block';
        });

        document.addEventListener('click', () => {
          if (dropdown) dropdown.style.display = 'none';
        });
      }

      // Menu Dropdown Items
      document.getElementById('btn-open-stage-popout')?.addEventListener('click', () => {
        if (dropdown) dropdown.style.display = 'none';
        UIModal.openStagePopout();
      });

      document.getElementById('btn-open-template-menu')?.addEventListener('click', () => {
        if (dropdown) dropdown.style.display = 'none';
        UIModal.openTemplatePicker();
      });

      document.getElementById('btn-open-import')?.addEventListener('click', () => {
        if (dropdown) dropdown.style.display = 'none';
        UIModal.openImport();
      });
      
      document.getElementById('btn-export-excel')?.addEventListener('click', () => {
        if (dropdown) dropdown.style.display = 'none';
        if (State.data.agendas.length === 0) {
          UIModal.showToast('Belum ada agenda untuk diekspor!', 'warning');
          return;
        }
        Spreadsheet.exportCurrentAgendasExcel();
        UIModal.showToast('File Excel Rundown berhasil diunduh! 📁', 'success');
      });

      document.getElementById('btn-export-report')?.addEventListener('click', () => {
        if (dropdown) dropdown.style.display = 'none';
        if (State.data.agendas.length === 0) {
          UIModal.showToast('Belum ada agenda untuk dilaporkan!', 'warning');
          return;
        }
        Spreadsheet.exportAuditReportCSV();
        UIModal.showToast('Laporan evaluasi rundown berhasil diunduh! 📊', 'success');
      });

      document.getElementById('btn-open-changelog-menu')?.addEventListener('click', () => {
        if (dropdown) dropdown.style.display = 'none';
        UIModal.toggleChangeLog(true);
      });

      document.getElementById('btn-reset-demo')?.addEventListener('click', () => {
        if (dropdown) dropdown.style.display = 'none';
        UIModal.showConfirmation(
          'Reset ke Data Awal?',
          'Semua perubahan agenda dan catatan akan dikosongkan ke kondisi awal.',
          () => {
            State.resetToDefault();
            TimeEngine.recalculateStartTimes();
            UIModal.showToast('Data berhasil dikosongkan! 🗑️', 'info');
            this.renderAll();
          }
        );
      });

      // 3. Header Add Agenda & Stage Mode
      document.getElementById('btn-header-add')?.addEventListener('click', () => {
        UIModal.openAddAgenda();
      });

      document.getElementById('btn-open-stage-mode')?.addEventListener('click', () => {
        UIModal.openStageMode();
      });

      // 4. Stage Mode Controls
      document.getElementById('btn-close-stage')?.addEventListener('click', () => {
        UIModal.closeStageMode();
      });

      document.getElementById('stage-btn-popout')?.addEventListener('click', () => {
        UIModal.closeStageMode();
        UIModal.openStagePopout();
      });

      const handlePrimaryAction = () => {
        const running = State.getRunningAgenda();
        if (running) {
          // Instant 1-Click Stop (No Friction Modal)
          AgendaService.stopAgenda(running.id, true);
          UIModal.showToast(`Agenda "${running.title}" selesai! ✅`, 'success');
          
          // Auto-select next waiting agenda
          const nextWaiting = State.getNextWaitingAgenda();
          if (nextWaiting) {
            State.data.selectedAgendaId = nextWaiting.id;
          }
          this.renderAll();
        } else {
          // Start selected agenda
          const targetId = State.data.selectedAgendaId || State.getSortedAgendas()[0]?.id;
          if (targetId) {
            const agenda = State.data.agendas.find(a => a.id === targetId);
            if (agenda?.status === 'done') {
              AgendaService.resumeAgenda(targetId);
              UIModal.showToast(`Agenda "${agenda?.title}" dilanjutkan! 🔁`, 'info');
            } else {
              AgendaService.startAgenda(targetId);
              UIModal.showToast(`Agenda "${agenda?.title}" dimulai! 🎉`, 'success');
            }
            State.data.chime5mPlayed = false;
            State.data.alarmOvertimePlayed = false;
            this.renderAll();
          }
        }
      };

      const handlePlus5Action = () => {
        const running = State.getRunningAgenda();
        const target = running || State.getSelectedAgenda();
        if (target) {
          AgendaService.adjustDuration(target.id, 5);
          UIModal.showToast(`Durasi "${target.title}" +5 menit! ⏱️`, 'info');
          State.data.chime5mPlayed = false;
          State.data.alarmOvertimePlayed = false;
          this.renderAll();
        }
      };

      document.getElementById('hud-btn-start')?.addEventListener('click', handlePrimaryAction);
      document.getElementById('hud-btn-stop')?.addEventListener('click', handlePrimaryAction);
      document.getElementById('hud-btn-plus5')?.addEventListener('click', handlePlus5Action);

      document.getElementById('stage-btn-action')?.addEventListener('click', handlePrimaryAction);
      document.getElementById('stage-btn-plus5')?.addEventListener('click', handlePlus5Action);

      // 5. Template Picker Actions
      document.getElementById('btn-close-template-modal')?.addEventListener('click', () => {
        UIModal.closeTemplatePicker();
      });

      document.querySelectorAll('.btn-tpl-option').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const tplKey = e.currentTarget.dataset.tpl;
          if (tplKey) {
            const loaded = State.loadTemplate(tplKey);
            if (loaded) {
              TimeEngine.recalculateStartTimes();
              UIModal.showToast(`Template "${State.PRESET_TEMPLATES[tplKey].name}" dimuat! 🪄`, 'success');
              UIModal.closeTemplatePicker();
              this.renderAll();
            }
          }
        });
      });

      // 6. Slide-over Detail Drawer & Retroactive Time Editor
      document.getElementById('btn-close-detail-drawer')?.addEventListener('click', () => UIDetail.closeDrawer());
      document.getElementById('detail-drawer-backdrop')?.addEventListener('click', () => UIDetail.closeDrawer());

      document.getElementById('drawer-btn-edit')?.addEventListener('click', () => {
        if (State.data.selectedAgendaId) {
          UIDetail.closeDrawer();
          UIModal.openEditAgenda(State.data.selectedAgendaId);
        }
      });

      document.getElementById('drawer-btn-delete')?.addEventListener('click', () => {
        if (State.data.selectedAgendaId) {
          const agenda = State.getSelectedAgenda();
          UIModal.showConfirmation(
            'Hapus Agenda?',
            `Hapus agenda "${agenda?.title}" secara permanen?`,
            () => {
              AgendaService.deleteAgenda(State.data.selectedAgendaId);
              UIModal.showToast('Agenda dihapus! 🗑️', 'info');
              UIDetail.closeDrawer();
              this.renderAll();
            }
          );
        }
      });

      // Retroactive Time Correction Buttons
      document.getElementById('drawer-btn-snap-planned')?.addEventListener('click', () => {
        if (State.data.selectedAgendaId) {
          AgendaService.snapActualToPlanned(State.data.selectedAgendaId);
          UIModal.showToast('Waktu selesai berhasil dikoreksi sesuai durasi rencana! ⚡', 'success');
          this.renderAll();
        }
      });

      document.getElementById('drawer-btn-save-correction')?.addEventListener('click', () => {
        if (State.data.selectedAgendaId) {
          const start = document.getElementById('drawer-input-act-start')?.value;
          const end = document.getElementById('drawer-input-act-end')?.value;
          if (start && end) {
            AgendaService.updateActualTimes(State.data.selectedAgendaId, start, end);
            UIModal.showToast('Koreksi waktu aktual tersimpan! 💾', 'success');
            this.renderAll();
          } else {
            UIModal.showToast('Silakan isi jam mulai dan selesai riil!', 'warning');
          }
        }
      });

      // Auto-save notes
      let notesTimer = null;
      document.getElementById('drawer-notes')?.addEventListener('input', (e) => {
        if (notesTimer) clearTimeout(notesTimer);
        notesTimer = setTimeout(() => {
          if (State.data.selectedAgendaId) {
            AgendaService.updateNotes(State.data.selectedAgendaId, e.target.value);
          }
        }, 400);
      });

      // 7. Slide-out Change Log
      document.getElementById('btn-close-changelog')?.addEventListener('click', () => UIModal.toggleChangeLog(false));
      document.getElementById('changelog-backdrop')?.addEventListener('click', () => UIModal.toggleChangeLog(false));

      // 8. Confirmation Modal
      document.getElementById('btn-close-confirm')?.addEventListener('click', () => UIModal.closeConfirmation());
      document.getElementById('btn-cancel-confirm')?.addEventListener('click', () => UIModal.closeConfirmation());
      document.getElementById('btn-ok-confirm')?.addEventListener('click', () => UIModal.handleConfirm());

      // 9. Add/Edit Agenda Modal
      document.getElementById('btn-close-agenda-modal')?.addEventListener('click', () => UIModal.closeAgendaModal());
      document.getElementById('btn-cancel-agenda-modal')?.addEventListener('click', () => UIModal.closeAgendaModal());
      document.getElementById('btn-save-agenda-modal')?.addEventListener('click', () => {
        const editId = document.getElementById('agenda-edit-id')?.value;
        const title = document.getElementById('agenda-input-title')?.value.trim();
        const pic = document.getElementById('agenda-input-pic')?.value.trim();
        const duration = parseInt(document.getElementById('agenda-input-duration')?.value, 10);
        const isFixedAnchor = document.getElementById('agenda-input-fixed')?.checked || false;
        const desc = document.getElementById('agenda-input-desc')?.value.trim();

        if (!title) {
          UIModal.showToast('Judul agenda wajib diisi!', 'warning');
          return;
        }

        if (editId) {
          AgendaService.updateAgenda(editId, { title, pic, plannedDuration: duration || 15, isFixedAnchor, description: desc });
          UIModal.showToast(`Agenda "${title}" diperbarui! ✏️`, 'success');
        } else {
          const newAgenda = AgendaService.addAgenda({ title, pic, plannedDuration: duration || 15, isFixedAnchor, description: desc });
          UIModal.showToast(`Agenda "${newAgenda.title}" ditambahkan! ➕`, 'success');
        }

        UIModal.closeAgendaModal();
        this.renderAll();
      });

      // 10. Import Modal
      document.getElementById('btn-close-import-modal')?.addEventListener('click', () => UIModal.closeImport());
      document.getElementById('btn-cancel-import')?.addEventListener('click', () => UIModal.closeImport());
      document.getElementById('btn-import-replace')?.addEventListener('click', () => {
        const raw = document.getElementById('import-raw-textarea')?.value;
        const startTime = document.getElementById('import-base-start-time')?.value || '08:00';
        const parsed = Spreadsheet.parseSpreadsheetText(raw, false);

        if (parsed.length === 0) {
          UIModal.showToast('Silakan paste data tabel dari Excel/Sheets terlebih dahulu!', 'warning');
          return;
        }

        UIModal.showConfirmation(
          'Ganti Seluruh Jadwal?',
          `Seluruh rundown saat ini akan digantikan oleh ${parsed.length} agenda baru.`,
          () => {
            const count = Spreadsheet.executeImport(parsed, startTime, true);
            UIModal.showToast(`Berhasil mengimpor ${count} agenda! 📥`, 'success');
            UIModal.closeImport();
            this.renderAll();
          }
        );
      });

      // 11. Complete Keyboard Hotkeys
      window.addEventListener('keydown', (e) => {
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

        // Spacebar: Primary Action (Start / Finish)
        if (e.code === 'Space') {
          e.preventDefault();
          handlePrimaryAction();
        }
        // + or = or Right Arrow: +5 Minutes
        else if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
          e.preventDefault();
          handlePlus5Action();
        }
        // F or F11: Stage Fullscreen Mode Toggle
        else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          UIModal.toggleStageMode();
        }
        // Escape: Close Overlays & Drawers
        else if (e.key === 'Escape') {
          UIModal.closeStageMode();
          UIModal.closeTemplatePicker();
          UIModal.closeAgendaModal();
          UIModal.closeImport();
          UIModal.closeConfirmation();
          UIDetail.closeDrawer();
        }
        // ArrowUp / ArrowDown: Navigation through agendas
        else if (e.key === 'ArrowUp') {
          e.preventDefault();
          const sorted = State.getSortedAgendas();
          const currIdx = sorted.findIndex(a => a.id === State.data.selectedAgendaId);
          if (currIdx > 0) {
            this.selectAgenda(sorted[currIdx - 1].id, false);
            UITimeline.scrollToAgenda(sorted[currIdx - 1].id);
          }
        }
        else if (e.key === 'ArrowDown') {
          e.preventDefault();
          const sorted = State.getSortedAgendas();
          const currIdx = sorted.findIndex(a => a.id === State.data.selectedAgendaId);
          if (currIdx !== -1 && currIdx < sorted.length - 1) {
            this.selectAgenda(sorted[currIdx + 1].id, false);
            UITimeline.scrollToAgenda(sorted[currIdx + 1].id);
          }
        }
        // Undo / Redo (Ctrl+Z / Ctrl+Y)
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          const success = State.undo(() => {
            TimeEngine.recalculateStartTimes();
            this.renderAll();
          });
          if (success) UIModal.showToast('Undo berhasil ↩️', 'info');
        } else if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') || ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')) {
          e.preventDefault();
          const success = State.redo(() => {
            TimeEngine.recalculateStartTimes();
            this.renderAll();
          });
          if (success) UIModal.showToast('Redo berhasil ↪️', 'info');
        }
      });

      // 12. Cross-Window / Multi-Screen Sync Listener
      window.addEventListener('storage', () => {
        State.loadFromStorage();
        this.renderAll();
      });

      if (syncChannel) {
        syncChannel.onmessage = () => {
          State.loadFromStorage();
          this.renderAll();
        };
      }
    },

    // ------------------------------------------------------------------------
    // App Initialization
    // ------------------------------------------------------------------------
    init() {
      State.loadFromStorage();
      TimeEngine.recalculateStartTimes();
      this.setupEventListeners();
      this.initClockLoop();
      this.renderAll();
    }
  };

  window.Timekeeper.App = App;

  // DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.init());
  } else {
    App.init();
  }

})(window);
