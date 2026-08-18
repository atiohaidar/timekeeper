/**
 * TIMEKEEPER - MODULE: UTILS
 * Formatter helpers, ID generation, and date parsing
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};

  window.Timekeeper.Utils = {
    generateId() {
      return Math.random().toString(36).substring(2, 9);
    },

    formatTimeHHMM(date) {
      if (!date || !(date instanceof Date) || isNaN(date.getTime())) return '--:--';
      return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');
    },

    formatTimeHHMMSS(date) {
      if (!date || !(date instanceof Date) || isNaN(date.getTime())) return '--:--:--';
      return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).replace(/\./g, ':');
    },

    formatDateIndonesian(date) {
      if (!date || !(date instanceof Date) || isNaN(date.getTime())) return '';
      return date.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    },

    formatSecondsMMSS(totalSeconds) {
      const s = Math.max(0, Math.floor(totalSeconds));
      const mins = Math.floor(s / 60);
      const secs = s % 60;
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    },

    dateReviver(key, value) {
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
        return new Date(value);
      }
      return value;
    }
  };
})(window);
