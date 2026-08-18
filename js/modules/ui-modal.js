/**
 * TIMEKEEPER - MODULE: UI MODALS, DRAWERS & STAGE OVERLAY
 * Dialog Controllers, Toast Popups, Template Picker & Dual-Screen Stage Mode
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { State, Utils, Spreadsheet } = window.Timekeeper;

  let pendingConfirmCallback = null;

  window.Timekeeper.UIModal = {
    // ------------------------------------------------------------------------
    // Toast Notification System
    // ------------------------------------------------------------------------
    showToast(message, type = 'info') {
      const container = document.getElementById('toast-container');
      if (!container) return;

      const toast = document.createElement('div');
      toast.className = `toast-item ${type}`;

      let icon = 'ℹ️';
      if (type === 'success') icon = '✅';
      else if (type === 'warning') icon = '⚠️';
      else if (type === 'danger') icon = '❌';

      toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
      container.appendChild(toast);

      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 300);
      }, 3000);
    },

    // ------------------------------------------------------------------------
    // Confirmation Dialog
    // ------------------------------------------------------------------------
    showConfirmation(title, message, onConfirm) {
      const titleEl = document.getElementById('confirm-title');
      const msgEl = document.getElementById('confirm-message');
      const modal = document.getElementById('modal-confirm');

      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.textContent = message;
      pendingConfirmCallback = onConfirm;
      if (modal) modal.classList.add('active');
    },

    closeConfirmation() {
      const modal = document.getElementById('modal-confirm');
      if (modal) modal.classList.remove('active');
      pendingConfirmCallback = null;
    },

    handleConfirm() {
      if (typeof pendingConfirmCallback === 'function') {
        pendingConfirmCallback();
      }
      this.closeConfirmation();
    },

    // ------------------------------------------------------------------------
    // Stage / Teleprompter Fullscreen & Dual Screen Pop-out Window
    // ------------------------------------------------------------------------
    openStageMode() {
      const overlay = document.getElementById('stage-overlay');
      if (overlay) {
        overlay.classList.add('active');
        if (window.Timekeeper.UIDetail) window.Timekeeper.UIDetail.render();
      }
    },

    closeStageMode() {
      const overlay = document.getElementById('stage-overlay');
      if (overlay) overlay.classList.remove('active');
    },

    toggleStageMode() {
      const overlay = document.getElementById('stage-overlay');
      if (overlay && overlay.classList.contains('active')) {
        this.closeStageMode();
      } else {
        this.openStageMode();
      }
    },

    openStagePopout() {
      const w = 1200;
      const h = 800;
      const left = (screen.width / 2) - (w / 2);
      const top = (screen.height / 2) - (h / 2);
      window.open('stage.html', 'TimekeeperStage', `width=${w},height=${h},top=${top},left=${left},toolbar=no,location=no,status=no,menubar=no,scrollbars=no,resizable=yes`);
      this.showToast('Jendela Stage Mode dibuka! Geser ke monitor panggung (HDMI) 🪟', 'success');
    },

    // ------------------------------------------------------------------------
    // Preset Template Picker Modal
    // ------------------------------------------------------------------------
    openTemplatePicker() {
      const modal = document.getElementById('modal-template');
      if (modal) modal.classList.add('active');
    },

    closeTemplatePicker() {
      const modal = document.getElementById('modal-template');
      if (modal) modal.classList.remove('active');
    },

    // ------------------------------------------------------------------------
    // Add / Edit Agenda Modal
    // ------------------------------------------------------------------------
    openAddAgenda() {
      const modal = document.getElementById('modal-agenda');
      const titleEl = document.getElementById('modal-agenda-title');
      const idInput = document.getElementById('agenda-edit-id');
      const titleInput = document.getElementById('agenda-input-title');
      const picInput = document.getElementById('agenda-input-pic');
      const durInput = document.getElementById('agenda-input-duration');
      const fixedInput = document.getElementById('agenda-input-fixed');
      const descInput = document.getElementById('agenda-input-desc');

      if (titleEl) titleEl.textContent = 'Tambah Agenda Baru';
      if (idInput) idInput.value = '';
      if (titleInput) titleInput.value = '';
      if (picInput) picInput.value = '';
      if (durInput) durInput.value = '15';
      if (fixedInput) fixedInput.checked = false;
      if (descInput) descInput.value = '';

      if (modal) modal.classList.add('active');
      if (titleInput) setTimeout(() => titleInput.focus(), 50);
    },

    openEditAgenda(id) {
      const agenda = State.data.agendas.find(a => a.id === id);
      if (!agenda) return;

      const modal = document.getElementById('modal-agenda');
      const titleEl = document.getElementById('modal-agenda-title');
      const idInput = document.getElementById('agenda-edit-id');
      const titleInput = document.getElementById('agenda-input-title');
      const picInput = document.getElementById('agenda-input-pic');
      const durInput = document.getElementById('agenda-input-duration');
      const fixedInput = document.getElementById('agenda-input-fixed');
      const descInput = document.getElementById('agenda-input-desc');

      if (titleEl) titleEl.textContent = 'Edit Agenda';
      if (idInput) idInput.value = agenda.id;
      if (titleInput) titleInput.value = agenda.title;
      if (picInput) picInput.value = agenda.pic || '';
      if (durInput) durInput.value = agenda.plannedDuration;
      if (fixedInput) fixedInput.checked = Boolean(agenda.isFixedAnchor);
      if (descInput) descInput.value = agenda.description || '';

      if (modal) modal.classList.add('active');
      if (titleInput) setTimeout(() => titleInput.focus(), 50);
    },

    closeAgendaModal() {
      const modal = document.getElementById('modal-agenda');
      if (modal) modal.classList.remove('active');
    },

    // ------------------------------------------------------------------------
    // Import Spreadsheet Modal
    // ------------------------------------------------------------------------
    openImport() {
      const modal = document.getElementById('modal-import');
      const rawText = document.getElementById('import-raw-textarea');
      if (rawText) rawText.value = '';
      if (modal) modal.classList.add('active');
    },

    closeImport() {
      const modal = document.getElementById('modal-import');
      if (modal) modal.classList.remove('active');
    },

    // ------------------------------------------------------------------------
    // Slide-out Change Log Drawer
    // ------------------------------------------------------------------------
    toggleChangeLog(open) {
      const drawer = document.getElementById('changelog-drawer');
      const backdrop = document.getElementById('changelog-backdrop');
      if (open) {
        if (drawer) drawer.classList.add('open');
        if (backdrop) backdrop.classList.add('active');
        this.renderChangeLog();
      } else {
        if (drawer) drawer.classList.remove('open');
        if (backdrop) backdrop.classList.remove('active');
      }
    },

    renderChangeLog() {
      const body = document.getElementById('changelog-body');
      if (!body) return;
      body.innerHTML = '';

      if (State.data.changeLog.length === 0) {
        body.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 30px; font-size: 0.85rem; font-style: italic;">Belum ada riwayat aktivitas 📝</p>';
        return;
      }

      const icons = {
        start: '▶️',
        done: '✅',
        adjust: '⏱️',
        cancel: '❌',
        swap: '🔄',
        import: '📥'
      };

      State.data.changeLog.forEach(entry => {
        const row = document.createElement('div');
        row.style.cssText = 'display: flex; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--border-subtle); font-size: 0.82rem;';
        row.innerHTML = `
          <span>${icons[entry.type] || '📝'}</span>
          <div style="flex: 1; min-width: 0;">
            <div style="font-weight: 600; color: var(--text-primary);">${entry.description}</div>
            <div style="color: var(--text-secondary); font-size: 0.75rem;">${entry.agendaTitle}</div>
            <div style="color: var(--text-muted); font-size: 0.7rem; font-family: var(--font-mono);">${Utils.formatTimeHHMMSS(new Date(entry.timestamp))}</div>
          </div>
        `;
        body.appendChild(row);
      });
    }
  };
})(window);
