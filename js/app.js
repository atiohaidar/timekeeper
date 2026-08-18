/**
 * ============================================================================
 * TIMEKEEPER - MASTER APPLICATION BOOTSTRAP & EVENT ORCHESTRATOR
 * Minimalist, Zen & Robust Event Delegation
 * ============================================================================
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { State, Utils, TimeEngine, AgendaService, Spreadsheet, UIModal, UITimeline, UIDetail } = window.Timekeeper;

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

      if (nameEl) nameEl.textContent = State.data.eventName;
      if (inputEl) inputEl.value = State.data.eventName;
    },

    // ------------------------------------------------------------------------
    // Clock Loop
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
          const diffMs = State.data.currentTime.getTime() - running.actualStartTime.getTime();
          State.data.elapsedSeconds = Math.max(0, Math.floor(diffMs / 1000));
          running.actualDurationSeconds = State.data.elapsedSeconds;
          UIDetail.updateStopwatch(running);
        }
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

      // 3. Header Add Agenda
      document.getElementById('btn-header-add')?.addEventListener('click', () => {
        UIModal.openAddAgenda();
      });

      // 4. Minimal Bottom HUD Actions
      document.getElementById('hud-btn-start')?.addEventListener('click', () => {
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
          this.renderAll();
        }
      });

      document.getElementById('hud-btn-stop')?.addEventListener('click', () => {
        const running = State.getRunningAgenda();
        if (running) {
          UIModal.showConfirmation(
            'Selesaikan Agenda?',
            `Apakah agenda "${running.title}" sudah selesai?`,
            () => {
              AgendaService.stopAgenda(running.id, true);
              UIModal.showToast(`Agenda "${running.title}" selesai! ✅`, 'success');
              
              // Select next waiting agenda
              const nextWaiting = State.getSortedAgendas().find(a => a.status === 'waiting');
              if (nextWaiting) {
                State.data.selectedAgendaId = nextWaiting.id;
              }
              this.renderAll();
            }
          );
        }
      });

      document.getElementById('hud-btn-plus5')?.addEventListener('click', () => {
        const running = State.getRunningAgenda();
        if (running) {
          AgendaService.adjustDuration(running.id, 5);
          UIModal.showToast(`Durasi "${running.title}" +5 menit! ⏱️`, 'info');
          this.renderAll();
        }
      });

      // 5. Slide-over Detail Drawer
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

      // 6. Slide-out Change Log
      document.getElementById('btn-close-changelog')?.addEventListener('click', () => UIModal.toggleChangeLog(false));
      document.getElementById('changelog-backdrop')?.addEventListener('click', () => UIModal.toggleChangeLog(false));

      // 7. Confirmation Modal
      document.getElementById('btn-close-confirm')?.addEventListener('click', () => UIModal.closeConfirmation());
      document.getElementById('btn-cancel-confirm')?.addEventListener('click', () => UIModal.closeConfirmation());
      document.getElementById('btn-ok-confirm')?.addEventListener('click', () => UIModal.handleConfirm());

      // 8. Add/Edit Agenda Modal
      document.getElementById('btn-close-agenda-modal')?.addEventListener('click', () => UIModal.closeAgendaModal());
      document.getElementById('btn-cancel-agenda-modal')?.addEventListener('click', () => UIModal.closeAgendaModal());
      document.getElementById('btn-save-agenda-modal')?.addEventListener('click', () => {
        const editId = document.getElementById('agenda-edit-id')?.value;
        const title = document.getElementById('agenda-input-title')?.value.trim();
        const pic = document.getElementById('agenda-input-pic')?.value.trim();
        const duration = parseInt(document.getElementById('agenda-input-duration')?.value, 10);
        const desc = document.getElementById('agenda-input-desc')?.value.trim();

        if (!title) {
          UIModal.showToast('Judul agenda wajib diisi!', 'warning');
          return;
        }

        if (editId) {
          AgendaService.updateAgenda(editId, { title, pic, plannedDuration: duration || 15, description: desc });
          UIModal.showToast(`Agenda "${title}" diperbarui! ✏️`, 'success');
        } else {
          const newAgenda = AgendaService.addAgenda({ title, pic, plannedDuration: duration || 15, description: desc });
          UIModal.showToast(`Agenda "${newAgenda.title}" ditambahkan! ➕`, 'success');
        }

        UIModal.closeAgendaModal();
        this.renderAll();
      });

      // 9. Import Modal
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

      // 10. Global Keyboard Shortcuts (Ctrl+Z / Ctrl+Y)
      window.addEventListener('keydown', (e) => {
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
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
