import '../testSupport/registerDom.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { getCatalog, getLocale, setLocale } from '../i18n/index.js';
import { LOCALES } from '../i18n/locale.js';
import {
  initMobileNavigation,
  MOBILE_SHEET_PANELS,
  MOBILE_TABS,
  nextSheet,
  sheetForPanelId,
} from './mobileNavigation.js';

test('mobile tab captions use the active locale', (t) => {
  const previous = getLocale();
  try {
    for (const locale of LOCALES) {
      setLocale(locale);
      const { tab } = fixture(t);
      for (const { sheet, label } of MOBILE_TABS) {
        const expected = locale === 'en' ? label : getCatalog(locale)?.[label];
        assert.ok(expected, `${locale} is missing ${label}`);
        assert.equal(tab(sheet).lastElementChild.textContent, expected);
      }
    }
  } finally {
    setLocale(previous);
  }
});

function fixture(t, matches = true) {
  const doc = document.implementation.createHTMLDocument('Workspace');
  for (const id of Object.values(MOBILE_SHEET_PANELS).flat()) {
    const panel = doc.createElement('section');
    panel.id = id;
    panel.dataset.panelId = id;
    panel.className = 'collapsed';
    doc.body.append(panel);
  }
  const input = doc.createElement('input');
  input.id = 'location-search';
  doc.body.append(input);
  const media = new EventTarget();
  media.matches = matches;
  const calls = [];
  const shell = initMobileNavigation({
    documentRef: doc,
    windowRef: { matchMedia: () => media, MutationObserver },
    setPanelCollapsed(id, collapsed, options) {
      calls.push({ id, collapsed, options });
      doc.getElementById(id)?.classList.toggle('collapsed', collapsed);
    },
  });
  t.after(() => shell.destroy());
  const tab = (sheet) =>
    doc.querySelector(`.mobile-tab[data-mobile-sheet="${sheet}"]`);
  const press = (sheet) => tab(sheet).click();
  const resize = (matches) => {
    media.matches = matches;
    media.dispatchEvent(new Event('change'));
  };
  return { doc, shell, tab, press, resize, calls };
}

test('sheet names map to panels without accepting inherited keys', () => {
  for (const [sheet, panels] of Object.entries(MOBILE_SHEET_PANELS))
    for (const id of panels) assert.equal(sheetForPanelId(id), sheet);
  assert.equal(sheetForPanelId('missing'), null);
  assert.equal(nextSheet(null, 'constructor'), null);
  assert.equal(nextSheet('layers', 'layers'), null);
  assert.equal(nextSheet('layers', 'search'), 'search');
});

test('narrow navigation borrows panels without persisting changes', (t) => {
  const { doc, shell, tab, press, calls } = fixture(t);
  assert.ok(doc.body.classList.contains('mobile-shell'));
  press('layers');
  assert.equal(shell.getSheet(), 'layers');
  assert.equal(tab('layers').getAttribute('aria-expanded'), 'true');
  assert.equal(
    doc.getElementById('data-panel').classList.contains('collapsed'),
    false,
  );
  press('search');
  assert.equal(shell.getSheet(), 'search');
  assert.equal(tab('layers').getAttribute('aria-expanded'), 'false');
  assert.equal(
    doc.getElementById('data-panel').classList.contains('collapsed'),
    true,
  );
  assert.ok(
    calls.every(
      ({ options }) => options.persist === false && options.syncShare === false,
    ),
  );
  press('search');
  assert.equal(shell.getSheet(), null);
  assert.equal(doc.getElementById('mobile-sheet-backdrop').hidden, true);
});

test('desktop transitions and disposal restore panels and remove navigation', (t) => {
  const { doc, shell, press, resize } = fixture(t, false);
  press('layers');
  assert.equal(shell.getSheet(), null);
  resize(true);
  press('layers');
  resize(false);
  assert.equal(shell.getSheet(), null);
  assert.equal(
    doc.getElementById('data-panel').classList.contains('collapsed'),
    true,
  );
  shell.destroy();
  assert.equal(doc.getElementById('mobile-tab-bar'), null);
  assert.equal(doc.body.classList.contains('mobile-shell'), false);
});

test('escape closes the active sheet', (t) => {
  const { doc, shell, press } = fixture(t);
  press('context');
  const event = new KeyboardEvent('keydown', {
    key: 'Escape',
    cancelable: true,
  });
  doc.dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
  assert.equal(shell.getSheet(), null);
});

test('keyboard activation moves focus into the opened sheet', (t) => {
  const { doc, press, shell } = fixture(t);
  const control = doc.createElement('button');
  let focused = false;
  control.getClientRects = () => [{}];
  control.focus = () => {
    focused = true;
  };
  doc.getElementById('data-panel').append(control);
  press('layers');
  assert.equal(shell.getSheet(), 'layers');
  assert.equal(focused, true);
});
