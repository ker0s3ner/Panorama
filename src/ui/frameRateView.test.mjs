import '../testSupport/registerDom.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFrameRateMonitor } from './frameRateMonitor.js';

test('the FPS readout attaches to the shipped title bar and toggles with the keyboard', (t) => {
  const doc = document.implementation.createHTMLDocument('Scene');
  doc.body.innerHTML = readFileSync(
    new URL('./templates/scene-chrome.html', import.meta.url),
    'utf8',
  );
  const monitor = createFrameRateMonitor({
    documentRef: doc,
    viewer: { scene: { postRender: { addEventListener: () => () => {} } } },
  });
  t.after(() => monitor.destroy());
  const readout = () => doc.querySelector('#title-bar .frame-rate-readout');
  assert.equal(readout().hidden, true);
  assert.equal(readout().textContent, 'FPS —');
  assert.equal(
    readout().title,
    'Rendered globe frames per second · toggle with `',
  );
  assert.ok(readout().previousElementSibling.classList.contains('subtitle'));
  doc.dispatchEvent(
    new KeyboardEvent('keydown', { key: '`', cancelable: true }),
  );
  assert.equal(readout().hidden, false);
  monitor.destroy();
  assert.equal(readout(), null);
});
