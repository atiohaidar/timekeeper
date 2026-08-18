/**
 * TIMEKEEPER - MODULE: UI RUNDOWN TABLE
 * Ultra-Clean 4-Column Table View with Drag-and-Drop Reordering & Fixed Anchor Badges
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

      // Update Header Finish Time
      this.updateHeaderFinishTime();

      if (sorted.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" style="text-align: center; padding: 60px 20px;">
              <div style="max-width: 440px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 12px;">
                <span style="font-size: 2.5rem; opacity: 0.7;">📋</span>
                <h3 style="font-size: 1.15rem; font-weight: 700; color: var(--text-primary);">Belum Ada Agenda Acara</h3>
                <p style="font-size: 0.85rem; color: var(--text-muted); line-height: 1.5; margin-bottom: 6px;">
                  Mulai dengan memilih template acara siap pakai, tambah manual, atau import langsung dari Excel.
                </p>
                <div style="display: flex; gap: 8px; flex-wrap: wrap; justify-content: center;">
                  <button class="btn btn-primary" id="btn-empty-tpl">
                    🪄 Gunakan Template
                  </button>
                  <button class="btn" id="btn-empty-add">
                    + Tambah Manual
                  </button>
                  <button class="btn" id="btn-empty-import">
                    📥 Import Excel
                  </button>
                </div>
              </div>
            </td>
          </tr>
        `;

        document.getElementById('btn-empty-tpl')?.addEventListener('click', () => UIModal.openTemplatePicker());
        document.getElementById('btn-empty-add')?.addEventListener('click', () => UIModal.openAddAgenda());
        document.getElementById('btn-empty-import')?.addEventListener('click', () => UIModal.openImport());
        return;
      }

      sorted.forEach((agenda, idx) => {
        const estStart = estMap.get(agenda.id) || agenda.plannedStartTime;
        const estEnd = new Date(estStart.getTime() + agenda.plannedDuration * 60000);
        const plannedEnd = new Date(agenda.plannedStartTime.getTime() + agenda.plannedDuration * 60000);
        const hasDelay = Math.abs(estStart.getTime() - agenda.plannedStartTime.getTime()) > 60000;

        const isSelected = State.data.selectedAgendaId === agenda.id;
        const isRunning = agenda.status === 'running';

        const tr = document.createElement('tr');
        tr.className = `table-row ${agenda.status} ${isSelected ? 'selected' : ''} ${isRunning ? 'running' : ''}`;
        tr.dataset.id = agenda.id;
        tr.draggable = true;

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

        const anchorBadge = agenda.isFixedAnchor ? `<span class="badge-fixed-anchor" title="Waktu sesi ini terkunci mati (tidak digeser oleh sesi sebelumnya)">🔒 Terkunci</span>` : '';

        tr.innerHTML = `
          <td class="col-drag" title="Tarik baris untuk memindahkan urutan">⋮⋮</td>
          <td class="col-time">
            <span>${Utils.formatTimeHHMM(agenda.plannedStartTime)} - ${Utils.formatTimeHHMM(plannedEnd)}</span>
            ${hasDelay && !agenda.isFixedAnchor ? `<span class="time-delayed-text">Est: ${Utils.formatTimeHHMM(estStart)} - ${Utils.formatTimeHHMM(estEnd)}</span>` : ''}
          </td>
          <td class="col-agenda">
            <span style="font-weight: 600;">${agenda.title}</span>
            ${anchorBadge}
            ${agenda.reminders && agenda.reminders.length > 0 ? `<span style="font-size: 0.72rem; color: var(--color-primary); margin-left: 6px; font-weight: 500;">(${agenda.reminders.length} pengingat)</span>` : ''}
          </td>
          <td class="col-pic">${agenda.pic || '-'}</td>
          <td class="col-status">
            <span class="status-pill ${statusClass}">${statusLabel}</span>
          </td>
        `;

        // Click row -> Select and open slide-over drawer
        tr.addEventListener('click', (e) => {
          if (e.target.closest('.col-drag')) return;
          if (window.Timekeeper.App) {
            window.Timekeeper.App.selectAgenda(agenda.id, true);
          }
        });

        // Drag and drop reordering
        tr.addEventListener('dragstart', (e) => {
          State.data.draggedId = agenda.id;
          tr.classList.add('dragging');
          e.dataTransfer.setData('text/plain', agenda.id);
        });

        tr.addEventListener('dragend', () => {
          State.data.draggedId = null;
          tr.classList.remove('dragging');
          document.querySelectorAll('.rundown-table tr.table-row').forEach(el => el.classList.remove('drag-over'));
        });

        tr.addEventListener('dragover', (e) => {
          e.preventDefault();
          if (State.data.draggedId && State.data.draggedId !== agenda.id) {
            tr.classList.add('drag-over');
          }
        });

        tr.addEventListener('dragleave', () => {
          tr.classList.remove('drag-over');
        });

        tr.addEventListener('drop', (e) => {
          e.preventDefault();
          tr.classList.remove('drag-over');
          if (State.data.draggedId && State.data.draggedId !== agenda.id) {
            const fromIdx = sorted.findIndex(a => a.id === State.data.draggedId);
            const toIdx = sorted.findIndex(a => a.id === agenda.id);
            if (fromIdx !== -1 && toIdx !== -1) {
              AgendaService.reorderAgendas(fromIdx, toIdx);
              UIModal.showToast(`Urutan dipindahkan ke #${toIdx + 1} 🔄`, 'info');
              if (window.Timekeeper.App) window.Timekeeper.App.renderAll();
            }
          }
        });

        tbody.appendChild(tr);
      });
    },

    updateHeaderFinishTime() {
      const badge = document.getElementById('header-est-finish');
      const finishVal = document.getElementById('display-est-finish');
      const delayVal = document.getElementById('display-est-delay');

      if (!badge || !finishVal) return;

      const finishInfo = TimeEngine.getEstimatedFinishTime();
      if (finishInfo) {
        badge.style.display = 'inline-flex';
        finishVal.textContent = finishInfo.formatted;
        if (delayVal) {
          if (finishInfo.delayMins > 0) {
            delayVal.style.display = 'inline';
            delayVal.textContent = `(+${finishInfo.delayMins}m)`;
          } else {
            delayVal.style.display = 'none';
          }
        }
      } else {
        badge.style.display = 'none';
      }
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
    }
  };
})(window);
