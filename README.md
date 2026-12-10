# Ma liste de tâches — Incrément du Sprint 1

Application web monopage en JavaScript, HTML et CSS vanilla. Aucune dépendance, aucun build.

## Ouvrir l'application
Ouvrir `index.html` directement dans un navigateur (`file://`). Les scripts sont des `<script>` classiques (pas de modules ES). Les données sont gardées dans `localStorage` (clé `todo.tasks`).

## Structure
- `index.html` : page, formulaire, liste, compteur.
- `styles.css` : styles (focus visible, contrastes, tâche terminée barrée).
- `src/taskStore.js` : logique métier pure, sans DOM, testable sous Node.
- `src/app.js` : couche UI (DOM), utilise `window.TaskStore`.

## API de `src/taskStore.js`
Export : `module.exports` (Node) ou `window.TaskStore` (navigateur).

- `createStore(storage)` : `storage` expose `getItem(key)` / `setItem(key, value)`. Charge les tâches depuis `storage` (JSON invalide → liste vide). Renvoie :
  - `addTask(title)` → `{ ok: true, task }` ou `{ ok: false, error }`. Le titre est `trim`é ; vide → `"Le titre est obligatoire"` ; plus de 100 caractères (après trim) → `"Le titre ne doit pas dépasser 100 caractères"` ; 100 exactement accepté.
  - `listTasks()` → copies des tâches, ordre de création.
  - `toggleTask(id)` → tâche mise à jour, ou `null` si l'id est inconnu.
  - `deleteTask(id)` → `true` si supprimée, `false` sinon.
  - `remainingCount()` → nombre de tâches non terminées.
  - `remainingLabel()` → `"1 tâche restante"` si 1, sinon `"N tâches restantes"` (y compris `"0 tâches restantes"`).
- `validateTitle(title)` → `{ ok: true, title }` (titre nettoyé) ou `{ ok: false, error }`.
- Constantes : `STORAGE_KEY` (`"todo.tasks"`), `MAX_TITLE_LENGTH` (100), `ERROR_EMPTY`, `ERROR_TOO_LONG`, `EMPTY_MESSAGE` (`"Aucune tâche pour le moment"`).

Format d'une tâche : `{ id: string unique, title: string, done: boolean (false par défaut), createdAt: number }`. Stockage : tableau JSON de ces objets sous `todo.tasks`.

## data-testid
`task-form`, `task-input`, `add-button`, `error-message`, `task-list`, `task-item` (attributs `data-id`, `data-status="todo|done"`, classe `done`), `task-checkbox`, `task-title`, `delete-button`, `remaining-count`, `empty-state`.

La suppression est immédiate (aucune confirmation, conformément aux critères du Sprint 1). Entrée dans le champ ajoute la tâche (soumission du formulaire).

## Stories → code
- US-01 : `addTask`/`validateTitle` (`taskStore.js`), formulaire et message d'erreur dans `app.js` (submit) ; persistance via `save()`.
- US-02 : `listTasks`, `remainingLabel`, `render()` dans `app.js`, `empty-state` ; relecture au chargement dans `createStore`.
- US-03 : `toggleTask`, case à cocher, style `.task.done .task-title` (barré).
- US-04 : `deleteTask`, bouton « Supprimer ».

## Tests
Aucune dépendance à installer pour les tests unitaires (Node 22 ou plus). Les tests e2e utilisent le paquet global `playwright` et un Chrome installé.

- Tests unitaires (logique métier, `node:test`) : `npm run test:unit`
- Tests d'acceptation de bout en bout (Playwright, `file://`) : `npm run test:e2e`. Le script positionne `NODE_PATH=$(npm root -g)` pour trouver `playwright` ; en lancement manuel : `NODE_PATH=$(npm root -g) node --test 'tests/e2e/**/*.spec.js'`.
- Navigateur : Chromium de Playwright s'il est installé ; sinon repli sur `/usr/bin/google-chrome`, puis sur le canal `chrome` de Playwright (voir `before()` dans `tests/e2e/acceptance.spec.js`).
- Les deux suites : `npm run test:unit && npm run test:e2e`.

Résultats au dernier passage : 36 tests unitaires et 22 tests e2e, tous verts (58 au total). Les e2e couvrent les 18 critères d'acceptation d'US-01 à US-04 (un test par critère, ID dans le nom) plus 3 tests issus de la revue de code (HTML dans un titre, focus clavier).

### Couverture
`node --test --experimental-test-coverage 'tests/unit/**/*.test.js'` : `src/taskStore.js` à 99,00 % des lignes, 97,87 % des branches, 100 % des fonctions (seule ligne non couverte : l'export navigateur `window.TaskStore`, exercé par les e2e). `src/app.js` (DOM) n'est pas mesuré par Node ; il est couvert fonctionnellement par les tests e2e.

## Format localStorage
Clé `todo.tasks` : tableau JSON de `{ id, title, done, createdAt }` (inchangé depuis le Sprint 1).
