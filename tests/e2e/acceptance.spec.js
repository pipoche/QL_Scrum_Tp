'use strict';
// Tests d'acceptation de bout en bout (Playwright + node:test).
// Lancer : NODE_PATH=$(npm root -g) node --test tests/e2e/
const { test, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const URL = pathToFileURL(path.resolve(__dirname, '../../index.html')).href;
const CHROME = '/usr/bin/google-chrome';
let browser, context, page, consoleErrors;

before(async () => {
  try { browser = await chromium.launch(); }
  catch (e) {
    browser = fs.existsSync(CHROME)
      ? await chromium.launch({ executablePath: CHROME })
      : await chromium.launch({ channel: 'chrome' });
  }
});
after(async () => { if (browser) await browser.close(); });

beforeEach(async () => {
  context = await browser.newContext(); // stockage isolé par scénario
  page = await context.newPage();
  consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});
afterEach(async () => {
  assert.deepEqual(consoleErrors, [], 'aucune erreur console');
  await context.close();
});

const tid = (id) => page.getByTestId(id);
async function add(title) {
  await tid('task-input').fill(title);
  await tid('add-button').click();
}
async function seed(titles, doneIdx = []) {
  await page.evaluate(([titles, doneIdx]) => {
    const tasks = titles.map((t, i) => ({ id: 'id' + i, title: t, done: doneIdx.includes(i), createdAt: i + 1 }));
    localStorage.setItem('todo.tasks', JSON.stringify(tasks));
  }, [titles, doneIdx]);
  await page.reload();
}
const titles = async () => tid('task-title').allTextContents();

// US-01
test('US-01 CA1 titre valide: la tâche apparaît et le champ est vidé', async () => {
  await add('Acheter du pain');
  assert.deepEqual(await titles(), ['Acheter du pain']);
  assert.equal(await tid('task-input').inputValue(), '');
});
test('US-01 CA2a champ vide: aucune tâche, message obligatoire', async () => {
  await add('');
  assert.equal(await tid('task-item').count(), 0);
  assert.equal(await tid('error-message').textContent(), 'Le titre est obligatoire');
  assert.ok(await tid('error-message').isVisible());
});
test('US-01 CA2b espaces seuls: aucune tâche, message obligatoire', async () => {
  await add('     ');
  assert.equal(await tid('task-item').count(), 0);
  assert.equal(await tid('error-message').textContent(), 'Le titre est obligatoire');
});
test('US-01 CA3 titre de 101 caractères: refusé avec message', async () => {
  await add('a'.repeat(101));
  assert.equal(await tid('task-item').count(), 0);
  assert.equal(await tid('error-message').textContent(), 'Le titre ne doit pas dépasser 100 caractères');
});
test('US-01 CA4 titre de 100 caractères: tâche créée', async () => {
  await add('a'.repeat(100));
  assert.equal(await tid('task-item').count(), 1);
  assert.equal((await titles())[0].length, 100);
  assert.ok(await tid('error-message').isHidden());
});
test('US-01 CA5 persistance: la tâche est présente après rechargement', async () => {
  await add('Acheter du pain');
  await page.reload();
  assert.deepEqual(await titles(), ['Acheter du pain']);
});

// US-02
test('US-02 CA1 3 tâches enregistrées: 3 titres dans l\'ordre de création', async () => {
  await seed(['Premier', 'Deuxième', 'Troisième']);
  assert.deepEqual(await titles(), ['Premier', 'Deuxième', 'Troisième']);
});
test('US-02 CA2 aucune tâche: message d\'état vide', async () => {
  assert.ok(await tid('empty-state').isVisible());
  assert.equal(await tid('empty-state').textContent(), 'Aucune tâche pour le moment');
  assert.equal(await tid('task-item').count(), 0);
});
test('US-02 CA3 3 tâches dont 1 terminée: "2 tâches restantes"', async () => {
  await seed(['a', 'b', 'c'], [1]);
  assert.equal(await tid('remaining-count').textContent(), '2 tâches restantes');
});
test('US-02 CA4 1 tâche non terminée: "1 tâche restante"', async () => {
  await seed(['a']);
  assert.equal(await tid('remaining-count').textContent(), '1 tâche restante');
});
test('US-02 CA5 rechargement: liste et compteur identiques', async () => {
  await seed(['a', 'b', 'c'], [0]);
  const before = [await titles(), await tid('remaining-count').textContent(), await tid('task-item').evaluateAll((e) => e.map((x) => x.dataset.status))];
  await page.reload();
  const after = [await titles(), await tid('remaining-count').textContent(), await tid('task-item').evaluateAll((e) => e.map((x) => x.dataset.status))];
  assert.deepEqual(after, before);
});

// US-03
test('US-03 CA1 cocher: titre barré et statut terminée', async () => {
  await add('a');
  await tid('task-checkbox').check();
  assert.equal(await tid('task-item').getAttribute('data-status'), 'done');
  assert.match(await tid('task-title').evaluate((e) => getComputedStyle(e).textDecorationLine), /line-through/);
});
test('US-03 CA2 décocher: redevient à faire et non barrée', async () => {
  await seed(['a'], [0]);
  await tid('task-checkbox').uncheck();
  assert.equal(await tid('task-item').getAttribute('data-status'), 'todo');
  assert.doesNotMatch(await tid('task-title').evaluate((e) => getComputedStyle(e).textDecorationLine), /line-through/);
});
test('US-03 CA3 compteur de "2 tâches restantes" à "1 tâche restante"', async () => {
  await seed(['a', 'b']);
  assert.equal(await tid('remaining-count').textContent(), '2 tâches restantes');
  await tid('task-checkbox').first().check();
  assert.equal(await tid('remaining-count').textContent(), '1 tâche restante');
});
test('US-03 CA4 tâche terminée toujours terminée après rechargement', async () => {
  await add('a');
  await tid('task-checkbox').check();
  await page.reload();
  assert.equal(await tid('task-item').getAttribute('data-status'), 'done');
  assert.ok(await tid('task-checkbox').isChecked());
});

// US-04
test('US-04 CA1 clic sur Supprimer: la tâche disparaît', async () => {
  await seed(['a', 'b']);
  await tid('delete-button').first().click();
  assert.deepEqual(await titles(), ['b']);
});
test('US-04 CA2 3 tâches, 1 supprimée: 2 restent et compteur à jour', async () => {
  await seed(['a', 'b', 'c']);
  await tid('delete-button').nth(1).click();
  assert.deepEqual(await titles(), ['a', 'c']);
  assert.equal(await tid('remaining-count').textContent(), '2 tâches restantes');
});
test('US-04 CA3 tâche supprimée absente après rechargement', async () => {
  await seed(['a', 'b']);
  await tid('delete-button').first().click();
  await page.reload();
  assert.deepEqual(await titles(), ['b']);
});
test('US-04 CA4 suppression de la seule tâche: état vide affiché', async () => {
  await add('a');
  await tid('delete-button').click();
  assert.equal(await tid('task-item').count(), 0);
  assert.ok(await tid('empty-state').isVisible());
  assert.equal(await tid('empty-state').textContent(), 'Aucune tâche pour le moment');
});

// Revue de code : sécurité et accessibilité clavier
test('Revue: un titre contenant du HTML est affiché comme texte (pas de XSS)', async () => {
  await add('<img src=x onerror="window.__xss=1"><b>gras</b>');
  assert.deepEqual(await titles(), ['<img src=x onerror="window.__xss=1"><b>gras</b>']);
  assert.equal(await page.locator('[data-testid="task-list"] img, [data-testid="task-list"] b').count(), 0);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
});
test('Revue: le focus clavier reste sur la case après avoir coché une tâche', async () => {
  await seed(['a', 'b']);
  await tid('task-checkbox').nth(1).focus();
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-testid')), 'task-checkbox');
  assert.equal(await page.evaluate(() => document.activeElement.closest('li').dataset.id), 'id1');
});
test('Revue: après suppression le focus revient au champ de saisie', async () => {
  await seed(['a', 'b']);
  await tid('delete-button').first().click();
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-testid')), 'task-input');
});
