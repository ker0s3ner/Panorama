const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const root = join(__dirname, '..');
const html = readFileSync(join(root, 'site', 'index.html'), 'utf8');
const css = readFileSync(join(root, 'site', 'style.css'), 'utf8');
const main = readFileSync(join(root, 'main.cjs'), 'utf8');
const pkg = require('../package.json');

test('static site contains only local resources', () => {
  assert.deepEqual(readdirSync(join(root, 'site')).sort(), ['index.html', 'style.css']);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /Simulated data only/);
  assert.doesNotMatch(html + css, /https?:\/\/|<iframe|<script|@import|url\(/i);
  assert.ok(html.includes('href="./style.css"'));
});

test('desktop package includes only isolated demo files', () => {
  assert.deepEqual(pkg.build.files, ['main.cjs', 'site/**/*', 'package.json']);
  assert.equal(pkg.build.publish, null);
  assert.match(main, /nodeIntegration: false/);
  assert.match(main, /contextIsolation: true/);
  assert.match(main, /sandbox: true/);
  assert.match(main, /setPermissionCheckHandler\(\(\) => false\)/);
  assert.match(main, /cancel: !\['file:', 'data:', 'about:'\]/);
});
