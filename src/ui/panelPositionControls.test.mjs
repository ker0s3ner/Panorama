import assert from 'node:assert/strict';
import test from 'node:test';
import { PanelPositionControls } from './panelPositionControls.js';

/** A localStorage stand-in whose keys enumerate like the real one. */
function fakeStorage(entries) {
  const storage = {};
  Object.defineProperties(storage, {
    getItem: { value: (key) => (key in storage ? storage[key] : null) },
    setItem: { value: (key, value) => (storage[key] = String(value)) },
    removeItem: { value: (key) => delete storage[key] },
  });
  return Object.assign(storage, entries);
}

function installGlobals(t, storage) {
  for (const [name, value] of Object.entries({
    document: { getElementById: () => null },
    localStorage: storage,
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {
      configurable: true,
      writable: true,
      value,
    });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }
}

test('layout reset notices old positions once and preserves current preferences', (t) => {
  const storage = fakeStorage({
    'godsEyeView.v6.panelPos.cctv-panel': '{"x":1}',
    'godsEyeView.v8.panelPos.cctv-panel': '{"x":2}',
    'godsEyeView.v6.panelCollapsed.cctv-panel': '1',
  });
  installGlobals(t, storage);
  const notices = [];
  const controls = new PanelPositionControls({
    showToast: (message) => notices.push(message),
  });
  assert.equal(
    controls._panelStorageKey('cctv-panel'),
    'godsEyeView.v8.panelPos.cctv-panel',
  );
  controls._maybeNotifyLayoutReset();
  controls._maybeNotifyLayoutReset();
  assert.equal(notices.length, 1);
  assert.equal(storage.getItem('godsEyeView.v8.layoutResetNotified'), '1');
  assert.equal(
    storage.getItem('godsEyeView.v8.panelPos.cctv-panel'),
    '{"x":2}',
  );
  assert.equal(
    storage.getItem('godsEyeView.v6.panelCollapsed.cctv-panel'),
    '1',
  );
});

test('a fresh layout does not show a reset notice', (t) => {
  const storage = fakeStorage({});
  installGlobals(t, storage);
  const notices = [];
  const controls = new PanelPositionControls({
    showToast: (message) => notices.push(message),
  });
  controls._maybeNotifyLayoutReset();
  assert.deepEqual(notices, []);
  assert.equal(storage.getItem('godsEyeView.v8.layoutResetNotified'), '1');
});
