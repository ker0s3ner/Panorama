import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkCatalog, extractMessages, findUnmarked, readCatalog, shippedLocales,
} from '../../scripts/i18n.mjs';

const workspaceMessages = [
  'Your Panorama workspace and provider settings',
  'unsaved provider keys',
  'Provider keys can be changed from the machine running your local Panorama server.',
  'PANORAMA · YOUR WORKSPACE',
  'Your settings',
  'API keys and data providers',
  "Keys are stored in this Panorama server's local configuration. Browser restricted keys should be limited to your domain.",
  'Workspace settings',
  'Data layers',
  'Choose which public feeds appear on your map',
  'Map and display',
  'Map source, appearance and display controls',
  'Language',
  'Workspace navigation',
  'PANORAMA · FIRST SETUP',
  'Set up your workspace',
  'Start with a clean 2D map',
  'Loading the 2D map...',
  'Switching language reloads the page. This will be lost: {items}. Switch anyway?',
  'Expand panel',
  'Double-click the header to snap the panel back',
  'Drag to resize · double-click the header to snap back',
  'imported map files',
];

test('current HTML templates contribute their accessible labels and text', () => {
  const messages = extractMessages();
  for (const key of ['Workspace settings', 'Your settings', 'API keys and data providers']) {
    assert.match(messages.get(key)?.where || '', /^src\/ui\/templates\/provider-settings\.html/);
  }
  assert.deepEqual(findUnmarked().filter(({ where }) => where.startsWith('src/ui/templates/')), []);
});

test('workspace settings have translations in every shipped locale', () => {
  const messages = extractMessages();
  const subset = new Map(workspaceMessages.map((key) => {
    assert.ok(messages.has(key), key);
    return [key, messages.get(key)];
  }));
  for (const locale of shippedLocales()) {
    const { missing, errors } = checkCatalog(locale, readCatalog(locale), subset);
    assert.deepEqual({ missing, errors }, { missing: [], errors: [] }, locale);
  }
});
