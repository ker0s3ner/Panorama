import '../testSupport/registerDom.mjs';
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  applyDocumentTranslations,
  formatNumber,
  getLocale,
  setLocale,
  t,
} from '../i18n/index.js';
import { applyDocumentLanguage } from '../i18n/locale.js';

const template = readFileSync(new URL('./templates/provider-settings.html', import.meta.url), 'utf8');

function workspace() {
  const doc = document.implementation.createHTMLDocument('Workspace');
  doc.body.innerHTML = template;
  return doc;
}

afterEach(() => setLocale('en'));

test('workspace text and accessible labels use the selected language', () => {
  setLocale('ru');
  const doc = workspace();
  applyDocumentLanguage(doc, getLocale());
  assert.ok(applyDocumentTranslations(doc) > 0);
  assert.equal(doc.documentElement.lang, 'ru');
  assert.equal(doc.querySelector('#key-setup-title').textContent, 'Ваши настройки');
  assert.equal(
    doc.querySelector('.you-settings-links').getAttribute('aria-label'),
    'Настройки рабочего пространства',
  );
  assert.equal(formatNumber(1234.5), new Intl.NumberFormat('ru').format(1234.5));
});

test('fresh markup uses the new locale after a language switch', () => {
  setLocale('ja');
  const japanese = workspace();
  applyDocumentTranslations(japanese);
  assert.equal(japanese.querySelector('#key-setup-title').textContent, t('Your settings'));
  setLocale('en');
  const english = workspace();
  applyDocumentTranslations(english);
  assert.equal(english.querySelector('#key-setup-title').textContent, 'Your settings');
  assert.equal(setLocale('not-shipped'), 'en');
});
