import '../testSupport/registerDom.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameRateMonitor } from './frameRateMonitor.js';

function fixture(t) {
  const doc = document.implementation.createHTMLDocument('FPS test');
  Object.defineProperty(doc, 'hidden', { value: false, configurable: true });
  const host = doc.createElement('div');
  host.id = 'title-bar';
  doc.body.append(host);
  const frames = new Set();
  const viewer = {
    scene: {
      postRender: {
        addEventListener(handler) {
          frames.add(handler);
          return () => frames.delete(handler);
        },
      },
    },
  };
  const monitor = createFrameRateMonitor({ viewer, documentRef: doc });
  t.after(() => monitor.destroy());
  return {
    monitor,
    doc,
    host,
    frames,
    viewer,
    readout: () => host.querySelector('.frame-rate-readout'),
    press(options = {}) {
      const event = new KeyboardEvent('keydown', {
        key: '`',
        cancelable: true,
        ...options,
      });
      doc.dispatchEvent(event);
      return event;
    },
  };
}

test('FPS measures rendered frames only while shown and releases its resources', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const f = fixture(t);
  assert.equal(f.readout().hidden, true);
  assert.equal(f.frames.size, 0);
  assert.equal(f.press().defaultPrevented, true);
  assert.equal(f.frames.size, 1);
  for (let frame = 0; frame < 30; frame++)
    for (const render of f.frames) render();
  now = 1000;
  t.mock.timers.tick(1000);
  assert.equal(f.readout().textContent, 'FPS 30');
  now = 2000;
  t.mock.timers.tick(1000);
  assert.equal(f.readout().textContent, 'FPS 0');
  f.press();
  assert.equal(f.readout().hidden, true);
  assert.equal(f.frames.size, 0);
  f.press();
  assert.equal(f.readout().textContent, 'FPS —');
  f.monitor.destroy();
  f.monitor.destroy();
  assert.equal(f.frames.size, 0);
  assert.equal(f.readout(), null);
  assert.equal(f.press().defaultPrevented, false);
});

test('modified, repeated and composing keys do not toggle FPS', (t) => {
  const f = fixture(t);
  for (const options of [
    { ctrlKey: true },
    { altKey: true },
    { metaKey: true },
    { shiftKey: true },
    { repeat: true },
    { isComposing: true },
    { key: 'a' },
  ]) {
    f.press(options);
    assert.equal(f.readout().hidden, true);
    assert.equal(f.frames.size, 0);
  }
  const input = f.doc.createElement('input');
  f.doc.body.append(input);
  const event = new KeyboardEvent('keydown', {
    key: '`',
    bubbles: true,
    cancelable: true,
  });
  input.dispatchEvent(event);
  assert.equal(f.readout().hidden, true);
});

test('a page without the title bar keeps the key', () => {
  const doc = document.implementation.createHTMLDocument('No title');
  const monitor = createFrameRateMonitor({
    viewer: {
      scene: {
        postRender: {
          addEventListener() {
            assert.fail();
          },
        },
      },
    },
    documentRef: doc,
  });
  const event = new KeyboardEvent('keydown', { key: '`', cancelable: true });
  doc.dispatchEvent(event);
  assert.equal(event.defaultPrevented, false);
  monitor.destroy();
});

test('destroying an earlier monitor leaves the newer readout intact', (t) => {
  const f = fixture(t);
  const second = createFrameRateMonitor({
    viewer: f.viewer,
    documentRef: f.doc,
  });
  t.after(() => second.destroy());
  f.monitor.destroy();
  assert.equal(f.host.querySelectorAll('.frame-rate-readout').length, 1);
  second.destroy();
  assert.equal(f.readout(), null);
});
