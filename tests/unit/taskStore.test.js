'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/taskStore.js');

function memStorage(initial) {
  const data = new Map();
  if (initial !== undefined) data.set(S.STORAGE_KEY, initial);
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    raw: () => data.get(S.STORAGE_KEY),
  };
}

describe('validateTitle (partitions et valeurs limites)', () => {
  test('titre vide refusé', () => {
    assert.deepEqual(S.validateTitle(''), { ok: false, error: 'Le titre est obligatoire' });
  });
  test('espaces seuls refusés', () => {
    assert.equal(S.validateTitle('     ').error, S.ERROR_EMPTY);
    assert.equal(S.validateTitle('\t \n').error, S.ERROR_EMPTY);
  });
  test('valeur non chaîne refusée comme vide', () => {
    assert.equal(S.validateTitle(undefined).error, S.ERROR_EMPTY);
    assert.equal(S.validateTitle(null).error, S.ERROR_EMPTY);
  });
  test('trim appliqué', () => {
    assert.deepEqual(S.validateTitle('  Acheter du pain  '), { ok: true, title: 'Acheter du pain' });
  });
  test('1 caractère accepté (limite basse)', () => {
    assert.equal(S.validateTitle('a').ok, true);
  });
  test('99 caractères acceptés', () => {
    assert.equal(S.validateTitle('a'.repeat(99)).ok, true);
  });
  test('100 caractères acceptés (limite haute)', () => {
    assert.equal(S.validateTitle('a'.repeat(100)).ok, true);
  });
  test('101 caractères refusés', () => {
    assert.deepEqual(S.validateTitle('a'.repeat(101)), { ok: false, error: 'Le titre ne doit pas dépasser 100 caractères' });
  });
  test('100 caractères entourés d\'espaces acceptés (longueur après trim)', () => {
    assert.equal(S.validateTitle('  ' + 'a'.repeat(100) + '  ').ok, true);
  });
  test('101 caractères entourés d\'espaces refusés', () => {
    assert.equal(S.validateTitle(' ' + 'a'.repeat(101) + ' ').error, S.ERROR_TOO_LONG);
  });
});

describe('addTask', () => {
  test('ajout valide: tâche à faire, id, titre, createdAt', () => {
    const s = S.createStore(memStorage());
    const r = s.addTask('Acheter du pain');
    assert.equal(r.ok, true);
    assert.equal(r.task.title, 'Acheter du pain');
    assert.equal(r.task.done, false);
    assert.equal(typeof r.task.id, 'string');
    assert.equal(typeof r.task.createdAt, 'number');
    assert.equal(s.listTasks().length, 1);
  });
  test('titre trimé à l\'ajout', () => {
    const s = S.createStore(memStorage());
    assert.equal(s.addTask('  x  ').task.title, 'x');
  });
  test('titre invalide: aucune tâche créée, erreur renvoyée, rien persisté', () => {
    const st = memStorage();
    const s = S.createStore(st);
    assert.deepEqual(s.addTask('  '), { ok: false, error: S.ERROR_EMPTY });
    assert.equal(s.addTask('a'.repeat(101)).error, S.ERROR_TOO_LONG);
    assert.equal(s.listTasks().length, 0);
    assert.equal(st.raw(), undefined);
  });
  test('100 caractères créent la tâche, 101 non', () => {
    const s = S.createStore(memStorage());
    assert.equal(s.addTask('b'.repeat(100)).ok, true);
    assert.equal(s.addTask('b'.repeat(101)).ok, false);
    assert.equal(s.listTasks().length, 1);
  });
  test('identifiants uniques', () => {
    const s = S.createStore(memStorage());
    const ids = new Set();
    for (let i = 0; i < 200; i++) ids.add(s.addTask('t' + i).task.id);
    assert.equal(ids.size, 200);
  });
  test('ordre de création conservé', () => {
    const s = S.createStore(memStorage());
    ['un', 'deux', 'trois'].forEach((t) => s.addTask(t));
    assert.deepEqual(s.listTasks().map((t) => t.title), ['un', 'deux', 'trois']);
  });
  test('listTasks renvoie des copies', () => {
    const s = S.createStore(memStorage());
    s.addTask('a');
    s.listTasks()[0].title = 'modifié';
    s.listTasks()[0].done = true;
    assert.equal(s.listTasks()[0].title, 'a');
    assert.equal(s.listTasks()[0].done, false);
  });
});

describe('toggleTask', () => {
  test('aller-retour todo -> done -> todo', () => {
    const s = S.createStore(memStorage());
    const id = s.addTask('a').task.id;
    assert.equal(s.toggleTask(id).done, true);
    assert.equal(s.listTasks()[0].done, true);
    assert.equal(s.toggleTask(id).done, false);
    assert.equal(s.listTasks()[0].done, false);
  });
  test('id inconnu renvoie null et ne change rien', () => {
    const s = S.createStore(memStorage());
    s.addTask('a');
    assert.equal(s.toggleTask('inconnu'), null);
    assert.equal(s.remainingCount(), 1);
  });
  test('seule la tâche ciblée change', () => {
    const s = S.createStore(memStorage());
    const a = s.addTask('a').task.id;
    s.addTask('b');
    s.toggleTask(a);
    assert.deepEqual(s.listTasks().map((t) => t.done), [true, false]);
  });
});

