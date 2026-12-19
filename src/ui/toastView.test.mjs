import '../testSupport/registerDom.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ShellFeedback } from './shellFeedback.js';

function fixture(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const template = readFileSync(
    new URL('./templates/scene-chrome.html', import.meta.url),
    'utf8',
  );
  const fragment = document.createElement('div');
  fragment.innerHTML = template;
  const toast = fragment.querySelector('#toast');
  assert.ok(toast);
  document.body.replaceChildren(toast);
  const feedback = new ShellFeedback({ readLayers: () => [] });
  t.after(() => feedback.destroy());
  return { feedback, toast };
}

test('a toast announces its message and fades after two seconds', (t) => {
  const { feedback, toast } = fixture(t);
  assert.equal(toast.textContent, '');
  assert.equal(toast.getAttribute('role'), 'status');
  assert.equal(toast.getAttribute('aria-live'), 'polite');
  feedback._showToast('Link copied');
  assert.equal(toast.textContent, 'Link copied');
  assert.equal(toast.classList.contains('visible'), true);
  t.mock.timers.tick(1999);
  assert.equal(toast.classList.contains('visible'), true);
  t.mock.timers.tick(1);
  assert.equal(toast.classList.contains('visible'), false);
  assert.equal(toast.textContent, 'Link copied');
});

test('a new message restarts the dismissal timer', (t) => {
  const { feedback, toast } = fixture(t);
  feedback._showToast('First');
  t.mock.timers.tick(1000);
  feedback._showToast('Saved');
  t.mock.timers.tick(1000);
  assert.equal(toast.textContent, 'Saved');
  assert.equal(toast.classList.contains('visible'), true);
  t.mock.timers.tick(1000);
  assert.equal(toast.classList.contains('visible'), false);
});

test('repeating a message replaces the live-region text node', (t) => {
  const { feedback, toast } = fixture(t);
  feedback._showToast('Saved');
  const first = toast.firstChild;
  t.mock.timers.tick(2000);
  assert.equal(toast.firstChild, first);
  feedback._showToast('Saved');
  assert.equal(toast.textContent, 'Saved');
  assert.notEqual(toast.firstChild, first);
  assert.equal(toast.classList.contains('visible'), true);
});

test('destroy clears the pending toast and ignores later messages', (t) => {
  const { feedback, toast } = fixture(t);
  feedback._showToast('Saved');
  feedback.destroy();
  assert.equal(toast.classList.contains('visible'), false);
  feedback._showToast('Late message');
  t.mock.timers.tick(3000);
  assert.equal(toast.textContent, 'Saved');
  assert.equal(toast.classList.contains('visible'), false);
});
