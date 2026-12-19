import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { StyleManager } from './applicationShell.js';
import { getLocale, registerUnsavedWork, setLocale } from '../i18n/index.js';
import { LOCALE_STORAGE_KEY } from '../i18n/locale.js';

function fixture({ mounted = true } = {}) {
  const window = new Window();
  const document = window.document;
  if (mounted) document.body.innerHTML = '<div id="locale-picker"></div>';
  const keys = ['document', 'location', 'history', 'localStorage', 'confirm'];
  const previous = new Map(
    keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]),
  );
  const addresses = [],
    reloads = [],
    stored = [],
    prompts = [];
  let confirmed = true;
  Object.assign(globalThis, {
    document,
    location: {
      href: 'https://example.org/?lang=en&view=map#scene',
      assign: (url) => reloads.push(['assign', url]),
      reload: () => reloads.push(['reload']),
    },
    history: { replaceState: (_state, _title, url) => addresses.push(url) },
    localStorage: { setItem: (key, value) => stored.push([key, value]) },
    confirm: (message) => {
      prompts.push(message);
      return confirmed;
    },
  });
  setLocale('en');
  const shell = {
    services: {},
    cockpitView: null,
    _chooseLocale: StyleManager.prototype._chooseLocale,
    _confirmLocaleReload: StyleManager.prototype._confirmLocaleReload,
  };
  StyleManager.prototype._initLocaleSelector.call(shell);
  return {
    shell,
    document,
    addresses,
    reloads,
    stored,
    prompts,
    confirm: (value) => {
      confirmed = value;
    },
    choose(code) {
      document.querySelector('.locale-picker-button').click();
      document
        .querySelector(`.locale-picker-option[data-locale="${code}"]`)
        .click();
    },
    restore() {
      shell._localePicker?.destroy();
      for (const unregister of shell._unsavedWorkChecks ?? []) unregister();
      for (const key of keys) {
        const descriptor = previous.get(key);
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
      setLocale('en');
      window.happyDOM.abort();
    },
  };
}

test('choosing a language stores it and reloads with the current view preserved', () => {
  const view = fixture();
  try {
    view.choose('es');
    assert.deepEqual(view.stored, [[LOCALE_STORAGE_KEY, 'es']]);
    assert.deepEqual(view.addresses, ['https://example.org/?view=map#scene']);
    assert.deepEqual(view.reloads, [['reload']]);
    assert.equal(getLocale(), 'en', 'the new locale applies on the next boot');
  } finally {
    view.restore();
  }
});

test('the active language does not trigger a reload', () => {
  const view = fixture();
  try {
    view.choose('en');
    assert.deepEqual(view.stored, []);
    assert.deepEqual(view.reloads, []);
    assert.equal(view.shell._chooseLocale('en'), 'unchanged');
  } finally {
    view.restore();
  }
});

test('unsaved work can cancel the language change', () => {
  const view = fixture();
  const unregister = registerUnsavedWork(() => 'unfinished draft');
  try {
    view.confirm(false);
    assert.equal(view.shell._chooseLocale('fr'), 'declined');
    assert.equal(view.prompts.length, 1);
    assert.match(view.prompts[0], /unfinished draft/);
    assert.deepEqual(view.stored, []);
    assert.deepEqual(view.reloads, []);
    view.confirm(true);
    assert.equal(view.shell._chooseLocale('fr'), 'switched');
    assert.deepEqual(view.stored, [[LOCALE_STORAGE_KEY, 'fr']]);
  } finally {
    unregister();
    view.restore();
  }
});

test('a host without a picker root mounts no picker', () => {
  const view = fixture({ mounted: false });
  try {
    assert.equal(view.shell._localePicker, undefined);
    assert.equal(view.document.querySelector('.locale-picker-button'), null);
  } finally {
    view.restore();
  }
});
