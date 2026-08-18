/**
 * TIMEKEEPER - MODULE: UI RUNDOWN TABLE
 * Ultra-Clean, Minimalist 4-Column Table View with Friendly Empty State
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { State, Utils, TimeEngine, AgendaService, UIModal } = window.Timekeeper;

  window.Timekeeper.UITimeline = {
    render() {
      const tbody = document.getElementById('rundown-tbody');
      if (!tbody) return;
      tbody.innerHTML = '';

      const sorted = State.getSortedAgendas();
      const estMap = TimeEngine.getEstimatedStartTimesMap();

      if (sorted.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="4" style="text-align: center; padding: 60px 20px;">
              <div style="max-width: 400px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 12px;">
                <span style="font-size: 2.5rem; opacity: 0.7;">📋</span>
                <h3 style="font-size: 1.1rem; font-weight: 700; color: var(--text-primary);">Belum Ada Agenda Acara</h3>
                <p style="font-size: 0.85rem; color: var(--text-muted); line-height: 1.5; margin-bottom: 4px;">
                  Mulai dengan menambahkan agenda secara manual atau impor data langsung dari Excel/Google Sheets.
                </p>
                <div style="display: flex; gap: 8px;">
                  <button class="btn btn-primary" id="btn-empty-add">
                    + Tambah Agenda
                  </button>
                  <button class="btn" id="btn-empty-import">
                    📥 Import dari Excel
                  </button>
                </div>
              </div>
            </td>
          </tr>
        `;

        document.getElementById('btn-empty-add')?.addEventListener('click', () => UIModal.openAddAgenda());
        document.getElementById('btn-empty-import')?.addEventListener('click', () => UIModal.openImport());
        return;
      }

      sorted.forEach((agenda) => {
        const estStart = estMap.get(agenda.id) || agenda.plannedStartTime;
        const estEnd = new Date(estStart.getTime() + agenda.plannedDuration * 60000);
        const plannedEnd = new Date(agenda.plannedStartTime.getTime() + agenda.plannedDuration * 60000);
        const hasDelay = Math.abs(estStart.getTime() - agenda.plannedStartTime.getTime()) > 60000;

        const isSelected = State.data.selectedAgendaId === agenda.id;
        const isRunning = agenda.status === 'running';

        const tr = document.createElement('tr');
        tr.className = `table-row ${agenda.status} ${isSelected ? 'selected' : ''} ${isRunning ? 'running' : ''}`;
        tr.dataset.id = agenda.id;

        // Status text
        let statusLabel = 'Menunggu';
        let statusClass = 'waiting';
        if (agenda.status === 'running') {
          statusLabel = '🔴 LIVE';
          statusClass = 'running';
        } else if (agenda.status === 'done') {
          statusLabel = '✓ Selesai';
          statusClass = 'done';
        } else if (agenda.status === 'cancelled') {
          statusLabel = 'Dibatalkan';
          statusClass = 'cancelled';
        }

        tr.innerHTML = `
          <td class="col-time">
            <span>${Utils.formatTimeHHMM(agenda.plannedStartTime)} - ${Utils.formatTimeHHMM(plannedEnd)}</span>
            ${hasDelay ? `<span class="time-delayed-text">Est: ${Utils.formatTimeHHMM(estStart)} - ${Utils.formatTimeHHMM(estEnd)}</span>` : ''}
          </td>
          <td class="col-agenda">
            <span style="font-weight: 600;">${agenda.title}</span>
            ${agenda.reminders && agenda.reminders.length > 0 ? `<span style="font-size: 0.75rem; color: var(--color-primary); margin-left: 6px; font-weight: 500;">(${agenda.reminders.length} pengingat)</span>` : ''}
          </td>
          <td class="col-pic">${agenda.pic || '-'}</td>
          <td class="col-status">
            <span class="status-pill ${statusClass}">${statusLabel}</span>
          </td>
        `;

        // Click row -> Select and open slide-over drawer
        tr.addEventListener('click', () => {
          if (window.Timekeeper.App) {
            window.Timekeeper.App.selectAgenda(agenda.id, true);
          }
        });

        tbody.appendChild(tr);
      });
    },

    highlightSelectedBlock() {
      document.querySelectorAll('.rundown-table tr.table-row').forEach(tr => {
        if (tr.dataset.id === State.data.selectedAgendaId) {
          tr.classList.add('selected');
        } else {
          tr.classList.remove('selected');
        }
      });
    },

    scrollToAgenda(id) {
      const row = document.querySelector(`.rundown-table tr[data-id="${id}"]`);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    },

    updateNowIndicatorLine() {
      // Periodic UI updates
    }
  };
})(window);
