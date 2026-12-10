/* Logique métier pure (sans DOM). Persistance via un objet storage injecté (getItem/setItem). */
(function () {
  'use strict';

  var STORAGE_KEY = 'todo.tasks';
  var MAX_LENGTH = 100;
  var ERR_EMPTY = 'Le titre est obligatoire';
  var ERR_TOO_LONG = 'Le titre ne doit pas dépasser 100 caractères';

  function validateTitle(title) {
    var t = typeof title === 'string' ? title.trim() : '';
    if (t.length === 0) return { ok: false, error: ERR_EMPTY };
    if (t.length > MAX_LENGTH) return { ok: false, error: ERR_TOO_LONG };
    return { ok: true, title: t };
  }

  function createStore(storage) {
    var tasks = load();

    function load() {
      try {
        var raw = storage && storage.getItem(STORAGE_KEY);
        var data = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(data)) return [];
        return data.filter(function (t) {
          return t && typeof t.id === 'string' && typeof t.title === 'string';
        }).map(function (t) {
          return { id: t.id, title: t.title, done: t.done === true, createdAt: t.createdAt || 0 };
        });
      } catch (e) {
        return [];
      }
    }

    function save() {
      if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    }

    function newId() {
      var id;
      do {
        id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      } while (tasks.some(function (t) { return t.id === id; }));
      return id;
    }

    function copy(t) { return { id: t.id, title: t.title, done: t.done, createdAt: t.createdAt }; }

    function find(id) {
      for (var i = 0; i < tasks.length; i++) if (tasks[i].id === id) return tasks[i];
      return null;
    }

    return {
      addTask: function (title) {
        var v = validateTitle(title);
        if (!v.ok) return { ok: false, error: v.error };
        var task = { id: newId(), title: v.title, done: false, createdAt: Date.now() };
        tasks.push(task);
        save();
        return { ok: true, task: copy(task) };
      },
      listTasks: function () { return tasks.map(copy); },
      toggleTask: function (id) {
        var t = find(id);
        if (!t) return null;
        t.done = !t.done;
        save();
        return copy(t);
      },
      deleteTask: function (id) {
        var n = tasks.length;
        tasks = tasks.filter(function (t) { return t.id !== id; });
        if (tasks.length === n) return false;
        save();
        return true;
      },
      remainingCount: function () {
        return tasks.filter(function (t) { return !t.done; }).length;
      },
      remainingLabel: function () {
        var n = this.remainingCount();
        return n === 1 ? '1 tâche restante' : n + ' tâches restantes';
      }
    };
  }

  var api = {
    createStore: createStore,
    validateTitle: validateTitle,
    STORAGE_KEY: STORAGE_KEY,
    MAX_TITLE_LENGTH: MAX_LENGTH,
    ERROR_EMPTY: ERR_EMPTY,
    ERROR_TOO_LONG: ERR_TOO_LONG,
    EMPTY_MESSAGE: 'Aucune tâche pour le moment'
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.TaskStore = api;
})();
