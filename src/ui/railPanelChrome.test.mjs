import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (name) =>
  readFileSync(new URL(`./styles/${name}.css`, import.meta.url), 'utf8');
const controls = read('controls');
const gotham = read('gotham');
const cyber = read('cyber');
const foundation = read('foundation');
const layers = read('layers');
const compact = (value) => value.replace(/\s+/g, ' ').trim();
const rules = (css) =>
  [
    ...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].map(([, selector, body]) => ({ selector: compact(selector), body }));
const find = (css, fragment) => {
  const rule = rules(css).find(({ selector }) => selector.endsWith(fragment));
  assert.ok(rule, `Missing rule for ${fragment}`);
  return rule.body;
};
const fineHover = (css) =>
  [
    ...css.matchAll(
      /@media \(hover: hover\) and \(pointer: fine\)\s*\{([\s\S]*?)\n\}/g,
    ),
  ]
    .map((match) => match[1])
    .join('\n');

test('the default panel surface retains its border and shadow', () => {
  const body = rules(gotham).find(
    ({ selector, body }) =>
      selector.includes('#pp-toggles') && body.includes('var(--gv-shadow)'),
  )?.body;
  assert.ok(body);
  assert.match(body, /border:\s*1px solid var\(--glass-border\)/);
  assert.match(body, /box-shadow:\s*var\(--gv-shadow\)/);
});

test('default panel headers use the compact gap', () => {
  assert.match(find(gotham, '#pp-toggles .pp-header-row'), /gap:\s*8px/);
});

test('default titles use the shared label tokens', () => {
  const body = find(gotham, '#pp-toggles .pp-header-label');
  assert.match(body, /font:\s*var\(--gv-label\)/);
  assert.match(body, /letter-spacing:\s*var\(--gv-label-track\)/);
});

test('collapsed rail titles can shrink without clipping cyber title decoration', () => {
  const body = find(
    gotham,
    '#pp-toggles.collapsed > .pp-header-row > .pp-header-label',
  );
  assert.match(body, /min-width:\s*0/);
  assert.match(body, /overflow:\s*hidden/);
  assert.match(body, /text-overflow:\s*ellipsis/);
  const selector = rules(gotham).find(
    ({ body: value }) => value === body,
  ).selector;
  assert.match(selector, /:root:not\(\[data-ui-theme='cyber'\]\)/);
  assert.match(selector, /#left-panel-stack, #right-context-rail/);
  assert.match(selector, /> \.panel-header > \.panel-title/);
});

test('the disclosure button cannot be squeezed by a long title', () => {
  assert.match(find(controls, '.panel-collapse-btn'), /flex-shrink:\s*0/);
});

test('base disclosure hover requires a fine hover pointer', () => {
  assert.match(fineHover(controls), /\.panel-collapse-btn:hover/);
  assert.doesNotMatch(
    controls.replace(fineHover(controls), ''),
    /\.panel-collapse-btn:hover/,
  );
});

test('default disclosure hover stays inside the default theme', () => {
  const hover = fineHover(gotham);
  assert.match(
    hover,
    /:root:not\(\[data-ui-theme='cyber'\]\) \.panel-collapse-btn:hover/,
  );
  assert.match(hover, /border-color:\s*var\(--glass-border-hover\)/);
  assert.match(fineHover(cyber), /\.panel-collapse-btn[^{}]*:hover/);
});

test('default dividers and buttons retain their theme-specific styling', () => {
  assert.match(find(gotham, '.panel-divider'), /background:\s*none/);
  assert.match(find(gotham, '.panel-collapse-btn'), /border-radius:\s*2px/);
});

test('keyboard focus remains visible in both themes', () => {
  assert.match(foundation, /:focus-visible\s*\{/);
  assert.match(
    cyber,
    /\.panel-collapse-btn,[\s\S]*?\):focus-visible\s*\{\s*outline:\s*2px solid/,
  );
});

test('collapsed context stays aligned to the rail edge', () => {
  assert.match(
    find(layers, '#global-context-panel.collapsed'),
    /margin-left:\s*auto/,
  );
  assert.match(
    find(layers, '#global-context-panel.collapsed .panel-header'),
    /margin:\s*0/,
  );
});