describe('deleteTask', () => {
  test('suppression d\'une tâche existante', () => {
    const s = S.createStore(memStorage());
    const a = s.addTask('a').task.id;
    s.addTask('b');
    assert.equal(s.deleteTask(a), true);
    assert.deepEqual(s.listTasks().map((t) => t.title), ['b']);
  });
  test('id inconnu renvoie false', () => {
    const s = S.createStore(memStorage());
    s.addTask('a');
    assert.equal(s.deleteTask('inconnu'), false);
    assert.equal(s.listTasks().length, 1);
  });
  test('suppression du dernier élément: liste vide', () => {
    const s = S.createStore(memStorage());
    const a = s.addTask('a').task.id;
    s.deleteTask(a);
    assert.equal(s.listTasks().length, 0);
    assert.equal(s.remainingCount(), 0);
  });
  test('suppression d\'une tâche terminée ne change pas le compteur', () => {
    const s = S.createStore(memStorage());
    const a = s.addTask('a').task.id;
    s.addTask('b');
    s.toggleTask(a);
    s.deleteTask(a);
    assert.equal(s.remainingCount(), 1);
  });
});

describe('compteur et libellé', () => {
  test('0 tâche: "0 tâches restantes"', () => {
    assert.equal(S.createStore(memStorage()).remainingLabel(), '0 tâches restantes');
  });
  test('1 tâche: singulier', () => {
    const s = S.createStore(memStorage());
    s.addTask('a');
    assert.equal(s.remainingCount(), 1);
    assert.equal(s.remainingLabel(), '1 tâche restante');
  });
  test('2 tâches: pluriel', () => {
    const s = S.createStore(memStorage());
    s.addTask('a'); s.addTask('b');
    assert.equal(s.remainingLabel(), '2 tâches restantes');
  });
  test('3 tâches dont 1 terminée: "2 tâches restantes"', () => {
    const s = S.createStore(memStorage());
    const a = s.addTask('a').task.id;
    s.addTask('b'); s.addTask('c');
    s.toggleTask(a);
    assert.equal(s.remainingLabel(), '2 tâches restantes');
  });
  test('toutes terminées: "0 tâches restantes"', () => {
    const s = S.createStore(memStorage());
    s.toggleTask(s.addTask('a').task.id);
    assert.equal(s.remainingLabel(), '0 tâches restantes');
  });
});

describe('persistance', () => {
  test('un nouveau store sur le même storage retrouve les tâches et leur statut', () => {
    const st = memStorage();
    const s1 = S.createStore(st);
    const a = s1.addTask('a').task.id;
    s1.addTask('b');
    s1.toggleTask(a);
    const s2 = S.createStore(st);
    assert.deepEqual(s2.listTasks(), s1.listTasks());
    assert.equal(s2.remainingLabel(), '1 tâche restante');
  });
  test('suppression persistée', () => {
    const st = memStorage();
    const s1 = S.createStore(st);
    const a = s1.addTask('a').task.id;
    s1.deleteTask(a);
    assert.equal(S.createStore(st).listTasks().length, 0);
  });
  test('stockage sous la clé todo.tasks au format tableau JSON', () => {
    const st = memStorage();
    S.createStore(st).addTask('a');
    const parsed = JSON.parse(st.raw());
    assert.ok(Array.isArray(parsed));
    assert.deepEqual(Object.keys(parsed[0]).sort(), ['createdAt', 'done', 'id', 'title']);
  });
  test('JSON corrompu: liste vide, pas d\'exception, store utilisable', () => {
    const st = memStorage('{pas du json');
    const s = S.createStore(st);
    assert.deepEqual(s.listTasks(), []);
    assert.equal(s.addTask('a').ok, true);
    assert.equal(S.createStore(st).listTasks().length, 1);
  });
  test('JSON valide mais pas un tableau: liste vide', () => {
    assert.deepEqual(S.createStore(memStorage('{"a":1}')).listTasks(), []);
  });
  test('entrées invalides ignorées, done non booléen = false', () => {
    const raw = JSON.stringify([null, { id: 1, title: 'x' }, { id: 'ok', title: 'bon', done: 'oui' }]);
    const l = S.createStore(memStorage(raw)).listTasks();
    assert.equal(l.length, 1);
    assert.equal(l[0].done, false);
  });
  test('storage absent: fonctionne en mémoire', () => {
    const s = S.createStore(null);
    assert.equal(s.addTask('a').ok, true);
    assert.equal(s.listTasks().length, 1);
  });
});
