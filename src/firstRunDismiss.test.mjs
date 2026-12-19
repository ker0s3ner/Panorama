import './testSupport/registerDom.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  FIRST_RUN_SESSION_KEY,
  initFirstRunExperience,
} from './firstRunExperience.js';

test('the welcome dismiss button closes the launcher for this session', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  document.body.innerHTML = readFileSync(
    new URL('./ui/templates/welcome.html', import.meta.url),
    'utf8',
  );
  const controller = initFirstRunExperience({
    styleManager: {},
    documentRef: document,
    storage,
    sessionStorageRef: storage,
    location: { search: '' },
  });
  assert.ok(controller);
  const root = document.getElementById('first-run-launcher');
  const button = root.querySelector('[data-first-run-dismiss]');
  assert.equal(button?.tagName, 'BUTTON');
  button.click();
  assert.equal(root.getAttribute('aria-hidden'), 'true');
  assert.equal(storage.getItem(FIRST_RUN_SESSION_KEY), 'dismissed');
  controller.destroy();
});
