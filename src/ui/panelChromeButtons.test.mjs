import '../testSupport/registerDom.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PanelChrome } from './panelChrome.js';
import { UiLifetime } from './uiLifetime.js';

function templates() {
  document.body.innerHTML = ['layer-panels', 'context', 'command-dock']
    .map((name) =>
      readFileSync(
        new URL(`./templates/${name}.html`, import.meta.url),
        'utf8',
      ),
    )
    .join('\n');
}

test('collapse buttons reflect panel state and accessible names', () => {
  templates();
  const panel = document.getElementById('data-panel');
  const button = panel.querySelector('.panel-collapse-btn');
  const sync = () =>
    PanelChrome.prototype._syncPanelCollapseButton.call({}, panel);
  sync();
  assert.equal(button.textContent, '+');
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  assert.equal(button.getAttribute('aria-label'), 'Expand DATA LAYERS');
  panel.classList.remove('collapsed');
  sync();
  assert.equal(button.textContent, '−');
  assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert.equal(button.getAttribute('aria-label'), 'Collapse DATA LAYERS');
});

test('right-side and radio buttons retain their own labels', () => {
  templates();
  const right = document.getElementById('weather-panel');
  const radio = document.getElementById('radio-panel');
  const owner = { _syncContextRadioLauncherState() {} };
  for (const panel of [right, radio]) {
    panel.classList.add('collapsed');
    PanelChrome.prototype._syncPanelCollapseButton.call(owner, panel);
  }
  assert.equal(right.querySelector('.panel-collapse-btn').textContent, '◀');
  const button = radio.querySelector('.panel-collapse-btn');
  assert.equal(button.title, 'Expand Radio');
  assert.equal(button.getAttribute('aria-label'), 'Expand Radio section');
  radio.classList.remove('collapsed');
  PanelChrome.prototype._syncPanelCollapseButton.call(owner, radio);
  assert.equal(button.title, 'Collapse Radio');
  assert.equal(button.getAttribute('aria-label'), 'Collapse Radio section');
});

test('dock disclosure exposes state and pin clicks detach on teardown', () => {
  templates();
  const panel = document.getElementById('location-bar');
  const toggle = document.getElementById('location-bar-toggle');
  const pin = document.querySelector(
    '.dock-pin-btn[data-pin-target="location-bar"]',
  );
  const calls = [];
  const owner = {
    _lifetime: new UiLifetime(),
    _updateCommandDockTrayStack() {},
    setPanelCollapsed(id, collapsed, options) {
      calls.push({ id, collapsed, options });
      document.getElementById(id).classList.toggle('collapsed', collapsed);
    },
    _setCommandDockPanelPinState:
      PanelChrome.prototype._setCommandDockPanelPinState,
  };
  PanelChrome.prototype._initCommandDockPins.call(owner);
  PanelChrome.prototype._syncPanelCollapseButton.call(owner, panel);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(pin.getAttribute('aria-pressed'), 'false');
  pin.click();
  assert.equal(pin.getAttribute('aria-pressed'), 'true');
  assert.equal(panel.classList.contains('dock-pinned'), true);
  assert.equal(panel.classList.contains('collapsed'), false);
  assert.equal(calls[0].id, 'location-bar');
  PanelChrome.prototype._syncPanelCollapseButton.call(owner, panel);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  pin.click();
  assert.equal(pin.getAttribute('aria-pressed'), 'false');
  assert.equal(panel.classList.contains('dock-pinned'), false);
  assert.equal(panel.classList.contains('collapsed'), true);
  assert.equal(calls.length, 2);
  owner._lifetime.destroy();
  pin.click();
  assert.equal(calls.length, 2);
  assert.equal(pin.getAttribute('aria-pressed'), 'false');
});

test('synchronizing a parent leaves nested panel buttons alone', () => {
  document.body.innerHTML = `
    <div id="parent" data-panel-id="parent" class="collapsed">
      <span class="panel-title">Parent</span>
      <button class="panel-collapse-btn" data-collapse-target="parent"></button>
      <div id="child" data-panel-id="child">
        <button class="panel-collapse-btn" data-collapse-target="child" aria-expanded="true"></button>
      </div>
    </div>`;
  const parent = document.getElementById('parent');
  PanelChrome.prototype._syncPanelCollapseButton.call({}, parent);
  assert.equal(
    parent
      .querySelector('[data-collapse-target="parent"]')
      .getAttribute('aria-expanded'),
    'false',
  );
  assert.equal(
    parent
      .querySelector('[data-collapse-target="child"]')
      .getAttribute('aria-expanded'),
    'true',
  );
});
