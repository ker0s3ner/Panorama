import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReleases, searchReleases, initializeChangelog } from '../site/assets/changelog.js';

const markdown = `# Changelog

## [Unreleased]

- Add **desktop** settings.

## [0.2.0] — 2026-01-02 — Second release

- Fix [copy commands](https://example.org).

## [0.1.0] — 2025-12-01

- Earlier desktop support.
`;

test('release parsing preserves displayed text, headings and dates', () => {
  const releases = parseReleases(markdown);
  assert.deepEqual(releases.map((release) => release.version), ['Unreleased', '0.2.0', '0.1.0']);
  assert.deepEqual(releases[1], {
    version: '0.2.0', date: '2026-01-02', title: 'Second release', entries: ['Fix copy commands.'],
  });
  assert.equal(releases[0].date, 'In progress');
});

test('adjacent bullets and wrapped paragraphs remain separate changes', () => {
  const releases = parseReleases(`## [1.0] — 2026-01-01

### Fixes
- First change
  continued here.
- Second change.

  More detail.
### Features
- Third change.
`);
  assert.deepEqual(releases[0].entries, [
    'First change continued here.',
    'Second change. More detail.',
    'Third change.',
  ]);
  assert.equal(searchReleases(releases, 'Second change')[0].entries.length, 1);
});

test('search matches displayed entries and release names across all releases', () => {
  const releases = parseReleases(markdown);
  assert.deepEqual(searchReleases(releases, ' DESKTOP ').map((release) => release.version), ['Unreleased', '0.1.0']);
  assert.equal(searchReleases(releases, 'second release')[0].version, '0.2.0');
  assert.equal(searchReleases(releases, 'missing').length, 0);
  assert.equal(searchReleases(releases, ''), releases);
  assert.equal(releases[1].entries.length, 1);
});

class Element {
  children = [];
  value = '';
  hidden = true;
  textContent = '';
  listeners = {};
  attributes = {};
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  addEventListener(type, handler) { this.listeners[type] = handler; }
}

function fixture() {
  const elements = Object.fromEntries(
    ['release-list', 'changelog-search', 'release-search', 'release-search-status', 'release-history-toggle'].map((id) => [id, new Element()]),
  );
  return {
    elements,
    document: {
      querySelector: (selector) => elements[selector.slice(1)],
      createElement: () => new Element(),
      createTextNode: (text) => text,
    },
  };
}

test('search updates results and status and clearing restores the overview', async () => {
  const { document, elements } = fixture();
  await initializeChangelog(document, async () => ({ ok: true, text: async () => markdown }));
  assert.equal(elements['changelog-search'].hidden, false);
  const input = elements['release-search'];
  input.value = 'desktop';
  input.listeners.input();
  assert.equal(elements['release-list'].children.length, 2);
  assert.equal(elements['release-search-status'].textContent, '2 matching changes');
  input.value = 'missing';
  input.listeners.input();
  assert.equal(elements['release-search-status'].textContent, '0 matching changes');
  input.value = '';
  input.listeners.input();
  assert.equal(elements['release-list'].children.length, 3);
  assert.equal(elements['release-search-status'].textContent, '');
});

test('visitors can browse older releases and return to the recent overview', async () => {
  const { document, elements } = fixture();
  const history = Array.from({ length: 7 }, (_, index) => `## [${index}.0]\n\n- Change ${index}.`).join('\n\n');
  await initializeChangelog(document, async () => ({ ok: true, text: async () => history }));
  const toggle = elements['release-history-toggle'];
  const input = elements['release-search'];
  const list = elements['release-list'];
  assert.equal(toggle.hidden, false);
  assert.equal(list.children.length, 5);
  toggle.listeners.click();
  assert.equal(toggle.attributes['aria-expanded'], 'true');
  assert.equal(list.children.length, 7);
  input.value = 'Change 6';
  input.listeners.input();
  assert.equal(toggle.hidden, true);
  assert.equal(list.children.length, 1);
  input.value = '';
  input.listeners.input();
  assert.equal(list.children.length, 7);
  toggle.listeners.click();
  assert.equal(toggle.attributes['aria-expanded'], 'false');
  assert.equal(list.children.length, 5);
});

test('the history toggle stays hidden when all releases are already visible', async () => {
  const { document, elements } = fixture();
  await initializeChangelog(document, async () => ({ ok: true, text: async () => markdown }));
  assert.equal(elements['release-history-toggle'].hidden, true);
});

test('unavailable release notes leave search hidden and provide a fallback', async () => {
  const { document, elements } = fixture();
  await initializeChangelog(document, async () => ({ ok: false }));
  assert.equal(elements['changelog-search'].hidden, true);
  assert.equal(elements['release-list'].children.length, 1);
});
