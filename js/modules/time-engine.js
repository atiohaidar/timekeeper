/**
 * TIMEKEEPER - MODULE: TIME ENGINE
 * Dynamic Cascading Schedule Engine & Timeline Scaling
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { State } = window.Timekeeper;

  window.Timekeeper.TimeEngine = {
    /**
     * Recalculates plannedStartTime sequentially based on durations of non-cancelled items
     */
    recalculateStartTimes() {
      const sorted = State.getSortedAgendas();
      if (!sorted[0]) return;

      let current = new Date(sorted[0].plannedStartTime);

      for (const agenda of sorted) {
        if (agenda.status === 'cancelled') continue;
        agenda.plannedStartTime = new Date(current);
        current = new Date(current.getTime() + agenda.plannedDuration * 60000);
      }
    },

    /**
     * Computes dynamic cascaded estimated start times based on actual progress & delays
     */
    getEstimatedStartTimesMap() {
      const map = new Map();
      const sorted = State.getSortedAgendas();
      let nextStart = null;

      for (let i = 0; i < sorted.length; i++) {
        const agenda = sorted[i];
        if (!agenda) continue;

        if (agenda.status === 'cancelled') {
          map.set(agenda.id, agenda.plannedStartTime);
          continue;
        }

        if (nextStart === null) {
          if (agenda.actualStartTime) {
            map.set(agenda.id, agenda.actualStartTime);
            if (agenda.actualEndTime) {
              nextStart = agenda.actualEndTime;
            } else {
              nextStart = new Date(agenda.actualStartTime.getTime() + agenda.plannedDuration * 60000);
            }
          } else {
            map.set(agenda.id, agenda.plannedStartTime);
            nextStart = new Date(agenda.plannedStartTime.getTime() + agenda.plannedDuration * 60000);
          }
        } else {
          if (agenda.actualStartTime) {
            map.set(agenda.id, agenda.actualStartTime);
            if (agenda.actualEndTime) {
              nextStart = agenda.actualEndTime;
            } else {
              nextStart = new Date(agenda.actualStartTime.getTime() + agenda.plannedDuration * 60000);
            }
          } else {
            map.set(agenda.id, new Date(nextStart));
            nextStart = new Date(nextStart.getTime() + agenda.plannedDuration * 60000);
          }
        }
      }

      return map;
    },

    /**
     * Calculates timeline boundaries (startHour, endHour, totalMinutes)
     */
    getTimelineBounds() {
      const sorted = State.getSortedAgendas();
      let startHour = 8;
      let endHour = 22;

      if (sorted.length > 0) {
        const minH = Math.min(...sorted.map(a => a.plannedStartTime.getHours()));
        startHour = Math.max(0, minH - 1);

        const maxEndH = Math.max(...sorted.map(a => {
          const end = new Date(a.plannedStartTime.getTime() + a.plannedDuration * 60000);
          return end.getHours() + (end.getMinutes() > 0 ? 1 : 0);
        }));
        endHour = Math.min(24, maxEndH + 1);
      }

      return {
        startHour,
        endHour,
        totalHours: endHour - startHour,
        totalMinutes: (endHour - startHour) * 60,
        pixelsPerMinute: 4
      };
    }
  };
})(window);
