/**
 * TIMEKEEPER - MODULE: TIME ENGINE
 * Dynamic Cascading Engine with Fixed Anchor Protection & Schedule Shift Compensator
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { State, Utils } = window.Timekeeper;

  window.Timekeeper.TimeEngine = {
    getEstimatedStartTimesMap() {
      const sorted = State.getSortedAgendas();
      const map = new Map();
      let accumulatedDelayMs = 0;

      sorted.forEach((agenda) => {
        let adjustedStart = new Date(agenda.plannedStartTime.getTime() + accumulatedDelayMs);

        // Fixed Anchor Protection (e.g. Sholat Dzuhur / Ishoma at 11:45)
        if (agenda.isFixedAnchor) {
          // If accumulated delay tries to push the anchor forward, keep anchor or absorb delay
          const anchorPlannedMs = agenda.plannedStartTime.getTime();
          if (adjustedStart.getTime() > anchorPlannedMs) {
            // Anchor is encroached: reset accumulated delay for items following this anchor
            accumulatedDelayMs = 0;
            adjustedStart = new Date(anchorPlannedMs);
          }
        }

        map.set(agenda.id, adjustedStart);

        if (agenda.status === 'done' && agenda.actualStartTime && agenda.actualEndTime) {
          const plannedDurationMs = agenda.plannedDuration * 60000;
          const actualDurationMs = agenda.actualEndTime.getTime() - agenda.actualStartTime.getTime();
          accumulatedDelayMs += (actualDurationMs - plannedDurationMs);
        } else if (agenda.status === 'running' && agenda.actualStartTime) {
          const plannedDurationMs = agenda.plannedDuration * 60000;
          const currentElapsedMs = State.data.currentTime.getTime() - agenda.actualStartTime.getTime();
          if (currentElapsedMs > plannedDurationMs) {
            accumulatedDelayMs += (currentElapsedMs - plannedDurationMs);
          }
        }
      });

      return map;
    },

    getEstimatedFinishTime() {
      const sorted = State.getSortedAgendas();
      if (sorted.length === 0) return null;

      const estMap = this.getEstimatedStartTimesMap();
      const lastAgenda = sorted[sorted.length - 1];
      const lastEstStart = estMap.get(lastAgenda.id) || lastAgenda.plannedStartTime;
      const lastEstEnd = new Date(lastEstStart.getTime() + lastAgenda.plannedDuration * 60000);

      const lastPlannedEnd = new Date(lastAgenda.plannedStartTime.getTime() + lastAgenda.plannedDuration * 60000);
      const delayMins = Math.round((lastEstEnd.getTime() - lastPlannedEnd.getTime()) / 60000);

      return {
        formatted: Utils.formatTimeHHMM(lastEstEnd),
        delayMins: delayMins
      };
    },

    recalculateStartTimes(customBaseStartTimeStr) {
      const sorted = State.getSortedAgendas();
      if (sorted.length === 0) return;

      if (customBaseStartTimeStr) {
        State.data.baseStartTime = customBaseStartTimeStr;
      }

      const [h, m] = (State.data.baseStartTime || '08:00').split(':').map(Number);
      const baseStart = new Date();
      baseStart.setHours(h || 8, m || 0, 0, 0);

      let cumMinutes = 0;
      sorted.forEach((agenda, idx) => {
        agenda.plannedStartTime = new Date(baseStart.getTime() + cumMinutes * 60000);
        agenda.order = idx;
        cumMinutes += agenda.plannedDuration;
      });

      State.saveToStorage();
    }
  };
})(window);
