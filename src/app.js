/* Couche UI : dépend de window.TaskStore (chargé avant). */
(function () {
  'use strict';

  var store = window.TaskStore.createStore(window.localStorage);

  var form = document.querySelector('[data-testid="task-form"]');
  var input = document.querySelector('[data-testid="task-input"]');
  var errorEl = document.querySelector('[data-testid="error-message"]');
  var listEl = document.querySelector('[data-testid="task-list"]');
  var emptyEl = document.querySelector('[data-testid="empty-state"]');
  var countEl = document.querySelector('[data-testid="remaining-count"]');

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = !msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  function render() {
    var tasks = store.listTasks();
    listEl.textContent = '';
    tasks.forEach(function (task) {
      var li = document.createElement('li');
      li.className = 'task' + (task.done ? ' done' : '');
      li.setAttribute('data-testid', 'task-item');
      li.setAttribute('data-id', task.id);
      li.setAttribute('data-status', task.done ? 'done' : 'todo');

      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = task.done;
      cb.id = 'cb-' + task.id;
      cb.setAttribute('data-testid', 'task-checkbox');
      cb.setAttribute('aria-label', 'Terminer la tâche : ' + task.title);
      cb.addEventListener('change', function () {
        store.toggleTask(task.id);
        render();
        var again = listEl.querySelector('[data-id="' + task.id + '"] input[type="checkbox"]');
        if (again) again.focus(); // le rendu recrée le DOM : on rend le focus clavier à la case
      });

      var title = document.createElement('span');
      title.className = 'task-title';
      title.setAttribute('data-testid', 'task-title');
      title.textContent = task.title;

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'delete';
      del.textContent = 'Supprimer';
      del.setAttribute('data-testid', 'delete-button');
      del.setAttribute('aria-label', 'Supprimer la tâche : ' + task.title);
      del.addEventListener('click', function () {
        store.deleteTask(task.id);
        render();
        input.focus(); // le bouton cliqué n'existe plus : on garde le focus clavier dans la page
      });

      li.appendChild(cb);
      li.appendChild(title);
      li.appendChild(del);
      listEl.appendChild(li);
    });
    emptyEl.hidden = tasks.length > 0;
    listEl.hidden = tasks.length === 0;
    countEl.textContent = store.remainingLabel();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var res = store.addTask(input.value);
    if (!res.ok) {
      showError(res.error);
      input.focus();
      return;
    }
    showError('');
    input.value = '';
    render();
    input.focus();
  });

  input.addEventListener('input', function () { showError(''); });

  showError('');
  render();
})();
