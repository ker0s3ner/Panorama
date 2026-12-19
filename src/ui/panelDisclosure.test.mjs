import '../testSupport/registerDom.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { bindPanelDisclosure, collapsePanelOnEscape } from './panelDisclosure.js';

function fixture(t) {
  document.body.innerHTML = `
    <section id="outer" class="panel-collapsible">
      <button data-collapse-target="outer">Outer</button>
      <input id="outer-input">
      <section id="inner" class="panel-collapsible">
        <button data-collapse-target="inner">Inner</button>
        <input id="inner-input">
      </section>
    </section>`;
  const outer = document.getElementById('outer');
  const inner = document.getElementById('inner');
  const button = outer.querySelector('[data-collapse-target="outer"]');
  const calls = [];
  const binding = bindPanelDisclosure({
    panel: outer,
    buttons: [button, button],
    onChange: (collapsed, options) => {
      calls.push({ collapsed, options });
      outer.classList.toggle('collapsed', collapsed);
    },
    onEscape: () => calls.push('keydown'),
  });
  t.after(() => binding.destroy());
  return { outer, inner, button, calls, binding };
}

test('disclosure reads current panel state and binds each button once', (t) => {
  const { outer, button, calls } = fixture(t);
  button.click();
  assert.equal(outer.classList.contains('collapsed'), true);
  outer.classList.remove('collapsed');
  button.click();
  button.click();
  assert.deepEqual(calls, [
    { collapsed: true, options: { explicit: true } },
    { collapsed: true, options: { explicit: true } },
    { collapsed: false, options: { explicit: true } },
  ]);
});

test('destroy removes click and key listeners and is safe to repeat', (t) => {
  const { outer, button, calls, binding } = fixture(t);
  binding.destroy();
  binding.destroy();
  button.click();
  outer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.deepEqual(calls, []);
});

test('Escape closes the nearest expanded panel and returns focus to its button', (t) => {
  const { outer, inner, calls } = fixture(t);
  const target = document.getElementById('inner-input');
  target.focus();
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  const changes = [];
  const options = { onChange: (...args) => changes.push(args) };
  assert.equal(collapsePanelOnEscape(event, { ...options, panel: outer }), false);
  assert.equal(collapsePanelOnEscape(event, { ...options, panel: inner }), true);
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(changes, [[true, { explicit: true }]]);
  assert.equal(document.activeElement === inner.querySelector('button'), true);
  assert.deepEqual(calls, ['keydown']);
});

test('Escape ignores collapsed panels and already handled events', (t) => {
  const { outer } = fixture(t);
  const target = document.getElementById('outer-input');
  const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
  target.dispatchEvent(event);
  outer.classList.add('collapsed');
  assert.equal(collapsePanelOnEscape(event, { panel: outer, onChange: assert.fail }), false);
  outer.classList.remove('collapsed');
  event.preventDefault();
  assert.equal(collapsePanelOnEscape(event, { panel: outer, onChange: assert.fail }), false);
});

test('invalid bindings fail before installing listeners', () => {
  assert.throws(() => bindPanelDisclosure({}), TypeError);
});
