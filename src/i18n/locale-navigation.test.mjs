import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  applyDocumentTranslations,
  persistLocaleAndReload,
  setLocale,
  t,
} from './index.js';

afterEach(() => setLocale('en'));

test('a blocked history update navigates to the language URL', () => {
  const calls = [];
  const location = {
    href: 'https://example.org/app?lang=en&view=map#scene',
    assign: (url) => calls.push(['assign', url]),
    reload: () => calls.push(['reload']),
  };
  const storage = {
    setItem() {
      throw new Error('blocked');
    },
  };
  const history = {
    replaceState() {
      throw new Error('blocked');
    },
  };
  assert.equal(
    persistLocaleAndReload('ja', { location, history, storage }),
    true,
  );
  assert.deepEqual(calls, [
    ['assign', 'https://example.org/app?lang=ja&view=map#scene'],
  ]);
});

test('a stored language removes an overriding query even without history', () => {
  const calls = [];
  const location = {
    href: 'https://example.org/?lang=en#view',
    assign: (url) => calls.push(url),
    reload: () => calls.push('reload'),
  };
  const storage = { setItem() {} };
  persistLocaleAndReload('de', { location, history: {}, storage });
  assert.deepEqual(calls, ['https://example.org/#view']);
});

test('static text uses its translation context', () => {
  setLocale('pt');
  const label = {
    textContent: 'All',
    getAttribute: (name) => (name === 'data-i18n-context' ? 'radio tag' : null),
  };
  const doc = {
    querySelectorAll: (selector) => (selector === '[data-i18n]' ? [label] : []),
  };
  assert.equal(applyDocumentTranslations(doc), 1);
  assert.equal(label.textContent, t('All', { context: 'radio tag' }));
  assert.notEqual(label.textContent, t('All'));
});
