import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

// The measuring pass lifts these scrollers' max heights. They must be
// registered so their scroll positions can be restored after measurement.
test('every scroller lifted by rail measurement is registered for restoration', () => {
  const css = read('./styles/layers.css');
  const templates = ['context', 'layer-panels', 'display-controls']
    .map((name) => read(`./templates/${name}.html`))
    .join('\n');
  const lifted = [
    ...css.matchAll(
      /#right-context-rail\[data-rail-measuring\]\s*>\s*\[data-panel-id\]:not\(\.collapsed\)\s*>\s*\.([a-z-]+)/g,
    ),
  ].map((match) => match[1]);
  // This nested list also loses its height limit during measurement.
  assert.match(
    css,
    /#right-context-rail\[data-rail-measuring\] \.space-mission-roster-list/,
  );
  lifted.push('space-mission-roster-list');
  assert.ok(lifted.length >= 6, 'measuring CSS lists the lifted scrollers');
  const tags = [...templates.matchAll(/<[^>]+>/g)].map(([tag]) => tag);
  for (const className of lifted) {
    const matches = tags.filter((tag) =>
      /class="([^"]+)"/.exec(tag)?.[1].split(/\s+/).includes(className),
    );
    assert.ok(matches.length, `${className} exists in the current templates`);
    for (const tag of matches)
      assert.match(
        tag,
        /\bdata-rail-scroller\b/,
        `${className} restores its scroll`,
      );
  }
});
