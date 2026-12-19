import './testSupport/registerDom.mjs';
import { PanelChrome } from './ui/panelChrome.js';
import { displayPanelScroller } from './ui/displayPanelScroll.js';
import { readStylesheet } from './testSupport/readStylesheet.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  allocatePanelStackHeights,
  panelStackAutoCollapseIndices,
  resolveLeftStackBottomBoundary,
  resolvePanelStackCorridor,
} from './panelStackLayout.js';

// Measured in Cockpit at 1512x790: CONTACT card at y541, HUD corner at y659,
// Cesium credits at y758, viewport inset boundary at y758.4. Every surface is
// a hard boundary even when a standard map panel is reopened in Cockpit.
const cockpitLane = {
  baseBottom: 758.4,
  safeGap: 9.5,
  obstacles: [
    { top: 541.2, cockpitOverlay: true },
    { top: 659, cockpitOverlay: true },
    { top: 758, cockpitOverlay: false },
  ],
};

test('every left-lane obstacle shortens the corridor', () => {
  assert.equal(resolveLeftStackBottomBoundary(cockpitLane), 531.7);
});

test('an expanded Cockpit panel remains above the Contact and HUD surfaces', () => {
  assert.equal(resolveLeftStackBottomBoundary(cockpitLane), 531.7);
});

test('the Cesium credit line limits the corridor even in Cockpit', () => {
  const boundary = resolveLeftStackBottomBoundary({
    baseBottom: 900,
    safeGap: 9.5,
    obstacles: [{ top: 758 }],
  });
  assert.equal(boundary, 748.5);
});

test('an empty or malformed obstacle set leaves the viewport inset intact', () => {
  assert.equal(resolveLeftStackBottomBoundary({ baseBottom: 700 }), 700);
  assert.equal(
    resolveLeftStackBottomBoundary({
      baseBottom: 700,
      obstacles: [{ top: Number.NaN }, {}, null],
      safeGap: 8,
    }),
    700,
  );
});

test('multiple expanded panels retain natural heights when the corridor fits', () => {
  assert.deepEqual(
    allocatePanelStackHeights({
      naturalHeights: [280, 160],
      availableHeight: 500,
    }),
    [280, 160],
  );
});

test('multiple expanded panels share a constrained corridor without overflow', () => {
  const allocated = allocatePanelStackHeights({
    naturalHeights: [520, 300],
    availableHeight: 600,
  });
  assert.equal(
    Math.round(allocated.reduce((sum, height) => sum + height, 0)),
    600,
  );
  assert.ok(allocated.every((height) => height >= 96));
  assert.ok(allocated[0] > allocated[1]);
});

test('very short corridors remain bounded with every panel represented', () => {
  const allocated = allocatePanelStackHeights({
    naturalHeights: [420, 260, 180],
    availableHeight: 150,
  });
  assert.equal(
    Math.round(allocated.reduce((sum, height) => sum + height, 0)),
    150,
  );
  assert.ok(allocated.every((height) => height > 0));
});

test('later panels below half their natural height auto-collapse while the first is preserved', () => {
  assert.deepEqual(
    panelStackAutoCollapseIndices({
      naturalHeights: [520, 300, 180],
      allocatedHeights: [180, 149, 120],
    }),
    [1],
  );
});

test('the half-height boundary remains expanded', () => {
  assert.deepEqual(
    panelStackAutoCollapseIndices({
      naturalHeights: [520, 300],
      allocatedHeights: [100, 150],
    }),
    [],
  );
});

test('Tactical focus preserves the primary panel and collapses later competitors', () => {
  assert.deepEqual(
    panelStackAutoCollapseIndices({
      naturalHeights: [320, 240, 180],
      allocatedHeights: [220, 180, 140],
      collapseLaterPanels: true,
    }),
    [1, 2],
  );
});

test('viewport growth retains the aligned corridor when midpoint centering would cross Cockpit panels', () => {
  assert.deepEqual(
    resolvePanelStackCorridor({
      viewportHeight: 1026,
      safeTop: 266.76,
      safeBottom: 515.24,
      obstacleSafeTop: 41.04,
      obstacleSafeBottom: 515.24,
      minimumHeight: 164.16,
    }),
    {
      safeTop: 266.76,
      safeBottom: 515.24,
    },
  );
});

