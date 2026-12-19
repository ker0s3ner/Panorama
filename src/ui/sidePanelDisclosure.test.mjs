import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { PanelChrome } from './panelChrome.js';

function fixture(theme, run) {
  const window = new Window();
  const doc = window.document;
  doc.documentElement.dataset.uiTheme = theme;
  doc.body.innerHTML = `
    <div id="left">
      <section id="data-panel" data-panel-id></section>
      <section id="scene-panel" data-panel-id class="collapsed"></section>
    </div>
    <div id="right">
      <section id="pp-toggles" data-panel-id class="collapsed"></section>
      <section id="global-context-panel" data-panel-id class="collapsed">
        <section id="radio-panel" class="collapsed"></section>
      </section>
      <section id="cctv-panel" data-panel-id class="collapsed"></section>
    </div>`;
  const get = (id) => doc.getElementById(id);
  const collapsed = (id) => get(id).classList.contains('collapsed');
  const saved = [], claimed = [], positioned = [];
  let shared = 0;
  const owner = {
    _leftPanelStack: get('left'),
    _rightPanelStack: get('right'),
    _panelLayout: {},
    _lifetime: { frame() {} },
    _syncPanelCollapseButton() {},
    _scheduleRightPanelLayout() {},
    _scheduleLeftPanelLayout() {},
    _layoutRightPanels() {},
    _syncCctvPanelViewport() {},
    _savePanelCollapsedState: (...args) => saved.push(args),
    _panelPosition: { onPanelCollapsed: (...args) => positioned.push(args) },
    shareLinkManager: {
      claimRestoreLane: (...args) => claimed.push(args),
      onPanelStateChange() { shared++; },
    },
  };
  owner.setPanelCollapsed = PanelChrome.prototype.setPanelCollapsed.bind(owner);
  owner._buildSharePanelState = PanelChrome.prototype._buildSharePanelState.bind(owner);
  const previous = globalThis.document;
  globalThis.document = doc;
  try {
    run({ owner, get, collapsed, saved, claimed, positioned, shared: () => shared });
  } finally {
    globalThis.document = previous;
    window.happyDOM.abort();
  }
}

test('explicit Cyber disclosure closes right peers and leaves the left stack alone', () => {
  fixture('cyber', ({ owner, collapsed, claimed, saved }) => {
    owner.setPanelCollapsed('global-context-panel', false, { explicit: true });
    owner.setPanelCollapsed('pp-toggles', false, { explicit: true });
    assert.equal(collapsed('pp-toggles'), false);
    assert.equal(collapsed('global-context-panel'), true);
    assert.equal(collapsed('data-panel'), false);
    assert.ok(claimed.some(([lane, id]) => lane === 'panel' && id === 'global-context-panel'));
    assert.ok(saved.some(([id, value]) => id === 'global-context-panel' && value));
    owner.setPanelCollapsed('scene-panel', false, { explicit: true });
    assert.equal(owner._panelLayout._leftStackPreferredPanelId, 'scene-panel');
    assert.equal(collapsed('pp-toggles'), false);
  });
});

test('other themes allow independent right panels and reveal the Radio parent', () => {
  for (const theme of ['tactical', 'minimal']) {
    fixture(theme, ({ owner, collapsed }) => {
      owner.setPanelCollapsed('pp-toggles', false, { explicit: true });
      owner.setPanelCollapsed('radio-panel', false);
      assert.equal(collapsed('radio-panel'), false);
      assert.equal(collapsed('global-context-panel'), false);
      assert.equal(collapsed('pp-toggles'), false);
    });
  }
});

test('restoring panels avoids persistence and user ownership', () => {
  fixture('cyber', ({ owner, collapsed, saved, claimed, positioned }) => {
    const options = { restore: true, persist: false, syncShare: false };
    owner.setPanelCollapsed('pp-toggles', false, options);
    owner.setPanelCollapsed('cctv-panel', false, options);
    assert.equal(collapsed('pp-toggles'), false);
    assert.equal(collapsed('cctv-panel'), false);
    assert.deepEqual(saved, []);
    assert.deepEqual(claimed, []);
    assert.deepEqual(positioned, []);
  });
});

test('share state preserves explicit preferences through responsive collapse', () => {
  fixture('cyber', ({ owner, get }) => {
    const panel = get('data-panel');
    panel.classList.add('collapsed', 'layout-auto-collapsed');
    const spec = () => owner._buildSharePanelState().specs.find(({ id }) => id === 'data-panel');
    assert.equal(spec().collapsed, false);
    panel.classList.remove('layout-auto-collapsed');
    assert.equal(spec().collapsed, true);
    panel.classList.add('cyber-accordion-collapsed');
    assert.equal(spec().collapsed, false);
  });
});
