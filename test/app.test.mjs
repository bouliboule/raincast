import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { setLang, t } from '../i18n.js';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
// setLang also translates the page: give it an empty one.
globalThis.document = { documentElement: {}, querySelectorAll: () => [] };

test('every text the page asks for exists in both languages', () => {
  const asked = new Set();
  for (const [, k] of read('index.html').matchAll(/data-i18n(?:-aria|-placeholder)?="(\w+)"/g)) asked.add(k);
  for (const [, k] of read('app.js').matchAll(/\bt\('(\w+)'\)/g)) asked.add(k);
  assert.ok(asked.size > 20, `only ${asked.size} found`);
  for (const lang of ['fr', 'en']) {
    setLang(lang);
    for (const k of asked) assert.notEqual(t(k), undefined, `${k} is missing in ${lang}`);
    for (const level of [1, 2, 3, 4]) assert.ok(t('levels')[level], `rain level ${level} in ${lang}`);
  }
});

test('the service worker keeps every file the page needs', () => {
  const shell = [...read('sw.js').match(/SHELL = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const needed = [...read('index.html').matchAll(/(?:src|href)="([^":#]+)"/g)].map((m) => m[1]).filter((f) => !f.startsWith('icons/icon-180'));
  for (const f of ['app.js', 'weather.js', 'api.js', 'i18n.js', 'icons.js']) {
    for (const [, dep] of read(f).matchAll(/from '\.\/([^']+)'/g)) needed.push(dep);
  }
  assert.ok(needed.length > 5);
  for (const f of needed) assert.ok(shell.includes(f), `${f} is missing from SHELL`);
  for (const f of shell) assert.ok(existsSync(new URL(f, root)), `${f} is in SHELL but not in the project`);
});