test('minimum panel corridor expands upward without crossing the lower obstacle boundary', () => {
  const corridor = resolvePanelStackCorridor({
    viewportHeight: 1026,
    safeTop: 510.76,
    safeBottom: 515.24,
    obstacleSafeTop: 41.04,
    obstacleSafeBottom: 515.24,
    minimumHeight: 164.16,
  });
  assert.equal(Number(corridor.safeTop.toFixed(2)), 351.08);
  assert.equal(corridor.safeBottom, 515.24);
});

// The current shell owns disclosure directly and uses HTML templates for its
// panel controls. These checks exercise those owners rather than the retired
// Vue rail catalog and its source-code spellings.
test('a constrained lane preserves the primary panel and collapses later competitors', () => {
  const naturalHeights = [500, 300, 180];
  const allocatedHeights = allocatePanelStackHeights({
    naturalHeights,
    availableHeight: 350,
  });
  assert.equal(
    allocatedHeights.reduce((sum, height) => sum + height, 0),
    350,
  );
  assert.deepEqual(
    panelStackAutoCollapseIndices({ naturalHeights, allocatedHeights }),
    [1],
  );
});

test('share state retains explicit preferences during presentation-only collapse', () => {
  document.body.innerHTML =
    '<div id="data-panel" class="collapsed layout-auto-collapsed"></div>';
  const panel = document.getElementById('data-panel');
  const state = () => PanelChrome.prototype._buildSharePanelState().specs[0];
  assert.equal(state().collapsed, false);
  panel.classList.remove('layout-auto-collapsed');
  assert.equal(state().collapsed, true);
  panel.classList.add('cyber-accordion-collapsed');
  assert.equal(state().collapsed, false);
});

test('restoring panel pins does not persist intermediate preferences', () => {
  const calls = [];
  const owner = {
    _setCommandDockPanelPinState: (...args) => calls.push(['pin', ...args]),
    setPanelCollapsed: (...args) => calls.push(['collapse', ...args]),
  };
  PanelChrome.prototype._restorePanelState.call(owner, {
    specs: [{ id: 'control-panel', collapsed: true, pinned: true }],
  });
  assert.deepEqual(calls, [
    [
      'pin',
      'control-panel',
      true,
      { restore: true, persist: false, syncShare: false },
    ],
    [
      'collapse',
      'control-panel',
      false,
      { restore: true, persist: false, syncShare: false },
    ],
  ]);
});

test('Display retains the correct scroll owner across theme changes', () => {
  document.body.innerHTML =
    '<div id="display"><div class="pp-panel-body"></div></div>';
  const panel = document.getElementById('display');
  document.documentElement.dataset.uiTheme = 'cyber';
  assert.equal(displayPanelScroller(panel), panel.firstElementChild);
  document.documentElement.dataset.uiTheme = 'tactical';
  assert.equal(displayPanelScroller(panel), panel);
  delete document.documentElement.dataset.uiTheme;
});

test('left panel headers retain accessible disclosure targets', () => {
  document.body.innerHTML = readFileSync(
    new URL('./ui/templates/layer-panels.html', import.meta.url),
    'utf8',
  );
  for (const panel of document.querySelectorAll('[data-panel-id]')) {
    const button = panel.querySelector(`[data-collapse-target="${panel.id}"]`);
    assert.ok(button, `${panel.id} has a disclosure button`);
  }
});

test('panel dividers retain a visible flexible rule', () => {
  const css = readStylesheet(new URL('../style.css', import.meta.url));
  const rule = /\.panel-divider\s*\{([^}]+)\}/.exec(css)?.[1];
  assert.ok(rule);
  assert.match(rule, /flex:\s*1/);
  assert.match(rule, /height:\s*1px/);
  assert.match(rule, /linear-gradient/);
});

test('right panel templates expose distinct disclosure targets', () => {
  document.body.innerHTML = ['context', 'display-controls']
    .map((name) =>
      readFileSync(
        new URL(`./ui/templates/${name}.html`, import.meta.url),
        'utf8',
      ),
    )
    .join('\n');
  const panels = [...document.querySelectorAll('[data-panel-id]')];
  assert.ok(panels.length > 0);
  assert.equal(new Set(panels.map((panel) => panel.id)).size, panels.length);
  for (const panel of panels) {
    const button = panel.querySelector(
      `[data-collapse-target="${panel.id}"], [data-dock-toggle-target="${panel.id}"]`,
    );
    assert.ok(button, `${panel.id} has a disclosure button`);
  }
});
