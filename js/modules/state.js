/**
 * TIMEKEEPER - MODULE: STATE
 * Central Reactive Store, Empty Default State, Undo/Redo & LocalStorage Persistence
 */
(function (window) {
  'use strict';

  window.Timekeeper = window.Timekeeper || {};
  const { Utils } = window.Timekeeper;

  const STORAGE_KEY = 'timekeeper_clean_v2';
  const MAX_UNDO = 50;

  const rawState = {
    eventName: 'Rundown Acara',
    agendas: [],
    selectedAgendaId: null,
    changeLog: [],
    isEditMode: false,

    // Time & Simulation
    currentTime: new Date(),
    isSimulated: false,
    isPaused: false,
    elapsedSeconds: 0,

    // Undo / Redo
    undoStack: [],
    redoStack: [],
    isUndoing: false,

    // Drag and Drop
    draggedId: null,
    dragOverId: null
  };

  window.Timekeeper.State = {
    data: rawState,

    getSortedAgendas() {
      return [...rawState.agendas].sort((a, b) => a.order - b.order);
    },

    getSelectedAgenda() {
      if (!rawState.selectedAgendaId) return null;
      return rawState.agendas.find(a => a.id === rawState.selectedAgendaId) || null;
    },

    getRunningAgenda() {
      return rawState.agendas.find(a => a.status === 'running') || null;
    },

    snapshot() {
      if (rawState.isUndoing) return;
      rawState.undoStack.push(JSON.stringify(rawState.agendas));
      if (rawState.undoStack.length > MAX_UNDO) rawState.undoStack.shift();
      rawState.redoStack = [];
      this.saveToStorage();
    },

    undo(callback) {
      const last = rawState.undoStack.pop();
      if (!last) return false;

      rawState.isUndoing = true;
      rawState.redoStack.push(JSON.stringify(rawState.agendas));

      try {
        rawState.agendas = JSON.parse(last, Utils.dateReviver);
        if (typeof callback === 'function') callback();
      } finally {
        rawState.isUndoing = false;
        this.saveToStorage();
      }
      return true;
    },

    redo(callback) {
      const next = rawState.redoStack.pop();
      if (!next) return false;

      rawState.isUndoing = true;
      rawState.undoStack.push(JSON.stringify(rawState.agendas));

      try {
        rawState.agendas = JSON.parse(next, Utils.dateReviver);
        if (typeof callback === 'function') callback();
      } finally {
        rawState.isUndoing = false;
        this.saveToStorage();
      }
      return true;
    },

    saveToStorage() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          eventName: rawState.eventName,
          agendas: rawState.agendas,
          changeLog: rawState.changeLog
        }));
      } catch (e) {
        console.error('Storage save error', e);
      }
    },

    loadFromStorage() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw, Utils.dateReviver);
          if (parsed.eventName) rawState.eventName = parsed.eventName;
          if (Array.isArray(parsed.agendas)) {
            rawState.agendas = parsed.agendas;
          }
          if (Array.isArray(parsed.changeLog)) rawState.changeLog = parsed.changeLog;
        } else {
          rawState.agendas = [];
        }
      } catch (e) {
        console.error('Storage load error', e);
        rawState.agendas = [];
      }

      if (rawState.agendas.length > 0) {
        rawState.selectedAgendaId = rawState.agendas[0].id;
      } else {
        rawState.selectedAgendaId = null;
      }
    },

    resetToDefault() {
      localStorage.removeItem(STORAGE_KEY);
      rawState.eventName = 'Rundown Acara';
      rawState.agendas = [];
      rawState.selectedAgendaId = null;
      rawState.changeLog = [];
      rawState.undoStack = [];
      rawState.redoStack = [];
      rawState.elapsedSeconds = 0;
      this.saveToStorage();
    },

    addChangeLog(type, description, agenda) {
      const entry = {
        id: Utils.generateId(),
        timestamp: new Date(),
        type,
        description,
        agendaId: agenda ? agenda.id : 'system',
        agendaTitle: agenda ? agenda.title : 'Timekeeper System'
      };
      rawState.changeLog.unshift(entry);
      if (rawState.changeLog.length > 100) rawState.changeLog.pop();
      this.saveToStorage();
    }
  };
})(window);
